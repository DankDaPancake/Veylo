import assert from "node:assert/strict";
import test from "node:test";
import { loadPa5ContractFixture } from "../lib/guides/adapters/contract-fixture.ts";
import { createFixtureNormalizationAdapter } from "../lib/guides/adapters/fixture-normalizer.ts";
import { createFixtureGuideRepository } from "../lib/guides/adapters/fixture-repository.ts";
import { createInMemoryGuideAuditLogger } from "../lib/guides/adapters/memory-audit.ts";
import { createGuideHttpHandlers } from "../lib/guides/http.ts";
import { createGuideService } from "../lib/guides/service.ts";

const contract = loadPa5ContractFixture();

function userById(id) {
  const user = contract.users.find((item) => item.id === id);
  assert.ok(user);
  return {
    userId: user.id,
    name: user.id,
    role: user.role,
    hubId: user.hubId,
    isActive: user.isActive,
  };
}

function createHttpHarness(options = {}) {
  const repository = createFixtureGuideRepository({ contract, seedDefaultHub: true });
  const normalizer = createFixtureNormalizationAdapter({ contract });
  const auditLogger = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });
  let tick = 0;
  const service = createGuideService({
    repository,
    normalizer,
    auditLogger,
    clock: () => new Date(Date.UTC(2026, 11, 21, 5, 0, tick++)),
  });
  const actors = {
    admin: userById("pa5-admin"),
    dispatcher: userById("pa5-dispatcher-a"),
    rider: userById("pa5-rider-a"),
    riderB: userById("pa5-rider-b"),
    inactiveRider: userById("pa5-rider-inactive"),
    crossHubRider: userById("pa5-rider-other-hub"),
  };
  const handlers = createGuideHttpHandlers({
    resolveActor: async (headers) => {
      const key = headers.get("x-test-actor");
      if (!key) return null;
      return actors[key] ?? null;
    },
    service,
    listLegacyGuides: options.listLegacyGuides,
    findLegacyGuideById: options.findLegacyGuideById,
  });
  return { handlers, actors, repository, auditLogger };
}

function req(url, { actor, method = "GET", body } = {}) {
  const headers = new Headers();
  if (actor) headers.set("x-test-actor", actor);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return new Request(url, {
    method,
    headers,
    body: typeof body === "string" ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
}

test("HTTP handlers enforce 401/403 across all 9 routes and validate JSON payloads", async () => {
  const { handlers } = createHttpHarness();

  // Unauthenticated (401) across every route.
  const anonCalls = [
    handlers.riderSearchGuides(req("http://localhost/api/rider/guides")),
    handlers.riderGetGuide(req("http://localhost/api/rider/guides/pa5-guide-full"), "pa5-guide-full"),
    handlers.riderSubmitNote(req("http://localhost/api/rider/guides/notes", { method: "POST", body: { location: "X", rawText: "Y" } })),
    handlers.dispatchGetQueue(req("http://localhost/api/dispatch/guides")),
    handlers.dispatchPrepareNote(req("http://localhost/api/dispatch/guides/notes/pa5-note-full/prepare", { method: "POST" }), "pa5-note-full"),
    handlers.dispatchCreateManualDraft(req("http://localhost/api/dispatch/guides/notes/pa5-note-full/drafts", { method: "POST", body: { title: "T", guidance: "G" } }), "pa5-note-full"),
    handlers.dispatchUpdateDraft(req("http://localhost/api/dispatch/guides/drafts/d1", { method: "PATCH", body: { expectedRevision: 1, title: "T" } }), "d1"),
    handlers.dispatchApproveDraft(req("http://localhost/api/dispatch/guides/drafts/d1/approve", { method: "POST", body: { expectedDraftRevision: 1, expectedPublishedVersion: 0 } }), "d1"),
    handlers.dispatchRejectDraft(req("http://localhost/api/dispatch/guides/drafts/d1/reject", { method: "POST", body: { expectedDraftRevision: 1, reason: "No" } }), "d1"),
  ];
  for (const promise of anonCalls) {
    const res = await promise;
    assert.equal(res.status, 401);
    assert.equal((await res.json()).code, "UNAUTHENTICATED");
  }

  // Administrator & inactive Rider receive 403 FORBIDDEN on both Rider & Dispatcher endpoints.
  for (const actor of ["admin", "inactiveRider"]) {
    assert.equal((await handlers.riderSearchGuides(req("http://localhost/api/rider/guides", { actor }))).status, 403);
    assert.equal((await handlers.dispatchGetQueue(req("http://localhost/api/dispatch/guides", { actor }))).status, 403);
  }

  // Malformed JSON returns 400 INVALID_JSON.
  const badJson = await handlers.riderSubmitNote(
    req("http://localhost/api/rider/guides/notes", { actor: "rider", method: "POST", body: "{broken" }),
  );
  assert.equal(badJson.status, 400);
  assert.equal((await badJson.json()).code, "INVALID_JSON");
});

test("HTTP end-to-end flow: note retry -> timeout fallback -> manual draft -> edit/conflict -> publish -> supersede & legacy merge", async () => {
  const legacyStore = [
    {
      id: "pa4-guide:legacy%20tower",
      hubId: "pa5-hub-a",
      addressKey: "legacy tower",
      location: "Legacy Tower",
      title: "Legacy Tower Access Guide",
      guidance: "Synthetic guide: use the signed visitor entrance.",
      version: 1,
      publishedAt: "2026-11-30T00:00:00.000Z",
      superseded: false,
      supersededFromVersion: null,
    },
  ];
  const { handlers } = createHttpHarness({
    listLegacyGuides: async (hubId, q) =>
      legacyStore.filter((item) => item.hubId === hubId && (!q || item.location.toLowerCase().includes(q.toLowerCase()))),
    findLegacyGuideById: async (hubId, guideId) =>
      legacyStore.find((item) => item.hubId === hubId && item.id === guideId) ?? null,
  });

  // 1. Rider submits note + idempotent retry (201 then 200).
  const notePayload = {
    location: "Legacy Tower",
    rawText: "Đi cổng B phía sau, gửi xe tầng hầm B1.",
    clientRequestId: "http-retry-1",
  };
  const noteRes1 = await handlers.riderSubmitNote(
    req("http://localhost/api/rider/guides/notes", { actor: "rider", method: "POST", body: notePayload }),
  );
  assert.equal(noteRes1.status, 201);
  const saved1 = await noteRes1.json();
  assert.equal(saved1.created, true);

  const noteRes2 = await handlers.riderSubmitNote(
    req("http://localhost/api/rider/guides/notes", { actor: "rider", method: "POST", body: notePayload }),
  );
  assert.equal(noteRes2.status, 200);
  const saved2 = await noteRes2.json();
  assert.equal(saved2.created, false);
  assert.equal(saved2.note.id, saved1.note.id);

  // 2. Dispatcher prepares with timeout -> manual fallback required, no draft created; requestId replay returns 200.
  const prepTimeout = await handlers.dispatchPrepareNote(
    req(`http://localhost/api/dispatch/guides/notes/${saved1.note.id}/prepare`, {
      actor: "dispatcher",
      method: "POST",
      body: { simulateOutcome: "timeout" },
    }),
    saved1.note.id,
  );
  assert.equal(prepTimeout.status, 200);
  const prepBody = await prepTimeout.json();
  assert.equal(prepBody.manualFallbackRequired, true);
  assert.equal(prepBody.draft, null);

  const prepFirst = await handlers.dispatchPrepareNote(
    req(`http://localhost/api/dispatch/guides/notes/${saved1.note.id}/prepare`, {
      actor: "dispatcher",
      method: "POST",
      body: { requestId: "http-prep-idemp-1", simulateOutcome: "success" },
    }),
    saved1.note.id,
  );
  assert.equal(prepFirst.status, 201);
  const prepReplay = await handlers.dispatchPrepareNote(
    req(`http://localhost/api/dispatch/guides/notes/${saved1.note.id}/prepare`, {
      actor: "dispatcher",
      method: "POST",
      body: { requestId: "http-prep-idemp-1", simulateOutcome: "success" },
    }),
    saved1.note.id,
  );
  assert.equal(prepReplay.status, 200);
  assert.equal((await prepReplay.json()).replayed, true);

  // 3. Dispatcher creates manual draft (201) -> edits (200) -> stale edit fails (409) -> publishes v1 (200).
  const manualRes = await handlers.dispatchCreateManualDraft(
    req(`http://localhost/api/dispatch/guides/notes/${saved1.note.id}/drafts`, {
      actor: "dispatcher",
      method: "POST",
      body: { title: "Legacy Tower Guide", guidance: "Đi cổng B phía sau.", uncertainty: ["parking"] },
    }),
    saved1.note.id,
  );
  assert.equal(manualRes.status, 201);
  const manualDraft = (await manualRes.json()).draft;

  const editRes = await handlers.dispatchUpdateDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${manualDraft.id}`, {
      actor: "dispatcher",
      method: "PATCH",
      body: { expectedRevision: 1, guidance: "Đi cổng B phía sau, gửi xe tầng hầm B1.", uncertainty: [] },
    }),
    manualDraft.id,
  );
  assert.equal(editRes.status, 200);
  const editedDraft = (await editRes.json()).draft;
  assert.equal(editedDraft.revision, 2);

  const staleEdit = await handlers.dispatchUpdateDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${manualDraft.id}`, {
      actor: "dispatcher",
      method: "PATCH",
      body: { expectedRevision: 1, title: "Stale" },
    }),
    manualDraft.id,
  );
  assert.equal(staleEdit.status, 409);

  const approveRes = await handlers.dispatchApproveDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${manualDraft.id}/approve`, {
      actor: "dispatcher",
      method: "POST",
      body: { expectedDraftRevision: 2, expectedPublishedVersion: 0 },
    }),
    manualDraft.id,
  );
  assert.equal(approveRes.status, 200);
  const published1 = await approveRes.json();
  assert.equal(published1.publishedGuide.version, 1);
  assert.equal(published1.auditEvent.action, "guide-publication");

  // 4. Rider searches Legacy Tower -> receives ONLY the F06 published guide (no duplicate legacy entry).
  const searchRes = await handlers.riderSearchGuides(
    req("http://localhost/api/rider/guides?q=Legacy", { actor: "rider" }),
  );
  assert.equal(searchRes.status, 200);
  const searchBody = await searchRes.json();
  assert.equal(searchBody.guides.length, 1);
  assert.equal(searchBody.guides[0].id, published1.publishedGuide.id);
  assert.equal(searchBody.guides[0].guidance, "Đi cổng B phía sau, gửi xe tầng hầm B1.");

  // 5. Cross-hub rider & draft lookup return 404 GUIDE_UNAVAILABLE.
  const crossRes = await handlers.riderGetGuide(
    req(`http://localhost/api/rider/guides/${published1.publishedGuide.id}`, { actor: "crossHubRider" }),
    published1.publishedGuide.id,
  );
  assert.equal(crossRes.status, 404);
  assert.equal((await crossRes.json()).code, "GUIDE_UNAVAILABLE");

  // 6. Publish v2 and verify v1 link resolves to v2 with superseded=true.
  const draftV2Res = await handlers.dispatchCreateManualDraft(
    req(`http://localhost/api/dispatch/guides/notes/${saved1.note.id}/drafts`, {
      actor: "dispatcher",
      method: "POST",
      body: { title: "Legacy Tower Guide v2", guidance: "Đi cổng B phía sau, gửi xe hầm B1 (mới).", uncertainty: [] },
    }),
    saved1.note.id,
  );
  const draftV2 = (await draftV2Res.json()).draft;
  const approveV2Res = await handlers.dispatchApproveDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${draftV2.id}/approve`, {
      actor: "dispatcher",
      method: "POST",
      body: { expectedDraftRevision: 1, expectedPublishedVersion: 1 },
    }),
    draftV2.id,
  );
  assert.equal(approveV2Res.status, 200);

  const oldLinkRes = await handlers.riderGetGuide(
    req(`http://localhost/api/rider/guides/${published1.publishedGuide.id}`, { actor: "rider" }),
    published1.publishedGuide.id,
  );
  assert.equal(oldLinkRes.status, 200);
  const oldLinkBody = await oldLinkRes.json();
  assert.equal(oldLinkBody.guide.version, 2);
  assert.equal(oldLinkBody.guide.superseded, true);
  assert.equal(oldLinkBody.guide.supersededFromVersion, 1);

  // 7. Review #1 regression: searching for a term unique to superseded PA4 guidance must NOT return stale PA4 guide.
  legacyStore.push({
    id: "pa4-guide:east-plaza",
    hubId: "pa5-hub-a",
    addressKey: "east plaza",
    location: "East Plaza",
    title: "East Plaza Access Guide",
    guidance: "Use old kiosk gate only.",
    version: 1,
    publishedAt: "2026-11-30T00:00:00.000Z",
    superseded: false,
    supersededFromVersion: null,
  });
  const eastNote = await handlers.riderSubmitNote(
    req("http://localhost/api/rider/guides/notes", {
      actor: "rider",
      method: "POST",
      body: { location: "East Plaza", rawText: "Use new north loading bay.", sourceGuideId: "pa4-guide:east-plaza" },
    }),
  );
  const eastNoteBody = await eastNote.json();
  assert.equal(eastNoteBody.note.addressKey, "east plaza");
  const eastDraftRes = await handlers.dispatchCreateManualDraft(
    req(`http://localhost/api/dispatch/guides/notes/${eastNoteBody.note.id}/drafts`, {
      actor: "dispatcher",
      method: "POST",
      body: { title: "East Plaza Guide", guidance: "Use new north loading bay." },
    }),
    eastNoteBody.note.id,
  );
  const eastDraft = (await eastDraftRes.json()).draft;
  await handlers.dispatchApproveDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${eastDraft.id}/approve`, {
      actor: "dispatcher",
      method: "POST",
      body: { expectedDraftRevision: 1, expectedPublishedVersion: 0 },
    }),
    eastDraft.id,
  );

  const staleTermSearch = await handlers.riderSearchGuides(
    req("http://localhost/api/rider/guides?q=kiosk", { actor: "rider" }),
  );
  assert.equal(staleTermSearch.status, 200);
  assert.deepEqual((await staleTermSearch.json()).guides, []);

  const currentTermSearch = await handlers.riderSearchGuides(
    req("http://localhost/api/rider/guides?q=north%20loading%20bay", { actor: "rider" }),
  );
  assert.equal(currentTermSearch.status, 200);
  assert.equal((await currentTermSearch.json()).guides.length, 1);

  // 8. Recheck #1 HTTP regression: private door code blocks approval (400 PRIVATE_CONTENT_BLOCKED) until removed.
  const secretNoteRes = await handlers.riderSubmitNote(
    req("http://localhost/api/rider/guides/notes", {
      actor: "rider",
      method: "POST",
      body: {
        location: "Secret Gate Annex",
        rawText: "Cổng phía đông. Mã cửa riêng của khách là 1234.",
        clientRequestId: "http-secret-note-1",
      },
    }),
  );
  assert.equal(secretNoteRes.status, 201);
  const secretNote = (await secretNoteRes.json()).note;

  const secretDraftRes = await handlers.dispatchCreateManualDraft(
    req(`http://localhost/api/dispatch/guides/notes/${secretNote.id}/drafts`, {
      actor: "dispatcher",
      method: "POST",
      body: {
        title: "Secret Gate Annex Access Guide",
        guidance: "Cổng phía đông. Mã cửa riêng của khách là 1234.",
        uncertaintyFlags: [{ field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" }],
      },
    }),
    secretNote.id,
  );
  assert.equal(secretDraftRes.status, 201);
  const secretDraft = (await secretDraftRes.json()).draft;

  const blockedApprove = await handlers.dispatchApproveDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${secretDraft.id}/approve`, {
      actor: "dispatcher",
      method: "POST",
      body: { expectedDraftRevision: 1, expectedPublishedVersion: 0 },
    }),
    secretDraft.id,
  );
  assert.equal(blockedApprove.status, 400);
  assert.equal((await blockedApprove.json()).code, "PRIVATE_CONTENT_BLOCKED");

  // Search excludes the private code before approval.
  const preSearch = await handlers.riderSearchGuides(req("http://localhost/api/rider/guides?q=1234", { actor: "rider" }));
  assert.deepEqual((await preSearch.json()).guides, []);

  // 9. Recheck #2 HTTP regression: title-only PATCH preserves comma-containing structured uncertaintyFlags.
  const titleOnlyPatch = await handlers.dispatchUpdateDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${secretDraft.id}`, {
      actor: "dispatcher",
      method: "PATCH",
      body: { expectedRevision: 1, title: "Secret Gate Annex — East Entrance" },
    }),
    secretDraft.id,
  );
  assert.equal(titleOnlyPatch.status, 200);
  const patchedDraft = (await titleOnlyPatch.json()).draft;
  assert.deepEqual(patchedDraft.uncertaintyFlags, [
    { field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" },
  ]);

  // Clean the guidance, save, and approve cleanly; Rider sees only sanitized text while Dispatcher retains raw note.
  const cleanPatch = await handlers.dispatchUpdateDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${secretDraft.id}`, {
      actor: "dispatcher",
      method: "PATCH",
      body: { expectedRevision: 2, guidance: "Cổng phía đông." },
    }),
    secretDraft.id,
  );
  assert.equal(cleanPatch.status, 200);

  const cleanApprove = await handlers.dispatchApproveDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${secretDraft.id}/approve`, {
      actor: "dispatcher",
      method: "POST",
      body: { expectedDraftRevision: 3, expectedPublishedVersion: 0 },
    }),
    secretDraft.id,
  );
  assert.equal(cleanApprove.status, 200);
  const cleanPublished = (await cleanApprove.json()).publishedGuide;

  const postSearch = await handlers.riderSearchGuides(
    req("http://localhost/api/rider/guides?q=Secret%20Gate%20Annex", { actor: "rider" }),
  );
  const postGuides = (await postSearch.json()).guides;
  assert.equal(postGuides.length, 1);
  assert.equal(postGuides[0].guidance, "Cổng phía đông.");
  assert.equal(postGuides[0].guidance.includes("1234"), false);

  const detailAfter = await handlers.riderGetGuide(
    req(`http://localhost/api/rider/guides/${cleanPublished.id}`, { actor: "rider" }),
    cleanPublished.id,
  );
  assert.equal((await detailAfter.json()).guide.guidance, "Cổng phía đông.");

  const queueAfter = await handlers.dispatchGetQueue(req("http://localhost/api/dispatch/guides", { actor: "dispatcher" }));
  const queueJson = await queueAfter.json();
  assert.equal(
    queueJson.notes.find((n) => n.id === secretNote.id)?.rawText,
    "Cổng phía đông. Mã cửa riêng của khách là 1234.",
  );
  assert.deepEqual(
    queueJson.drafts.find((d) => d.id === secretDraft.id)?.uncertaintyFlags,
    [{ field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" }],
  );

  // 10. Recheck #4 HTTP regression: private door code in note location/addressKey blocks approval & hides from Rider B.
  const towerQNoteRes = await handlers.riderSubmitNote(
    req("http://localhost/api/rider/guides/notes", {
      actor: "rider",
      method: "POST",
      body: {
        location: "Tower Q - Mã cửa: 1234",
        rawText: "Dùng cổng phía đông.",
        clientRequestId: "http-tower-q-1",
      },
    }),
  );
  assert.equal(towerQNoteRes.status, 201);
  const towerQNote = (await towerQNoteRes.json()).note;

  const towerQDraftRes = await handlers.dispatchCreateManualDraft(
    req(`http://localhost/api/dispatch/guides/notes/${towerQNote.id}/drafts`, {
      actor: "dispatcher",
      method: "POST",
      body: {
        title: "Tower Q",
        guidance: "Dùng cổng phía đông.",
      },
    }),
    towerQNote.id,
  );
  assert.equal(towerQDraftRes.status, 201);
  const towerQDraft = (await towerQDraftRes.json()).draft;

  const towerQApprove = await handlers.dispatchApproveDraft(
    req(`http://localhost/api/dispatch/guides/drafts/${towerQDraft.id}/approve`, {
      actor: "dispatcher",
      method: "POST",
      body: { expectedDraftRevision: 1, expectedPublishedVersion: 0 },
    }),
    towerQDraft.id,
  );
  assert.equal(towerQApprove.status, 400);
  const towerQErr = await towerQApprove.json();
  assert.equal(towerQErr.code, "PRIVATE_CONTENT_BLOCKED");
  assert.ok(towerQErr.errors.some((e) => e.field === "location" || e.field === "addressKey"));

  for (const query of ["Tower%20Q", "1234"]) {
    const riderBSearch = await handlers.riderSearchGuides(
      req(`http://localhost/api/rider/guides?q=${query}`, { actor: "riderB" }),
    );
    assert.equal(riderBSearch.status, 200);
    assert.deepEqual((await riderBSearch.json()).guides, []);
  }
  const riderBDirect = await handlers.riderGetGuide(
    req(`http://localhost/api/rider/guides/${towerQDraft.id}`, { actor: "riderB" }),
    towerQDraft.id,
  );
  assert.equal(riderBDirect.status, 404);

  const queueWithTowerQ = await (
    await handlers.dispatchGetQueue(req("http://localhost/api/dispatch/guides", { actor: "dispatcher" }))
  ).json();
  assert.equal(
    queueWithTowerQ.notes.find((n) => n.id === towerQNote.id)?.location,
    "Tower Q - Mã cửa: 1234",
  );
});

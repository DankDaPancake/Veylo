import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import net from "node:net";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { legacyGuideId } from "../lib/guides/validation.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { signInAt, signInResponse } from "./helpers/sign-in.mjs";

const connectionString = process.env.DATABASE_URL ?? "";
assertDemoDatabaseUrl(connectionString);
assert.equal(new URL(connectionString).search, "");

const pa3Password = "Veylo-PA3-demo-only!";
const pa4Password = process.env.VEYLO_PA4_DEMO_PASSWORD;
const pa5Password = process.env.VEYLO_PA5_DEMO_PASSWORD;
assert.ok(pa4Password && pa4Password.length >= 12, "Set VEYLO_PA4_DEMO_PASSWORD before running F06 integration tests");
assert.ok(pa5Password && pa5Password.length >= 12, "Set VEYLO_PA5_DEMO_PASSWORD before running F06 integration tests");

function reservePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : null;
      server.close((err) => {
        if (err || !port) reject(err ?? new Error("Failed to allocate localhost port"));
        else resolve(port);
      });
    });
  });
}

async function waitForHealth(origin, child) {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`next start exited prematurely with code ${child.exitCode}`);
    }
    try {
      const res = await fetch(`${origin}/api/health`);
      if (res.ok) return;
    } catch {
      // Wait for socket bind.
    }
    await delay(150);
  }
  throw new Error(`Timed out waiting for Next server at ${origin}`);
}

async function startNextServer(port, extraEnv = {}) {
  const origin = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    BETTER_AUTH_URL: origin,
    VEYLO_OPERATING_HUB_CODE: "pa4-a",
    VEYLO_F07_MODE: "fixture",
    ...extraEnv,
  };
  delete env.VEYLO_GUIDES_STORAGE;

  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    { cwd: process.cwd(), env, stdio: ["ignore", "pipe", "pipe"] },
  );

  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  try {
    await waitForHealth(origin, child);
  } catch (err) {
    child.kill("SIGKILL");
    throw new Error(`${err.message}\n${stderr}`);
  }

  return {
    origin,
    async stop() {
      if (child.exitCode !== null) return;
      child.kill("SIGTERM");
      const exited = await Promise.race([
        new Promise((resolve) => child.once("exit", () => resolve(true))),
        delay(5000).then(() => false),
      ]);
      if (!exited && child.exitCode === null) {
        child.kill("SIGKILL");
        await new Promise((resolve) => child.once("exit", resolve));
      }
    },
  };
}

function api(origin, path, { cookie = "", method = "GET", body } = {}) {
  const headers = { origin };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(`${origin}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
}

// Run against a seeded disposable veylo_demo database after `npm run build`.
test("F06 PostgreSQL persistence, transactional N18 audit rollback, restart readback, and shared navigation", async (t) => {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  t.after(() => db.$disconnect());

  const port = await reservePort();
  let server = await startNextServer(port);
  t.after(() => server.stop());

  const origin = server.origin;
  const adminCookie = await signInAt(origin, "admin@example.test", pa3Password);
  const dispatcherCookie = await signInAt(origin, "dispatcher-pa4-a@example.test", pa4Password);
  const riderCookie = await signInAt(origin, "rider-pa4-a@example.test", pa4Password);
  const secondRiderCookie = await signInAt(origin, "rider-pa4-b@example.test", pa4Password);
  const otherHubRiderCookie = await signInAt(origin, "rider-hub-b@example.test", pa3Password);

  // 1. Seeded readback, inactive denial, cross-hub isolation, and role checks.
  const inactiveSignIn = await signInResponse(origin, "pa5-rider-inactive@example.test", pa5Password);
  assert.equal(inactiveSignIn.status, 401);
  await inactiveSignIn.body?.cancel();

  assert.equal((await api(origin, "/api/rider/guides").then((r) => r.status)), 401);
  assert.equal((await api(origin, "/api/dispatch/guides").then((r) => r.status)), 401);
  assert.equal((await api(origin, "/api/rider/guides", { cookie: adminCookie }).then((r) => r.status)), 403);
  assert.equal((await api(origin, "/api/dispatch/guides", { cookie: adminCookie }).then((r) => r.status)), 403);
  assert.equal((await api(origin, "/api/rider/guides", { cookie: dispatcherCookie }).then((r) => r.status)), 403);
  assert.equal((await api(origin, "/api/dispatch/guides", { cookie: riderCookie }).then((r) => r.status)), 403);

  const initialSearch = await (await api(origin, "/api/rider/guides", { cookie: riderCookie })).json();
  assert.ok(initialSearch.guides.some((g) => g.id === "pa5-guide-full" && g.version === 1));
  const initialLegacyGuide = initialSearch.guides.find(
    (g) => g.addressKey === "synthetic test street 1" && g.id.startsWith("pa4-guide:"),
  );
  assert.ok(initialLegacyGuide);

  const legacyPageRes = await fetch(
    `${origin}/rider/guides/${encodeURIComponent(initialLegacyGuide.id)}?returnTo=%2Frider%2Fshifts%2Fshift-pa4-a01%2Fstops%2Fstop-pa4-a01`,
    { headers: { cookie: riderCookie } },
  );
  assert.equal(legacyPageRes.status, 200);
  const legacyPageHtml = await legacyPageRes.text();
  assert.ok(legacyPageHtml.includes('data-screen-id="S15-02"'));
  assert.ok(legacyPageHtml.includes("Synthetic guide: use the signed visitor entrance."));
  assert.equal(legacyPageHtml.includes('data-screen-id="S15-05"'), false);

  const doubleEncodedRes = await fetch(
    `${origin}/rider/guides/${encodeURIComponent(encodeURIComponent(initialLegacyGuide.id))}`,
    { headers: { cookie: riderCookie } },
  );
  assert.equal(doubleEncodedRes.status, 200);
  assert.ok((await doubleEncodedRes.text()).includes('data-screen-id="S15-05"'));

  const malformedIdRes = await fetch(`${origin}/rider/guides/bad%00id`, { headers: { cookie: riderCookie } });
  assert.equal(malformedIdRes.status, 200);
  assert.ok((await malformedIdRes.text()).includes('data-screen-id="S15-05"'));

  const unauthLegacyPath = `/rider/guides/${encodeURIComponent(initialLegacyGuide.id)}`;
  const unauthLegacyRes = await fetch(`${origin}${unauthLegacyPath}`, { redirect: "manual" });
  assert.ok(unauthLegacyRes.status === 307 || unauthLegacyRes.status === 303);
  const redirectLoc = new URL(unauthLegacyRes.headers.get("location") ?? "", origin);
  assert.equal(redirectLoc.pathname, "/sign-in");
  assert.equal(redirectLoc.searchParams.get("next"), unauthLegacyPath);

  // Boundary check for PA4 legacy guide IDs at 160, 161, and 162 (Unicode) chars across search, API, and SSR.
  const boundaryTag = randomUUID().slice(0, 8);
  const boundaryKey112 = `longkey-${boundaryTag}-` + "a".repeat(112 - `longkey-${boundaryTag}-`.length);
  const boundaryKey113 = `longkey-${boundaryTag}-` + "b".repeat(113 - `longkey-${boundaryTag}-`.length);
  const unicodeMid = `longkey-${boundaryTag}-đường-`;
  const boundaryKey114 = unicodeMid + "c".repeat(114 - Buffer.byteLength(unicodeMid, "utf8"));
  const boundaryRows = [
    {
      addressKey: boundaryKey112,
      expectedIdLen: 160,
      guidance: `Boundary 112-byte guide ${boundaryTag}`,
    },
    {
      addressKey: boundaryKey113,
      expectedIdLen: 161,
      guidance: `Boundary 113-byte guide ${boundaryTag}`,
    },
    {
      addressKey: boundaryKey114,
      expectedIdLen: 162,
      guidance: `Boundary 114-byte Unicode guide ${boundaryTag}`,
    },
  ];
  try {
    for (const item of boundaryRows) {
      await db.publishedGuide.create({
        data: { hubId: "hub-pa4-a", addressKey: item.addressKey, guidance: item.guidance },
      });
    }

    const boundarySearch = await (
      await api(origin, `/api/rider/guides?q=${encodeURIComponent(`longkey-${boundaryTag}`)}`, { cookie: riderCookie })
    ).json();
    assert.equal(boundarySearch.guides.length, 3);

    for (const item of boundaryRows) {
      const expectedId = legacyGuideId(item.addressKey);
      assert.equal(expectedId.length, item.expectedIdLen);
      assert.ok(boundarySearch.guides.some((g) => g.id === expectedId && g.addressKey === item.addressKey));

      const apiRes = await api(origin, `/api/rider/guides/${encodeURIComponent(expectedId)}`, { cookie: riderCookie });
      assert.equal(apiRes.status, 200);
      const apiBody = await apiRes.json();
      assert.equal(apiBody.guide.id, expectedId);
      assert.equal(apiBody.guide.addressKey, item.addressKey);

      const pageRes = await fetch(`${origin}/rider/guides/${encodeURIComponent(expectedId)}`, {
        headers: { cookie: riderCookie },
      });
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.ok(html.includes('data-screen-id="S15-02"'));
      assert.ok(html.includes(item.guidance));
    }

    assert.equal(
      (await api(origin, `/api/rider/guides/${"g".repeat(161)}`, { cookie: riderCookie })).status,
      400,
    );
  } finally {
    await db.publishedGuide.deleteMany({
      where: { hubId: "hub-pa4-a", addressKey: { in: boundaryRows.map((row) => row.addressKey) } },
    });
  }

  const hubB = await db.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
  const otherHubSearch = await (await api(origin, "/api/rider/guides", { cookie: otherHubRiderCookie })).json();
  assert.ok(otherHubSearch.guides.every((g) => g.hubId === hubB.id));
  assert.equal(otherHubSearch.guides.some((g) => g.id === "pa5-guide-full"), false);
  assert.equal((await api(origin, "/api/rider/guides/pa5-guide-full", { cookie: otherHubRiderCookie })).status, 404);
  assert.equal((await api(origin, "/api/rider/guides/pa5-draft-rejected", { cookie: riderCookie })).status, 404);
  assert.equal((await api(origin, "/api/rider/guides/pa5-note-full", { cookie: riderCookie })).status, 404);

  const initialQueue = await (await api(origin, "/api/dispatch/guides", { cookie: dispatcherCookie })).json();
  assert.equal(initialQueue.storageMode, "prisma");
  assert.equal(initialQueue.hubId, "hub-pa4-a");
  assert.ok(initialQueue.notes.some((n) => n.id === "pa5-note-full"));

  // 2. Rider raw note submission + idempotent replay + conflict.
  const runTag = randomUUID().slice(0, 8);
  const locationName = `Tower Integration ${runTag}`;
  const rawNoteText = `Use north service entrance ${runTag}. Security booth checks ID.`;
  const noteKey = `req-note-${runTag}`;

  const submit1 = await api(origin, "/api/rider/guides/notes", {
    cookie: riderCookie,
    method: "POST",
    body: { location: locationName, rawText: rawNoteText, clientRequestId: noteKey },
  });
  assert.equal(submit1.status, 201);
  const submit1Body = await submit1.json();
  assert.equal(submit1Body.created, true);
  const createdNote = submit1Body.note;

  const submitReplay = await api(origin, "/api/rider/guides/notes", {
    cookie: riderCookie,
    method: "POST",
    body: { location: locationName, rawText: rawNoteText, clientRequestId: noteKey },
  });
  assert.equal(submitReplay.status, 200);
  const submitReplayBody = await submitReplay.json();
  assert.equal(submitReplayBody.created, false);
  assert.equal(submitReplayBody.note.id, createdNote.id);
  assert.equal(await db.locationRawNote.count({ where: { id: createdNote.id } }), 1);

  const submitConflict = await api(origin, "/api/rider/guides/notes", {
    cookie: riderCookie,
    method: "POST",
    body: { location: locationName, rawText: "Conflicting text", clientRequestId: noteKey },
  });
  assert.equal(submitConflict.status, 409);
  assert.equal((await submitConflict.json()).code, "IDEMPOTENCY_CONFLICT");

  // 3. Atomic AI preparation + replay + timeout manual fallback.
  const prepKey = `prep-req-${runTag}`;
  const prepRes = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(createdNote.id)}/prepare`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: { requestId: prepKey, simulateOutcome: "missing-fact" },
  });
  assert.equal(prepRes.status, 201);
  const prepBody = await prepRes.json();
  assert.equal(prepBody.replayed, false);
  assert.ok(prepBody.draft?.id);
  assert.equal(prepBody.preparation.draftId, prepBody.draft.id);
  assert.equal(await db.guidePreparation.count({ where: { noteId: createdNote.id, requestId: prepKey } }), 1);

  const prepReplay = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(createdNote.id)}/prepare`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: { requestId: prepKey, simulateOutcome: "missing-fact" },
  });
  assert.equal(prepReplay.status, 200);
  const prepReplayBody = await prepReplay.json();
  assert.equal(prepReplayBody.replayed, true);
  assert.equal(prepReplayBody.preparation.id, prepBody.preparation.id);
  assert.equal(prepReplayBody.draft.id, prepBody.draft.id);

  const prepTimeout = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(createdNote.id)}/prepare`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: { requestId: `prep-timeout-${runTag}`, simulateOutcome: "timeout" },
  });
  assert.equal(prepTimeout.status, 200);
  const timeoutBody = await prepTimeout.json();
  assert.equal(timeoutBody.preparation.outcome, "timeout");
  assert.equal(timeoutBody.preparation.manualFallback, true);
  assert.equal(timeoutBody.draft, null);

  // 4. Draft rejection writes decision without publication or guide-publication audit.
  const auditCountBefore = await db.auditEvent.count({ where: { hubId: "hub-pa4-a", action: "guide-publication" } });

  const rejectRes = await api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(prepBody.draft.id)}/reject`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: { expectedDraftRevision: 1, reason: "Missing parking clarification." },
  });
  assert.equal(rejectRes.status, 200);
  const rejectBody = await rejectRes.json();
  assert.equal(rejectBody.draft.status, "REJECTED");
  assert.equal(rejectBody.decision.outcome, "rejected");
  assert.equal(await db.auditEvent.count({ where: { hubId: "hub-pa4-a", action: "guide-publication" } }), auditCountBefore);
  assert.equal((await api(origin, `/api/rider/guides/${encodeURIComponent(prepBody.draft.id)}`, { cookie: riderCookie })).status, 404);

  // 5. Manual draft + edit produce zero audit; forced audit failure rolls back entire publication atomically.
  const manualRes = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(createdNote.id)}/drafts`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: {
      title: `${locationName} Access Guide`,
      guidance: `North service entrance (${runTag}).`,
      uncertainty: ["parking"],
    },
  });
  assert.equal(manualRes.status, 201);
  const manualDraft = (await manualRes.json()).draft;

  const editRes = await api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(manualDraft.id)}`, {
    cookie: dispatcherCookie,
    method: "PATCH",
    body: {
      expectedRevision: 1,
      guidance: `Use north service entrance; security booth checks ID (${runTag}).`,
      uncertaintyFlags: [],
    },
  });
  assert.equal(editRes.status, 200);
  const editedDraft = (await editRes.json()).draft;
  assert.equal(editedDraft.revision, 2);
  assert.equal(await db.auditEvent.count({ where: { hubId: "hub-pa4-a", action: "guide-publication" } }), auditCountBefore);

  await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT n18_test_block_guide_pub CHECK (action <> 'guide-publication') NOT VALID`;
  try {
    const failedApprove = await api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(editedDraft.id)}/approve`, {
      cookie: dispatcherCookie,
      method: "POST",
      body: { expectedDraftRevision: 2, expectedPublishedVersion: 0 },
    });
    assert.equal(failedApprove.status, 500);
  } finally {
    await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT n18_test_block_guide_pub`;
  }

  const rolledBackDraft = await db.guideDraft.findUniqueOrThrow({ where: { id: editedDraft.id } });
  assert.equal(rolledBackDraft.status, "UNAPPROVED");
  assert.equal(rolledBackDraft.revision, 2);
  assert.equal(await db.guideReviewDecision.count({ where: { draftId: editedDraft.id } }), 0);
  assert.equal(await db.guidePublication.count({ where: { hubId: "hub-pa4-a", addressKey: createdNote.addressKey } }), 0);
  assert.equal(await db.publishedGuide.count({ where: { hubId: "hub-pa4-a", addressKey: createdNote.addressKey } }), 0);
  assert.equal(await db.auditEvent.count({ where: { hubId: "hub-pa4-a", action: "guide-publication" } }), auditCountBefore);

  // 6. Concurrent approve allows one winner and blocks duplicate/replay with 409; verifies provenance and no raw note leak in audit.
  const [raceA, raceB] = await Promise.all([
    api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(editedDraft.id)}/approve`, {
      cookie: dispatcherCookie,
      method: "POST",
      body: { expectedDraftRevision: 2, expectedPublishedVersion: 0 },
    }),
    api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(editedDraft.id)}/approve`, {
      cookie: dispatcherCookie,
      method: "POST",
      body: { expectedDraftRevision: 2, expectedPublishedVersion: 0 },
    }),
  ]);
  const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);
  const winnerPayload = raceA.status === 200 ? await raceA.json() : await raceB.json();
  const loserPayload = raceA.status === 409 ? await raceA.json() : await raceB.json();
  assert.equal(loserPayload.code, "ALREADY_REVIEWED");
  assert.equal(winnerPayload.publishedGuide.version, 1);

  const pubAuditRow = await db.auditEvent.findFirstOrThrow({
    where: { hubId: "hub-pa4-a", action: "guide-publication", resourceType: "GuidePublication", resourceId: winnerPayload.publishedGuide.id },
  });
  assert.equal(pubAuditRow.actorId, "dispatcher-pa4-a");
  assert.deepEqual(pubAuditRow.metadata, {
    guideVersion: 1,
    addressKey: createdNote.addressKey,
    sourceNoteId: createdNote.id,
    sourceDraftId: editedDraft.id,
    sourceDraftRevision: 3,
  });
  assert.equal(JSON.stringify(pubAuditRow).includes(rawNoteText), false);

  // Upgrade PA4 legacy PublishedGuide ("synthetic test street 1") from v1 -> v2 cleanly.
  const legacyNoteRes = await api(origin, "/api/rider/guides/notes", {
    cookie: riderCookie,
    method: "POST",
    body: {
      location: "Synthetic Test Street 1",
      rawText: `Legacy upgrade note ${runTag}: use signed visitor entrance after lobby check-in.`,
    },
  });
  assert.equal(legacyNoteRes.status, 201);
  const legacyNote = (await legacyNoteRes.json()).note;

  const legacyDraftRes = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(legacyNote.id)}/drafts`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: {
      title: "Synthetic Test Street 1 Access Guide",
      guidance: `Use the signed visitor entrance after lobby check-in (${runTag}).`,
    },
  });
  assert.equal(legacyDraftRes.status, 201);
  const legacyDraft = (await legacyDraftRes.json()).draft;

  const legacyApproveRes = await api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(legacyDraft.id)}/approve`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: { expectedDraftRevision: 1, expectedPublishedVersion: 1 },
  });
  assert.equal(legacyApproveRes.status, 200);
  const legacyUpgrade = await legacyApproveRes.json();
  assert.equal(legacyUpgrade.publishedGuide.version, 2);
  assert.equal(legacyUpgrade.supersededGuide?.version, 1);

  const v1LegacyPub = await db.guidePublication.findUniqueOrThrow({
    where: { hubId_addressKey_version: { hubId: "hub-pa4-a", addressKey: "synthetic test street 1", version: 1 } },
  });
  assert.equal(v1LegacyPub.decisionId, null);
  assert.ok(v1LegacyPub.supersededAt);
  const legacyProjection = await db.publishedGuide.findUniqueOrThrow({
    where: { hubId_addressKey: { hubId: "hub-pa4-a", addressKey: "synthetic test street 1" } },
  });
  assert.equal(legacyProjection.currentPublicationId, legacyUpgrade.publishedGuide.id);

  // 6b. Recheck regressions on PostgreSQL: private-detail publication block & title-only uncertainty preservation.
  const recheckTag = randomUUID().slice(0, 8);
  const privateNoteRaw = "Cổng phía đông. Mã cửa riêng của khách là 1234.";
  const privateNoteRes = await api(origin, "/api/rider/guides/notes", {
    cookie: riderCookie,
    method: "POST",
    body: {
      location: `Privacy Guard Tower ${recheckTag}`,
      rawText: privateNoteRaw,
      clientRequestId: `privacy-pg-${recheckTag}`,
    },
  });
  assert.equal(privateNoteRes.status, 201);
  const privateNote = (await privateNoteRes.json()).note;

  const privateDraftRes = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(privateNote.id)}/drafts`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: {
      title: `Privacy Guard Tower ${recheckTag} Access Guide`,
      guidance: privateNoteRaw,
      uncertaintyFlags: [{ field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" }],
    },
  });
  assert.equal(privateDraftRes.status, 201);
  const privateDraft = (await privateDraftRes.json()).draft;

  const auditBeforePrivacyBlock = await db.auditEvent.count({
    where: { hubId: "hub-pa4-a", action: "guide-publication" },
  });
  const blockedApprove = await api(
    origin,
    `/api/dispatch/guides/drafts/${encodeURIComponent(privateDraft.id)}/approve`,
    {
      cookie: dispatcherCookie,
      method: "POST",
      body: { expectedDraftRevision: 1, expectedPublishedVersion: 0 },
    },
  );
  assert.equal(blockedApprove.status, 400);
  assert.equal((await blockedApprove.json()).code, "PRIVATE_CONTENT_BLOCKED");

  const unapprovedAfterBlock = await db.guideDraft.findUniqueOrThrow({ where: { id: privateDraft.id } });
  assert.equal(unapprovedAfterBlock.status, "UNAPPROVED");
  assert.equal(unapprovedAfterBlock.revision, 1);
  assert.equal(
    await db.guidePublication.count({ where: { hubId: "hub-pa4-a", addressKey: privateNote.addressKey } }),
    0,
  );
  assert.equal(
    await db.auditEvent.count({ where: { hubId: "hub-pa4-a", action: "guide-publication" } }),
    auditBeforePrivacyBlock,
  );

  // Title-only PATCH preserves structured comma-containing uncertaintyFlags.
  const titlePatchRes = await api(origin, `/api/dispatch/guides/drafts/${encodeURIComponent(privateDraft.id)}`, {
    cookie: dispatcherCookie,
    method: "PATCH",
    body: {
      expectedRevision: 1,
      title: `Privacy Guard Tower ${recheckTag} — East Gate`,
    },
  });
  assert.equal(titlePatchRes.status, 200);
  const titlePatchedDraft = (await titlePatchRes.json()).draft;
  assert.deepEqual(titlePatchedDraft.uncertaintyFlags, [
    { field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" },
  ]);

  // Rider search cannot find private door code before or after restart.
  const riderBlockedSearch = await (
    await api(origin, `/api/rider/guides?q=${encodeURIComponent("1234")}`, { cookie: riderCookie })
  ).json();
  assert.equal(riderBlockedSearch.guides.some((g) => g.addressKey === privateNote.addressKey), false);

  // Recheck #4 on PostgreSQL: private door code inside note location/addressKey blocks approval & hides from Rider B.
  const unsafeLocation = `Tower Q ${recheckTag} - Mã cửa: 1234`;
  const towerQNoteRes = await api(origin, "/api/rider/guides/notes", {
    cookie: riderCookie,
    method: "POST",
    body: {
      location: unsafeLocation,
      rawText: "Dùng cổng phía đông.",
      clientRequestId: `tower-q-pg-${recheckTag}`,
    },
  });
  assert.equal(towerQNoteRes.status, 201);
  const towerQNote = (await towerQNoteRes.json()).note;

  const towerQDraftRes = await api(origin, `/api/dispatch/guides/notes/${encodeURIComponent(towerQNote.id)}/drafts`, {
    cookie: dispatcherCookie,
    method: "POST",
    body: {
      title: `Tower Q ${recheckTag}`,
      guidance: "Dùng cổng phía đông.",
    },
  });
  assert.equal(towerQDraftRes.status, 201);
  const towerQDraft = (await towerQDraftRes.json()).draft;

  const towerQApprove = await api(
    origin,
    `/api/dispatch/guides/drafts/${encodeURIComponent(towerQDraft.id)}/approve`,
    {
      cookie: dispatcherCookie,
      method: "POST",
      body: { expectedDraftRevision: 1, expectedPublishedVersion: 0 },
    },
  );
  assert.equal(towerQApprove.status, 400);
  const towerQErr = await towerQApprove.json();
  assert.equal(towerQErr.code, "PRIVATE_CONTENT_BLOCKED");
  assert.ok(towerQErr.errors.some((e) => e.field === "location" || e.field === "addressKey"));
  assert.equal(
    await db.guidePublication.count({ where: { hubId: "hub-pa4-a", addressKey: towerQNote.addressKey } }),
    0,
  );
  assert.equal(
    await db.auditEvent.count({ where: { hubId: "hub-pa4-a", action: "guide-publication" } }),
    auditBeforePrivacyBlock,
  );

  for (const query of [`Tower Q ${recheckTag}`, "1234"]) {
    const riderBSearch = await (
      await api(origin, `/api/rider/guides?q=${encodeURIComponent(query)}`, { cookie: secondRiderCookie })
    ).json();
    assert.equal(riderBSearch.guides.some((g) => g.addressKey === towerQNote.addressKey), false);
  }
  assert.equal(
    (await api(origin, `/api/rider/guides/${encodeURIComponent(towerQDraft.id)}`, { cookie: secondRiderCookie })).status,
    404,
  );

  // 7. Restart Next server completely and verify persistence, Admin audit API visibility (metadata omitted), and shared nav.
  await server.stop();
  server = await startNextServer(port);
  assert.equal(server.origin, origin);

  const postRestartSearch = await (
    await api(origin, `/api/rider/guides?q=${encodeURIComponent(runTag)}`, { cookie: riderCookie })
  ).json();
  assert.equal(postRestartSearch.guides.length, 2);

  const oldLegacyId = `pa4-guide:${Buffer.from("synthetic test street 1", "utf8").toString("base64url")}`;
  const redirectedLegacy = await (
    await api(origin, `/api/rider/guides/${encodeURIComponent(oldLegacyId)}`, { cookie: riderCookie })
  ).json();
  assert.equal(redirectedLegacy.guide.id, legacyUpgrade.publishedGuide.id);
  assert.equal(redirectedLegacy.guide.version, 2);
  assert.equal(redirectedLegacy.guide.superseded, true);
  assert.equal(redirectedLegacy.guide.supersededFromVersion, 1);

  const supersededLegacyPageRes = await fetch(`${origin}/rider/guides/${encodeURIComponent(oldLegacyId)}`, {
    headers: { cookie: riderCookie },
  });
  assert.equal(supersededLegacyPageRes.status, 200);
  const supersededLegacyHtml = await supersededLegacyPageRes.text();
  assert.ok(supersededLegacyHtml.includes('data-screen-id="S15-04"'));
  assert.ok(supersededLegacyHtml.replaceAll("<!-- -->", "").includes("Version 1 has been superseded"));
  assert.equal(supersededLegacyHtml.includes('data-screen-id="S15-05"'), false);

  const postRestartQueue = await (await api(origin, "/api/dispatch/guides", { cookie: dispatcherCookie })).json();
  assert.ok(postRestartQueue.notes.some((n) => n.id === createdNote.id));
  assert.ok(postRestartQueue.preparations.some((p) => p.id === prepBody.preparation.id));
  assert.ok(postRestartQueue.drafts.some((d) => d.id === prepBody.draft.id && d.status === "REJECTED"));
  assert.ok(postRestartQueue.publishedGuides.some((g) => g.id === winnerPayload.publishedGuide.id && g.isCurrent));
  assert.equal(
    postRestartQueue.notes.find((n) => n.id === privateNote.id)?.rawText,
    privateNoteRaw,
  );
  assert.deepEqual(
    postRestartQueue.drafts.find((d) => d.id === privateDraft.id)?.uncertaintyFlags,
    [{ field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" }],
  );
  assert.equal(
    postRestartQueue.notes.find((n) => n.id === towerQNote.id)?.location,
    unsafeLocation,
  );
  for (const query of [`Tower Q ${recheckTag}`, "1234"]) {
    const postRestartRiderBSearch = await (
      await api(origin, `/api/rider/guides?q=${encodeURIComponent(query)}`, { cookie: secondRiderCookie })
    ).json();
    assert.equal(postRestartRiderBSearch.guides.some((g) => g.addressKey === towerQNote.addressKey), false);
  }
  assert.equal(
    (await api(origin, `/api/rider/guides/${encodeURIComponent(towerQDraft.id)}`, { cookie: secondRiderCookie })).status,
    404,
  );

  // Admin audit API includes newly published GuidePublication events without leaking metadata.
  const adminAuditRes = await api(origin, "/api/admin/audit?action=guide-publication", { cookie: adminCookie });
  assert.equal(adminAuditRes.status, 200);
  const adminAuditRows = await adminAuditRes.json();
  for (const pubId of [winnerPayload.publishedGuide.id, legacyUpgrade.publishedGuide.id]) {
    const match = adminAuditRows.find((row) => row.resourceId === pubId);
    assert.ok(match, `Missing Admin audit row for ${pubId}`);
    assert.equal(match.actorId, "dispatcher-pa4-a");
    assert.equal(match.resourceType, "GuidePublication");
    assert.equal(Object.hasOwn(match, "metadata"), false, "Admin audit API must omit raw metadata");
  }

  // Shared navigation links & page role boundaries survive restart.
  const homeHtml = await (await api(origin, "/")).text();
  assert.ok(homeHtml.includes('href="/dispatch/guides"'));
  assert.ok(homeHtml.includes('href="/rider/guides"'));

  const dispatchRes = await api(origin, "/dispatch", { cookie: dispatcherCookie });
  assert.equal(dispatchRes.status, 200);
  const dispatchHtml = await dispatchRes.text();
  assert.ok(dispatchHtml.includes('href="/dispatch/guides"'));
  assert.ok(dispatchHtml.includes('href="/dispatch/reports"'));

  const riderRes = await api(origin, "/rider", { cookie: riderCookie });
  assert.equal(riderRes.status, 200);
  const riderHtml = await riderRes.text();
  assert.ok(riderHtml.includes('href="/rider/guides"'));
  assert.ok(riderHtml.includes('href="/rider/guides/notes"'));

  assert.equal((await api(origin, "/dispatch/guides", { cookie: riderCookie })).status, 403);
  assert.equal((await api(origin, "/dispatch/guides", { cookie: adminCookie })).status, 403);
  assert.equal((await api(origin, "/rider/guides", { cookie: dispatcherCookie })).status, 403);
  assert.equal((await api(origin, "/rider/guides", { cookie: adminCookie })).status, 403);
});

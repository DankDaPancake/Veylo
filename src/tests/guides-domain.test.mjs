import assert from "node:assert/strict";
import test from "node:test";
import { resolveSignInDestination } from "../app/sign-in/destination.ts";
import { loadPa5ContractFixture } from "../lib/guides/adapters/contract-fixture.ts";
import { createFixtureNormalizationAdapter } from "../lib/guides/adapters/fixture-normalizer.ts";
import { createFixtureGuideRepository } from "../lib/guides/adapters/fixture-repository.ts";
import { createInMemoryGuideAuditLogger } from "../lib/guides/adapters/memory-audit.ts";
import { decodeLegacyAddressKey } from "../lib/guides/adapters/prisma-repository.ts";
import {
  buildInitialManualDraftInputs,
  buildUpdateDraftPatchPayload,
  cloneEditableUncertaintyFlags,
  hasDraftEditorChanges,
  toNormalizedUncertaintyFlags,
} from "../lib/guides/editor-helpers.ts";
import { canRiderReadGuide } from "../lib/guides/policy.ts";
import { clearPendingNote, restorePendingNote, savePendingNote } from "../lib/guides/pending-note.ts";
import { createGuideService } from "../lib/guides/service.ts";
import {
  GuideError,
  assertPublishableGuideContent,
  decodeGuideIdRouteParam,
  findPrivateGuideDetails,
  legacyGuideId,
  normalizeAddressKey,
  sanitizeRiderReturnTo,
  validateGuideId,
  validateResourceId,
  validateSubmitNoteInput,
} from "../lib/guides/validation.ts";

const contract = loadPa5ContractFixture();

function actorFromContract(id) {
  const user = contract.users.find((item) => item.id === id);
  assert.ok(user, `Missing contract user ${id}`);
  return {
    userId: user.id,
    name: user.id,
    role: user.role,
    hubId: user.hubId,
    isActive: user.isActive,
  };
}

function createHarness(options) {
  const repository = createFixtureGuideRepository({ contract, seedDefaultHub: true });
  const normalizer = options?.normalizer ?? createFixtureNormalizationAdapter({ contract });
  const auditLogger = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });
  let tick = 0;
  const service = createGuideService({
    repository,
    normalizer,
    auditLogger,
    clock: () => new Date(Date.UTC(2026, 11, 21, 2, 0, tick++)),
  });
  return { repository, normalizer, auditLogger, service };
}

test("PA5 contract fixtures align for success, missing-fact, timeout, rejection, and audit", async () => {
  const { service, repository, auditLogger } = createHarness();
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");

  // 1. Success preparation on pa5-note-full preserves existing v1 publication and raw note.
  const prepSuccess = await service.prepareDraftFromNote(dispatcher, "pa5-note-full", {});
  assert.equal(prepSuccess.preparation.outcome, "success");
  assert.equal(prepSuccess.manualFallbackRequired, false);
  assert.ok(prepSuccess.draft);
  assert.equal(prepSuccess.draft.visibility, "dispatcher-review");
  assert.deepEqual(prepSuccess.draft.uncertainty, []);
  assert.equal(prepSuccess.draft.facts.length, 2);
  assert.equal(prepSuccess.note.rawText, contract.notes[0].rawText);

  // 2. Missing-fact preparation on pa5-note-partial flags parking uncertainty.
  const prepMissing = await service.prepareDraftFromNote(dispatcher, "pa5-note-partial", {});
  assert.equal(prepMissing.preparation.outcome, "missing-fact");
  assert.equal(prepMissing.manualFallbackRequired, false);
  assert.ok(prepMissing.draft);
  assert.deepEqual(prepMissing.draft.uncertainty, ["parking"]);
  assert.equal(prepMissing.draft.facts[0].field, "entrance");
  assert.equal(prepMissing.draft.facts[0].sourceExcerpt, "cổng phía tây");

  // 3. Timeout preparation on pa5-note-timeout emits null draft, preserves raw note, leaves published guides unchanged.
  const beforePublished = await repository.listPublishedGuides("pa5-hub-a");
  const prepTimeout = await service.prepareDraftFromNote(dispatcher, "pa5-note-timeout", {});
  assert.equal(prepTimeout.preparation.outcome, "timeout");
  assert.equal(prepTimeout.draft, null);
  assert.equal(prepTimeout.manualFallbackRequired, true);
  assert.equal((await repository.getRawNoteById("pa5-hub-a", "pa5-note-timeout"))?.rawText, contract.notes[2].rawText);
  assert.deepEqual(await repository.listPublishedGuides("pa5-hub-a"), beforePublished);

  // Manual fallback succeeds after timeout and publishes cleanly.
  const manual = await service.createManualDraft(dispatcher, "pa5-note-timeout", {
    title: "Atrium C Access Guide",
    guidance: "Gặp lễ tân ở sảnh tầng trệt.",
    uncertainty: [],
  });
  const published = await service.approveDraft(dispatcher, manual.draft.id, {
    expectedDraftRevision: manual.draft.revision,
    expectedPublishedVersion: 0,
  });
  assert.equal(published.publishedGuide.version, 1);
  assert.equal(published.auditEvent.action, "guide-publication");
  assert.equal(published.auditEvent.actorId, dispatcher.userId);
  assert.equal((await auditLogger.listByHub("pa5-hub-a")).length, 2);

  // 4. Contract rejected draft remains invisible to same-hub active rider.
  await assert.rejects(
    () => service.getPublishedGuide(rider, "pa5-draft-rejected"),
    (err) => err instanceof GuideError && err.status === 404 && err.code === "GUIDE_UNAVAILABLE",
  );
  const fullGuide = await service.getPublishedGuide(rider, "pa5-guide-full");
  assert.equal(fullGuide.version, 1);
});

test("UC16 raw note validation, persistence before AI, idempotent retry, and N07 concurrency", async () => {
  let normalizerCalls = 0;
  const { service, repository } = createHarness({
    normalizer: {
      name: "spy-normalizer",
      mode: "fixture",
      async normalize() {
        normalizerCalls += 1;
        throw new Error("AI outage");
      },
    },
  });
  const rider = actorFromContract("pa5-rider-a");
  const dispatcher = actorFromContract("pa5-dispatcher-a");

  // Validation boundaries: empty, whitespace-only, 501 chars, NUL byte, unknown fields.
  for (const bad of [
    null,
    [],
    { location: "Atrium D", rawText: "" },
    { location: "Atrium D", rawText: "   \n\t  " },
    { location: "Atrium D", rawText: "  " + "a".repeat(501) + "  " },
    { location: "   ", rawText: "Valid tip" },
    { location: "Atrium D", rawText: "Valid\u0000note" },
    { location: "Atrium D", rawText: "Valid note", authorId: "forged-user" },
  ]) {
    await assert.rejects(
      () => service.submitLocationNote(rider, bad),
      (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
    );
  }

  // Boundary 1 char and 500 trimmed chars succeed without invoking AI.
  const oneChar = await service.submitLocationNote(rider, { location: "  Atrium   D ", rawText: "  A  " });
  assert.equal(oneChar.created, true);
  assert.equal(oneChar.note.rawText, "A");
  assert.equal(oneChar.note.addressKey, "atrium d");

  const maxChars = await service.submitLocationNote(rider, {
    location: "Atrium E",
    rawText: `  ${"x".repeat(500)}  `,
  });
  assert.equal(maxChars.created, true);
  assert.equal(maxChars.note.rawText.length, 500);
  assert.equal(normalizerCalls, 0);

  // Idempotent retry returns the same note once and rejects conflicting reuse of clientRequestId.
  const first = await service.submitLocationNote(rider, {
    location: "Atrium F",
    rawText: "Vào cổng phụ bên hông.",
    clientRequestId: "req-abc-1",
  });
  const replay = await service.submitLocationNote(rider, {
    location: "Atrium F",
    rawText: "Vào cổng phụ bên hông.",
    clientRequestId: "req-abc-1",
  });
  assert.equal(first.created, true);
  assert.equal(replay.created, false);
  assert.equal(replay.note.id, first.note.id);

  await assert.rejects(
    () =>
      service.submitLocationNote(rider, {
        location: "Atrium F",
        rawText: "Different note text",
        clientRequestId: "req-abc-1",
      }),
    (err) => err instanceof GuideError && err.status === 409 && err.code === "IDEMPOTENCY_CONFLICT",
  );

  // New submission without clientRequestId may contain identical text.
  const separate = await service.submitLocationNote(rider, {
    location: "Atrium F",
    rawText: "Vào cổng phụ bên hông.",
  });
  assert.equal(separate.created, true);
  assert.notEqual(separate.note.id, first.note.id);

  // Unexpected AI adapter error during preparation still preserves raw note and enables manual fallback.
  const failedPrep = await service.prepareDraftFromNote(dispatcher, first.note.id, {});
  assert.equal(normalizerCalls, 1);
  assert.equal(failedPrep.preparation.outcome, "unavailable");
  assert.equal(failedPrep.manualFallbackRequired, true);
  assert.equal((await repository.getRawNoteById("pa5-hub-a", first.note.id))?.rawText, "Vào cổng phụ bên hông.");

  // N07: 50 concurrent writes + replays retain zero dropped unique notes and zero duplicate logical submissions.
  const beforeCount = (await repository.listRawNotes("pa5-hub-a")).length;
  const writes = Array.from({ length: 50 }, (_, index) => {
    const logicalIndex = Math.floor(index / 2); // 25 logical pairs of submission + duplicate replay
    return service.submitLocationNote(rider, {
      location: `Concurrent Building ${logicalIndex}`,
      rawText: `Note content ${logicalIndex}`,
      clientRequestId: `n07-${logicalIndex}`,
    });
  });
  const results = await Promise.all(writes);
  const afterCount = (await repository.listRawNotes("pa5-hub-a")).length;
  assert.equal(afterCount - beforeCount, 25);
  assert.equal(new Set(results.map((item) => item.note.id)).size, 25);
});

test("UC18 editing, rejection, superseding publication, provenance, and stale concurrency guards", async () => {
  const { service, repository } = createHarness();
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");

  // Prepare AI draft for pa5-note-full and edit it.
  const prep = await service.prepareDraftFromNote(dispatcher, "pa5-note-full", {});
  assert.ok(prep.draft);
  assert.equal(prep.draft.revision, 1);

  const edited = await service.updateDraft(dispatcher, prep.draft.id, {
    expectedRevision: 1,
    guidance: "Entrance: cổng phía đông. Parking: bãi dành cho khách (cập nhật).",
    uncertainty: [],
  });
  assert.equal(edited.draft.revision, 2);

  // Stale edit revision fails with 409 DRAFT_CONFLICT.
  await assert.rejects(
    () =>
      service.updateDraft(dispatcher, prep.draft.id, {
        expectedRevision: 1,
        guidance: "Stale edit",
      }),
    (err) => err instanceof GuideError && err.status === 409 && err.code === "DRAFT_CONFLICT",
  );

  // Stale published version (0 when v1 already exists) fails with 409 GUIDE_VERSION_CONFLICT.
  await assert.rejects(
    () =>
      service.approveDraft(dispatcher, prep.draft.id, {
        expectedDraftRevision: 2,
        expectedPublishedVersion: 0,
      }),
    (err) => err instanceof GuideError && err.status === 409 && err.code === "GUIDE_VERSION_CONFLICT",
  );

  // Forged publisher/actor fields rejected.
  await assert.rejects(
    () =>
      service.approveDraft(dispatcher, prep.draft.id, {
        expectedDraftRevision: 2,
        expectedPublishedVersion: 1,
        reviewerId: "forged-dispatcher",
      }),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );

  // Valid approval publishes v2, supersedes pa5-guide-full (v1), preserves provenance, records audit.
  const approved = await service.approveDraft(dispatcher, prep.draft.id, {
    expectedDraftRevision: 2,
    expectedPublishedVersion: 1,
  });
  assert.equal(approved.publishedGuide.version, 2);
  assert.equal(approved.publishedGuide.sourceNoteId, "pa5-note-full");
  assert.equal(approved.publishedGuide.sourceDraftId, prep.draft.id);
  assert.equal(approved.publishedGuide.sourceDraftRevision, 3);
  assert.equal(approved.publishedGuide.publishedById, dispatcher.userId);
  assert.equal(approved.supersededGuide?.id, "pa5-guide-full");
  assert.equal(approved.supersededGuide?.isCurrent, false);

  // Opening superseded v1 ID redirects active same-hub rider to v2 with update notice.
  const viaOldLink = await service.getPublishedGuide(rider, "pa5-guide-full");
  assert.equal(viaOldLink.id, approved.publishedGuide.id);
  assert.equal(viaOldLink.version, 2);
  assert.equal(viaOldLink.superseded, true);
  assert.equal(viaOldLink.supersededFromVersion, 1);

  // Second approval on already-reviewed draft fails with 409 ALREADY_REVIEWED.
  await assert.rejects(
    () =>
      service.approveDraft(dispatcher, prep.draft.id, {
        expectedDraftRevision: 3,
        expectedPublishedVersion: 2,
      }),
    (err) => err instanceof GuideError && err.status === 409 && err.code === "ALREADY_REVIEWED",
  );

  // Rejection requires a non-empty reason and leaves raw note + v2 guide untouched.
  const secondDraft = await service.createManualDraft(dispatcher, "pa5-note-full", {
    title: "Atrium A Draft",
    guidance: "Incomplete draft",
    uncertainty: [],
  });
  await assert.rejects(
    () =>
      service.rejectDraft(dispatcher, secondDraft.draft.id, {
        expectedDraftRevision: 1,
        reason: "   ",
      }),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );
  const rejected = await service.rejectDraft(dispatcher, secondDraft.draft.id, {
    expectedDraftRevision: 1,
    reason: "Missing parking instruction from raw note",
  });
  assert.equal(rejected.draft.status, "REJECTED");
  assert.equal(rejected.rawNotePreserved, true);
  assert.equal((await repository.findCurrentPublishedGuideByAddress("pa5-hub-a", "synthetic-atrium-a"))?.version, 2);

  // Rider DTO never exposes raw note, draft, uncertainty, reviewer ID, or recipient PII.
  const searchResults = await service.searchPublishedGuides(rider, "atrium");
  assert.equal(searchResults.length, 1);
  for (const forbiddenKey of [
    "rawText",
    "sourceNoteId",
    "sourceDraftId",
    "sourceDraftRevision",
    "publishedById",
    "uncertainty",
    "facts",
    "recipientName",
    "recipientPhone",
  ]) {
    assert.equal(Object.hasOwn(searchResults[0], forbiddenKey), false, `Leaked field ${forbiddenKey}`);
  }
});

test("N13 & N05 adversarial authorization matrix enforces 24+ negative role, activity, and hub boundaries", async () => {
  const { service } = createHarness();
  const activeAdmin = actorFromContract("pa5-admin");
  const inactiveAdmin = actorFromContract("pa5-admin-inactive");
  const activeDispatcher = actorFromContract("pa5-dispatcher-a");
  const activeRider = actorFromContract("pa5-rider-a");
  const inactiveRider = actorFromContract("pa5-rider-inactive");
  const crossHubRider = actorFromContract("pa5-rider-other-hub");
  const inactiveDispatcher = {
    userId: "disp-inactive",
    role: "DISPATCHER",
    hubId: "pa5-hub-a",
    isActive: false,
  };
  const hublessRider = {
    userId: "rider-nohub",
    role: "RIDER",
    hubId: null,
    isActive: true,
  };
  const crossHubDispatcher = {
    userId: "disp-hub-b",
    role: "DISPATCHER",
    hubId: "pa5-hub-b",
    isActive: true,
  };

  // Seed one unapproved draft in pa5-hub-a for adversarial rider direct-link checks.
  const unapproved = await service.createManualDraft(activeDispatcher, "pa5-note-partial", {
    title: "Private Draft",
    guidance: "Draft text",
    uncertainty: ["parking"],
  });

  const negativeCases = [
    { label: "01 anon rider search", run: () => service.searchPublishedGuides(null, ""), status: 401, code: "UNAUTHENTICATED" },
    { label: "02 anon rider view", run: () => service.getPublishedGuide(null, "pa5-guide-full"), status: 401, code: "UNAUTHENTICATED" },
    { label: "03 anon rider submit note", run: () => service.submitLocationNote(null, { location: "X", rawText: "Y" }), status: 401, code: "UNAUTHENTICATED" },
    { label: "04 anon dispatcher queue", run: () => service.getReviewQueue(null), status: 401, code: "UNAUTHENTICATED" },
    { label: "05 active admin rider search", run: () => service.searchPublishedGuides(activeAdmin, ""), status: 403, code: "FORBIDDEN" },
    { label: "06 active admin rider submit", run: () => service.submitLocationNote(activeAdmin, { location: "X", rawText: "Y" }), status: 403, code: "FORBIDDEN" },
    { label: "07 active admin dispatcher queue", run: () => service.getReviewQueue(activeAdmin), status: 403, code: "FORBIDDEN" },
    { label: "08 active admin prepare", run: () => service.prepareDraftFromNote(activeAdmin, "pa5-note-full", {}), status: 403, code: "FORBIDDEN" },
    { label: "09 active admin approve", run: () => service.approveDraft(activeAdmin, unapproved.draft.id, { expectedDraftRevision: 1, expectedPublishedVersion: 0 }), status: 403, code: "FORBIDDEN" },
    { label: "10 inactive admin queue", run: () => service.getReviewQueue(inactiveAdmin), status: 403, code: "FORBIDDEN" },
    { label: "11 inactive rider search", run: () => service.searchPublishedGuides(inactiveRider, ""), status: 403, code: "FORBIDDEN" },
    { label: "12 inactive rider view", run: () => service.getPublishedGuide(inactiveRider, "pa5-guide-full"), status: 403, code: "FORBIDDEN" },
    { label: "13 inactive rider stop preview", run: () => service.getStopGuidePreview(inactiveRider, "Synthetic Atrium A"), status: 403, code: "FORBIDDEN" },
    { label: "14 inactive rider submit note", run: () => service.submitLocationNote(inactiveRider, { location: "X", rawText: "Y" }), status: 403, code: "FORBIDDEN" },
    { label: "15 hubless rider search", run: () => service.searchPublishedGuides(hublessRider, ""), status: 403, code: "FORBIDDEN" },
    { label: "16 inactive dispatcher queue", run: () => service.getReviewQueue(inactiveDispatcher), status: 403, code: "FORBIDDEN" },
    { label: "17 active rider dispatcher queue", run: () => service.getReviewQueue(activeRider), status: 403, code: "FORBIDDEN" },
    { label: "18 active rider approve draft", run: () => service.approveDraft(activeRider, unapproved.draft.id, { expectedDraftRevision: 1, expectedPublishedVersion: 0 }), status: 403, code: "FORBIDDEN" },
    { label: "19 active rider reject draft", run: () => service.rejectDraft(activeRider, unapproved.draft.id, { expectedDraftRevision: 1, reason: "Forged" }), status: 403, code: "FORBIDDEN" },
    { label: "20 active dispatcher rider submit", run: () => service.submitLocationNote(activeDispatcher, { location: "X", rawText: "Y" }), status: 403, code: "FORBIDDEN" },
    { label: "21 cross-hub rider direct guide", run: () => service.getPublishedGuide(crossHubRider, "pa5-guide-full"), status: 404, code: "GUIDE_UNAVAILABLE" },
    { label: "22 same-hub rider unapproved draft", run: () => service.getPublishedGuide(activeRider, unapproved.draft.id), status: 404, code: "GUIDE_UNAVAILABLE" },
    { label: "23 same-hub rider rejected draft", run: () => service.getPublishedGuide(activeRider, "pa5-draft-rejected"), status: 404, code: "GUIDE_UNAVAILABLE" },
    { label: "24 same-hub rider raw note id", run: () => service.getPublishedGuide(activeRider, "pa5-note-full"), status: 404, code: "GUIDE_UNAVAILABLE" },
    { label: "25 cross-hub dispatcher prepare", run: () => service.prepareDraftFromNote(crossHubDispatcher, "pa5-note-full", {}), status: 404, code: "NOTE_NOT_FOUND" },
    { label: "26 cross-hub dispatcher approve", run: () => service.approveDraft(crossHubDispatcher, unapproved.draft.id, { expectedDraftRevision: 1, expectedPublishedVersion: 0 }), status: 404, code: "DRAFT_NOT_FOUND" },
  ];

  for (const item of negativeCases) {
    await assert.rejects(
      item.run,
      (err) => err instanceof GuideError && err.status === item.status && err.code === item.code,
      `Failed case ${item.label}`,
    );
  }

  // Cross-hub search & stop preview return empty/null without exposing Hub A data.
  assert.deepEqual(await service.searchPublishedGuides(crossHubRider, ""), []);
  assert.equal(await service.getStopGuidePreview(crossHubRider, "Synthetic Atrium A"), null);

  // Same-hub rider search never reveals unapproved or rejected drafts.
  const hubAGuides = await service.searchPublishedGuides(activeRider, "");
  assert.deepEqual(hubAGuides.map((g) => g.id), ["pa5-guide-full"]);

  // Policy truth-table checks matching BOOYAH-47 guideReads.
  assert.equal(canRiderReadGuide(activeRider, { hubId: "pa5-hub-a", publication: "published" }), true);
  assert.equal(canRiderReadGuide(activeRider, { hubId: "pa5-hub-a", publication: "draft" }), false);
  assert.equal(canRiderReadGuide(activeRider, { hubId: "pa5-hub-a", publication: "rejected" }), false);
  assert.equal(canRiderReadGuide(inactiveRider, { hubId: "pa5-hub-a", publication: "published" }), false);
  assert.equal(canRiderReadGuide(crossHubRider, { hubId: "pa5-hub-a", publication: "published" }), false);

  // ReturnTo sanitization & addressKey normalization helpers.
  assert.equal(normalizeAddressKey("  Atrium   A \n "), "atrium a");
  assert.equal(sanitizeRiderReturnTo("/rider/shifts/s1/stops/st1"), "/rider/shifts/s1/stops/st1");
  assert.equal(sanitizeRiderReturnTo("https://evil.example/steal"), "/rider/guides");
  assert.equal(sanitizeRiderReturnTo("//evil.example"), "/rider/guides");
  assert.equal(sanitizeRiderReturnTo("/rider/../dispatch/guides"), "/rider/guides");
  assert.equal(sanitizeRiderReturnTo("/dispatch/guides"), "/rider/guides");
});

test("PR #47 regressions: audit rollback atomicity, canonical sourceGuideId, and user-scoped 401 recovery", async () => {
  // 1. Throwing auditLogger rolls back publication cleanly so no guide publishes without an N18 audit record.
  const repository = createFixtureGuideRepository({ contract, seedDefaultHub: true });
  const normalizer = createFixtureNormalizationAdapter({ contract });
  const baseAudit = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });
  let shouldFailAudit = true;
  const flakyAudit = {
    async record(event) {
      if (shouldFailAudit) {
        throw new Error("Audit store temporarily unavailable");
      }
      return baseAudit.record(event);
    },
    listByHub: (hubId) => baseAudit.listByHub(hubId),
  };
  const service = createGuideService({
    repository,
    normalizer,
    auditLogger: flakyAudit,
    clock: () => new Date(Date.UTC(2026, 11, 21, 7, 0, 0)),
  });

  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");

  // 2. Canonical sourceGuideId preserves seeded synthetic-atrium-a even when Rider displays "Atrium A".
  const correction = await service.submitLocationNote(rider, {
    location: "Atrium A",
    rawText: "Cổng đông bảo trì, đi cổng bắc tạm thời.",
    sourceGuideId: "pa5-guide-full",
  });
  assert.equal(correction.note.addressKey, "synthetic-atrium-a");

  // Submitting with a changed location does NOT inherit the old guide's addressKey.
  const differentPlace = await service.submitLocationNote(rider, {
    location: "Atrium Z",
    rawText: "Tòa nhà khác hoàn toàn.",
    sourceGuideId: "pa5-guide-full",
  });
  assert.equal(differentPlace.note.addressKey, "atrium z");

  const draftRes = await service.createManualDraft(dispatcher, correction.note.id, {
    title: "Atrium A Access Guide",
    guidance: "Cổng đông bảo trì, đi cổng bắc tạm thời.",
  });

  // Audit failure aborts approval cleanly without leaving draft APPROVED or publishing v2.
  await assert.rejects(() =>
    service.approveDraft(dispatcher, draftRes.draft.id, {
      expectedDraftRevision: 1,
      expectedPublishedVersion: 1,
    }),
  );
  const retainedDraft = await repository.getDraftById("pa5-hub-a", draftRes.draft.id);
  assert.equal(retainedDraft?.status, "UNAPPROVED");
  assert.equal(retainedDraft?.revision, 1);
  assert.equal(
    (await repository.findCurrentPublishedGuideByAddress("pa5-hub-a", "synthetic-atrium-a"))?.version,
    1,
  );
  assert.equal((await service.getPublishedGuide(rider, "pa5-guide-full")).version, 1);

  // Once audit logger recovers, retrying approval with the original revision succeeds cleanly.
  shouldFailAudit = false;
  const recovered = await service.approveDraft(dispatcher, draftRes.draft.id, {
    expectedDraftRevision: 1,
    expectedPublishedVersion: 1,
  });
  assert.equal(recovered.publishedGuide.version, 2);
  assert.equal(recovered.auditEvent.resourceId, recovered.publishedGuide.id);

  // Old guide link pa5-guide-full now redirects to v2 with update notice.
  const redirected = await service.getPublishedGuide(rider, "pa5-guide-full");
  assert.equal(redirected.version, 2);
  assert.equal(redirected.superseded, true);
  assert.equal(redirected.supersededFromVersion, 1);

  // 3. User-scoped pending note storage restores 401 interrupted submission only for the same user.
  const store = new Map();
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
  savePendingNote(mockStorage, rider.userId, {
    location: "Atrium A",
    rawText: "Cổng bắc mở 24/7",
    clientRequestId: "retry-after-401",
    sourceGuideId: "pa5-guide-full",
  });
  assert.equal(restorePendingNote(mockStorage, "pa5-rider-b"), null);
  const restored = restorePendingNote(mockStorage, rider.userId);
  assert.deepEqual(restored, {
    location: "Atrium A",
    rawText: "Cổng bắc mở 24/7",
    clientRequestId: "retry-after-401",
    sourceGuideId: "pa5-guide-full",
  });
  clearPendingNote(mockStorage, rider.userId);
  assert.equal(restorePendingNote(mockStorage, rider.userId), null);
});

test("PR #47 recheck: concurrent fixture approvals serialize so only winner appends an audit record", async () => {
  const repository = createFixtureGuideRepository({ contract, seedDefaultHub: true });
  const normalizer = createFixtureNormalizationAdapter({ contract });
  const baseAudit = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });
  const delayedAudit = {
    async record(event) {
      await new Promise((resolve) => setTimeout(resolve, 15));
      return baseAudit.record(event);
    },
    listByHub: (hubId) => baseAudit.listByHub(hubId),
  };
  const service = createGuideService({
    repository,
    normalizer,
    auditLogger: delayedAudit,
    clock: () => new Date(Date.UTC(2026, 11, 21, 8, 0, 0)),
  });

  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const initialAuditCount = (await delayedAudit.listByHub("pa5-hub-a")).length;
  const draft1 = await service.createManualDraft(dispatcher, "pa5-note-full", {
    title: "Atrium A Concurrent Guide",
    guidance: "Use the east entrance.",
  });

  // 1. Concurrent approvals against the same draft/revision produce 1 winner and 1 new audit event.
  const sameDraftRace = await Promise.allSettled([
    service.approveDraft(dispatcher, draft1.draft.id, {
      expectedDraftRevision: 1,
      expectedPublishedVersion: 1,
    }),
    service.approveDraft(dispatcher, draft1.draft.id, {
      expectedDraftRevision: 1,
      expectedPublishedVersion: 1,
    }),
  ]);
  const fulfilled = sameDraftRace.filter((r) => r.status === "fulfilled");
  const rejected = sameDraftRace.filter((r) => r.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.ok(rejected[0].reason instanceof GuideError);
  assert.equal(rejected[0].reason.status, 409);
  assert.equal(rejected[0].reason.code, "ALREADY_REVIEWED");

  const auditsAfterSameRace = await delayedAudit.listByHub("pa5-hub-a");
  assert.equal(auditsAfterSameRace.length, initialAuditCount + 1);
  assert.equal(auditsAfterSameRace[0].resourceId, fulfilled[0].value.publishedGuide.id);

  // 2. Two distinct drafts racing for the same location also produce 1 winner and 1 audit event.
  const draftA = await service.createManualDraft(dispatcher, "pa5-note-partial", {
    title: "Atrium B Draft A",
    guidance: "Use west entrance A.",
  });
  const draftB = await service.createManualDraft(dispatcher, "pa5-note-partial", {
    title: "Atrium B Draft B",
    guidance: "Use west entrance B.",
  });
  const distinctDraftRace = await Promise.allSettled([
    service.approveDraft(dispatcher, draftA.draft.id, {
      expectedDraftRevision: 1,
      expectedPublishedVersion: 0,
    }),
    service.approveDraft(dispatcher, draftB.draft.id, {
      expectedDraftRevision: 1,
      expectedPublishedVersion: 0,
    }),
  ]);
  const win2 = distinctDraftRace.filter((r) => r.status === "fulfilled");
  const lose2 = distinctDraftRace.filter((r) => r.status === "rejected");
  assert.equal(win2.length, 1);
  assert.equal(lose2.length, 1);
  assert.ok(lose2[0].reason instanceof GuideError);
  assert.equal(lose2[0].reason.status, 409);
  assert.equal(lose2[0].reason.code, "GUIDE_VERSION_CONFLICT");

  const auditsAfterSecondRace = await delayedAudit.listByHub("pa5-hub-a");
  assert.equal(auditsAfterSecondRace.length, initialAuditCount + 2);
  assert.equal(auditsAfterSecondRace[0].resourceId, win2[0].value.publishedGuide.id);
});

test("PR #47 recheck #1: manual draft starts empty and private details are blocked from publication", async () => {
  const { service, repository, auditLogger } = createHarness();
  const rider = actorFromContract("pa5-rider-a");
  const dispatcher = actorFromContract("pa5-dispatcher-a");

  const submitted = await service.submitLocationNote(rider, {
    location: "Private Code Tower",
    rawText: "Cổng phía đông. Mã cửa riêng của khách là 1234.",
    clientRequestId: "privacy-note-1",
  });

  // Manual draft UI initializer starts empty and never copies note.rawText into guidance.
  const initialManual = buildInitialManualDraftInputs(submitted.note);
  assert.equal(initialManual.title, "Private Code Tower Access Guide");
  assert.equal(initialManual.guidance, "");
  assert.deepEqual(initialManual.uncertaintyFlags, []);

  // Raw note stays preserved in Dispatcher queue.
  const queueBefore = await service.getReviewQueue(dispatcher);
  assert.equal(
    queueBefore.notes.find((n) => n.id === submitted.note.id)?.rawText,
    "Cổng phía đông. Mã cửa riêng của khách là 1234.",
  );

  // Even if a draft somehow receives private details, approval rejects with 400 PRIVATE_CONTENT_BLOCKED.
  const privateSamples = [
    { category: "access-code", guidance: "Cổng phía đông. Mã cửa riêng của khách là 1234." },
    { category: "access-code", guidance: "Mã cổng #4567" },
    { category: "access-code", guidance: "Nhấn *1234# để mở cửa." },
    { category: "phone-number", guidance: "Gọi 0901234567 trước khi vào." },
    { category: "email", guidance: "Liên hệ guest@example.com để nhận thẻ." },
    { category: "order-code", guidance: "Đơn DEMO-201 giao ở quầy bảo vệ." },
    { category: "recipient-detail", guidance: "Người nhận: Nguyễn Văn A tại sảnh." },
  ];

  const auditCountBefore = (await auditLogger.listByHub("pa5-hub-a")).length;
  for (const sample of privateSamples) {
    assert.ok(
      findPrivateGuideDetails({ title: "Private Code Tower Access Guide", guidance: sample.guidance }).some(
        (item) => item.category === sample.category,
      ),
      `Expected ${sample.category} detection for: ${sample.guidance}`,
    );
    const badDraft = await service.createManualDraft(dispatcher, submitted.note.id, {
      title: "Private Code Tower Access Guide",
      guidance: sample.guidance,
    });
    await assert.rejects(
      () =>
        service.approveDraft(dispatcher, badDraft.draft.id, {
          expectedDraftRevision: 1,
          expectedPublishedVersion: 0,
        }),
      (err) => err instanceof GuideError && err.status === 400 && err.code === "PRIVATE_CONTENT_BLOCKED",
    );
    const retainedDraft = await repository.getDraftById("pa5-hub-a", badDraft.draft.id);
    assert.equal(retainedDraft?.status, "UNAPPROVED");
    assert.equal(retainedDraft?.revision, 1);
  }
  assert.equal((await auditLogger.listByHub("pa5-hub-a")).length, auditCountBefore);
  assert.deepEqual(await service.searchPublishedGuides(rider, "1234"), []);
  assert.deepEqual(await service.searchPublishedGuides(rider, "Private Code Tower"), []);
  assert.equal(await service.getStopGuidePreview(rider, "Private Code Tower"), null);

  // Clean guidance examples must not trigger false positives.
  for (const cleanGuidance of [
    "Vào cổng phía đông. Gửi xe ở bãi dành cho khách.",
    "Đi cổng B phía sau, gửi xe tầng hầm B1.",
    "Vào cổng phụ hẻm 12, gửi xe trước sảnh B.",
    "Use north service entrance; security booth checks ID (01234567).",
    "Cửa sau khóa sau 18h. Hỏi lễ tân lấy thẻ ra vào.",
    "Bãi xe cho khách hàng tại hầm B1.",
    "Entrance: cổng phía đông. Unit #405 reception on floor 4.",
  ]) {
    assert.deepEqual(
      findPrivateGuideDetails({ title: "Clean Access Guide", guidance: cleanGuidance }),
      [],
      `Unexpected false positive for: ${cleanGuidance}`,
    );
  }

  // Editing out the private code allows clean publication while retaining verbatim raw note for Dispatchers.
  const sanitizedDraft = await service.createManualDraft(dispatcher, submitted.note.id, {
    title: "Private Code Tower Access Guide",
    guidance: "Cổng phía đông. Mã cửa riêng của khách là 1234.",
  });
  const edited = await service.updateDraft(dispatcher, sanitizedDraft.draft.id, {
    expectedRevision: 1,
    guidance: "Cổng phía đông.",
  });
  const published = await service.approveDraft(dispatcher, edited.draft.id, {
    expectedDraftRevision: 2,
    expectedPublishedVersion: 0,
  });

  const riderSearch = await service.searchPublishedGuides(rider, "Private Code Tower");
  assert.equal(riderSearch.length, 1);
  assert.equal(riderSearch[0].guidance, "Cổng phía đông.");
  assert.equal(riderSearch[0].guidance.includes("1234"), false);

  const riderDetail = await service.getPublishedGuide(rider, published.publishedGuide.id);
  assert.equal(riderDetail.guidance, "Cổng phía đông.");
  assert.equal(riderDetail.guidance.includes("1234"), false);

  const stopPreview = await service.getStopGuidePreview(rider, "Private Code Tower");
  assert.equal(stopPreview?.guidance, "Cổng phía đông.");

  const queueAfter = await service.getReviewQueue(dispatcher);
  assert.equal(
    queueAfter.notes.find((n) => n.id === submitted.note.id)?.rawText,
    "Cổng phía đông. Mã cửa riêng của khách là 1234.",
  );
});

test("PR #47 recheck #2: title-only edits omit uncertainty and preserve comma-containing structured flags", async () => {
  const { service, repository } = createHarness();
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");

  const noteRes = await service.submitLocationNote(rider, {
    location: "Comma Flag Building",
    rawText: "Cổng A, có thể là B.",
  });

  const initialFlags = [
    { field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, có thể là B" },
    { field: "parking", kind: "missing", sourceExcerpt: null },
  ];
  const created = await service.createManualDraft(dispatcher, noteRes.note.id, {
    title: "Comma Flag Building Access Guide",
    guidance: "Unconfirmed source note excerpt: Cổng A, có thể là B",
    uncertaintyFlags: initialFlags,
  });

  const editorFlags = cloneEditableUncertaintyFlags(created.draft.uncertaintyFlags);
  assert.equal(
    hasDraftEditorChanges(created.draft, {
      title: created.draft.title,
      guidance: created.draft.guidance,
      uncertaintyFlags: editorFlags,
    }),
    false,
  );

  // Title-only edit omits uncertainty and uncertaintyFlags from PATCH payload.
  const patchPayload = buildUpdateDraftPatchPayload(created.draft, {
    title: "Comma Flag Building — East/West Gate Guide",
    guidance: created.draft.guidance,
    uncertaintyFlags: editorFlags,
  });
  assert.deepEqual(patchPayload, {
    expectedRevision: 1,
    title: "Comma Flag Building — East/West Gate Guide",
  });
  assert.equal(Object.hasOwn(patchPayload, "uncertainty"), false);
  assert.equal(Object.hasOwn(patchPayload, "uncertaintyFlags"), false);

  await service.updateDraft(dispatcher, created.draft.id, patchPayload);
  const reloadedFromRepo = await repository.getDraftById("pa5-hub-a", created.draft.id);
  assert.equal(reloadedFromRepo?.title, "Comma Flag Building — East/West Gate Guide");
  assert.deepEqual(reloadedFromRepo?.uncertaintyFlags, initialFlags);

  const reloadedFromQueue = (await service.getReviewQueue(dispatcher)).drafts.find(
    (d) => d.id === created.draft.id,
  );
  assert.deepEqual(reloadedFromQueue?.uncertaintyFlags, initialFlags);

  // Editing structured flags with commas directly also roundtrips losslessly.
  const editedFlagsPatch = buildUpdateDraftPatchPayload(reloadedFromRepo, {
    title: reloadedFromRepo.title,
    guidance: reloadedFromRepo.guidance,
    uncertaintyFlags: toNormalizedUncertaintyFlags([
      { field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, hoặc cổng phụ, sau 18h" },
    ]).map((f) => ({ field: f.field, kind: f.kind, sourceExcerpt: f.sourceExcerpt ?? "" })),
  });
  await service.updateDraft(dispatcher, created.draft.id, editedFlagsPatch);
  const afterFlagEdit = await repository.getDraftById("pa5-hub-a", created.draft.id);
  assert.deepEqual(afterFlagEdit?.uncertaintyFlags, [
    { field: "entrance", kind: "ambiguous", sourceExcerpt: "Cổng A, hoặc cổng phụ, sau 18h" },
  ]);
});

test("PR #47 recheck #4: private details in location or addressKey block publication and stay hidden from second Rider", async () => {
  const { service, repository, auditLogger } = createHarness();
  const riderA = actorFromContract("pa5-rider-a");
  const riderB = actorFromContract("pa5-rider-b");
  const dispatcher = actorFromContract("pa5-dispatcher-a");

  const unsafeLocation = "Tower Q - Mã cửa: 1234";
  const submitted = await service.submitLocationNote(riderA, {
    location: unsafeLocation,
    rawText: "Dùng cổng phía đông.",
    clientRequestId: "location-privacy-1",
  });

  const draftRes = await service.createManualDraft(dispatcher, submitted.note.id, {
    title: "Tower Q",
    guidance: "Dùng cổng phía đông.",
  });

  const auditCountBefore = (await auditLogger.listByHub("pa5-hub-a")).length;
  await assert.rejects(
    () =>
      service.approveDraft(dispatcher, draftRes.draft.id, {
        expectedDraftRevision: 1,
        expectedPublishedVersion: 0,
      }),
    (err) =>
      err instanceof GuideError &&
      err.status === 400 &&
      err.code === "PRIVATE_CONTENT_BLOCKED" &&
      err.errors.some((e) => e.field === "location" || e.field === "addressKey"),
  );

  const retainedDraft = await repository.getDraftById("pa5-hub-a", draftRes.draft.id);
  assert.equal(retainedDraft?.status, "UNAPPROVED");
  assert.equal(retainedDraft?.revision, 1);
  assert.equal((await auditLogger.listByHub("pa5-hub-a")).length, auditCountBefore);

  // Second same-hub Rider cannot see the blocked code via search, direct lookup, or stop preview.
  assert.deepEqual(await service.searchPublishedGuides(riderB, "Tower Q"), []);
  assert.deepEqual(await service.searchPublishedGuides(riderB, "1234"), []);
  await assert.rejects(
    () => service.getPublishedGuide(riderB, draftRes.draft.id),
    (err) => err instanceof GuideError && err.status === 404 && err.code === "GUIDE_UNAVAILABLE",
  );
  await assert.rejects(
    () => service.getPublishedGuide(riderB, submitted.note.id),
    (err) => err instanceof GuideError && err.status === 404 && err.code === "GUIDE_UNAVAILABLE",
  );
  assert.equal(await service.getStopGuidePreview(riderB, unsafeLocation), null);
  assert.equal(await service.getStopGuidePreview(riderB, "Tower Q"), null);

  // Original raw note remains preserved for Dispatcher review.
  const queue = await service.getReviewQueue(dispatcher);
  assert.equal(queue.notes.find((n) => n.id === submitted.note.id)?.location, unsafeLocation);

  // Guard catches private details even if only addressKey contains them (including lowercase order codes).
  assert.throws(
    () =>
      assertPublishableGuideContent({
        title: "Tower Q",
        guidance: "Dùng cổng phía đông.",
        location: "Tower Q",
        addressKey: "tower q - mã cửa: 1234",
      }),
    (err) =>
      err instanceof GuideError &&
      err.status === 400 &&
      err.code === "PRIVATE_CONTENT_BLOCKED" &&
      err.errors.some((e) => e.field === "addressKey"),
  );
  assert.throws(
    () =>
      assertPublishableGuideContent({
        title: "Tower Q",
        guidance: "Dùng cổng phía đông.",
        location: "Tower Q",
        addressKey: "tower q - demo-201",
      }),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "PRIVATE_CONTENT_BLOCKED",
  );

  // Standard street numbers and building codes stay permitted.
  for (const safeLoc of ["123 Lê Lợi, Quận 1", "Synthetic Test Street 1", "Tower 12B - Block 3"]) {
    assert.deepEqual(
      findPrivateGuideDetails({
        title: `${safeLoc} Access Guide`,
        guidance: "Dùng cổng phía đông.",
        location: safeLoc,
        addressKey: normalizeAddressKey(safeLoc),
      }),
      [],
      `Unexpected false positive for safe location: ${safeLoc}`,
    );
  }
});

test("createFixtureNormalizationAdapter returns CANCELLED immediately when AbortSignal is already aborted", async () => {
  const adapter = createFixtureNormalizationAdapter({ contract });
  const controller = new AbortController();
  controller.abort();

  const result = await adapter.normalize({
    noteId: "pa5-note-full",
    rawText: "Entrance on left side.",
    location: "Synthetic Building 12",
    addressKey: "synthetic building 12",
    signal: controller.signal,
  });

  assert.equal(result.outcome, "cancelled");
  assert.equal(result.errorCode, "CANCELLED");
  assert.equal(result.draft, null);
  assert.equal(result.manualFallback, true);
  assert.equal(result.publicationChanged, false);
});

test("decodeGuideIdRouteParam decodes single-encoded legacy IDs safely without double-decoding", () => {
  const canonical = "pa4-guide:c3ludGhldGljIHRlc3Qgc3RyZWV0IDE";
  assert.equal(decodeGuideIdRouteParam("pa4-guide%3Ac3ludGhldGljIHRlc3Qgc3RyZWV0IDE"), canonical);
  assert.equal(decodeGuideIdRouteParam("pa4-guide%3ac3ludGhldGljIHRlc3Qgc3RyZWV0IDE"), canonical);
  assert.equal(decodeGuideIdRouteParam(canonical), canonical);
  assert.equal(decodeLegacyAddressKey(decodeGuideIdRouteParam("pa4-guide%3Ac3ludGhldGljIHRlc3Qgc3RyZWV0IDE")), "synthetic test street 1");
  assert.equal(decodeGuideIdRouteParam("pa5-guide-full"), "pa5-guide-full");
  assert.equal(
    decodeGuideIdRouteParam("pa4-guide%253Ac3ludGhldGljIHRlc3Qgc3RyZWV0IDE"),
    "pa4-guide%3Ac3ludGhldGljIHRlc3Qgc3RyZWV0IDE",
  );
  assert.equal(decodeGuideIdRouteParam("%E0%A4%A"), "%E0%A4%A");
  assert.throws(
    () => validateResourceId(decodeGuideIdRouteParam("bad%00id"), "guideId"),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );
});

test("validateGuideId and submit-note sourceGuideId accept canonical legacy IDs over 160 chars up to 255 code points", () => {
  const key112 = "a".repeat(112);
  const id112 = legacyGuideId(key112);
  assert.equal(id112.length, 160);
  assert.equal(validateGuideId(id112, "guideId"), id112);
  assert.equal(decodeLegacyAddressKey(id112), key112);

  const key113 = "b".repeat(113);
  const id113 = legacyGuideId(key113);
  assert.equal(id113.length, 161);
  assert.equal(validateGuideId(id113, "guideId"), id113);
  assert.equal(decodeLegacyAddressKey(id113), key113);

  const unicodePrefix = "đường ";
  const key114 = unicodePrefix + "c".repeat(114 - Buffer.byteLength(unicodePrefix, "utf8"));
  assert.equal(Buffer.byteLength(key114, "utf8"), 114);
  const id114 = legacyGuideId(key114);
  assert.equal(id114.length, 162);
  assert.equal(validateGuideId(id114, "guideId"), id114);
  assert.equal(decodeLegacyAddressKey(id114), key114);

  const key255Unicode = "ờ".repeat(255);
  assert.ok(Buffer.byteLength(key255Unicode, "utf8") > 700);
  const id255Unicode = legacyGuideId(key255Unicode);
  assert.equal(validateGuideId(id255Unicode, "guideId"), id255Unicode);
  assert.equal(decodeLegacyAddressKey(id255Unicode), key255Unicode);

  const id256Unicode = legacyGuideId("đ".repeat(256));
  assert.throws(
    () => validateGuideId(id256Unicode, "guideId"),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );

  const reg160 = "p".repeat(160);
  const reg161 = "p".repeat(161);
  assert.equal(validateGuideId(reg160, "guideId"), reg160);
  assert.throws(
    () => validateGuideId(reg161, "guideId"),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );

  assert.throws(
    () => validateGuideId(`pa4-guide:${"!".repeat(155)}`, "guideId"),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );
  assert.throws(
    () => validateGuideId(`pa4-guide:${"a".repeat(153)}`, "guideId"),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );

  const accepted113 = validateSubmitNoteInput({
    location: key113,
    rawText: "Entrance near east security desk.",
    sourceGuideId: id113,
  });
  assert.equal(accepted113.sourceGuideId, id113);

  const accepted114 = validateSubmitNoteInput({
    location: key114,
    rawText: "Vào cổng bên hông tòa nhà.",
    sourceGuideId: id114,
  });
  assert.equal(accepted114.sourceGuideId, id114);

  assert.throws(
    () =>
      validateSubmitNoteInput({
        location: "Synthetic Building",
        rawText: "Entrance on left.",
        sourceGuideId: reg161,
      }),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );
});

test("resolveSignInDestination restores valid Rider guide routes and rejects unsafe targets", () => {
  for (const existing of [
    "/orders",
    "/admin/accounts",
    "/admin/hub",
    "/admin/audit",
    "/shifts",
    "/rider/shift",
    "/dispatch",
    "/dispatch/guides",
    "/rider",
    "/rider/shifts/shift-pa4-a01",
    "/rider/shifts/shift-pa4-a01/stops/stop-pa4-a01",
  ]) {
    assert.equal(resolveSignInDestination(existing), existing);
  }

  const unicodeKey114 = "đường " + "c".repeat(114 - Buffer.byteLength("đường ", "utf8"));
  const longLegacyEncoded = encodeURIComponent(legacyGuideId(unicodeKey114));
  const shortLegacyEncoded = encodeURIComponent(legacyGuideId("synthetic test street 1"));
  for (const guideDest of [
    "/rider/guides",
    "/rider/guides/pa5-guide-full",
    `/rider/guides/${shortLegacyEncoded}`,
    `/rider/guides/${longLegacyEncoded}`,
    `/rider/guides/${shortLegacyEncoded}?returnTo=%2Frider%2Fshifts%2Fshift-pa4-a01%2Fstops%2Fstop-pa4-a01`,
    `/rider/guides/notes?address=101+Le+Loi&guideId=${longLegacyEncoded}&returnTo=%2Frider%2Fguides`,
  ]) {
    assert.equal(resolveSignInDestination(guideDest), guideDest);
  }

  for (const rejected of [
    null,
    undefined,
    "",
    "https://evil.example/rider/guides",
    "//evil.example/rider/guides",
    "/\\evil.example",
    "/rider/guides/../admin/accounts",
    "/rider/guides/%2e%2e",
    "/rider/guides/pa4-guide%253Ac3ludGhldGlj",
    "/rider/guides/bad%00id",
    `/rider/guides/${"g".repeat(161)}`,
    "/rider/guides/pa5-guide-full?returnTo=https%3A%2F%2Fevil.example",
    "/rider/guides/pa5-guide-full?next=%2Forders",
    "/rider/guides/notes?foo=bar",
    "/rider/guides/pa5-guide-full#section",
    "/unknown",
  ]) {
    assert.equal(resolveSignInDestination(rejected), "/", `Expected fallback '/' for: ${String(rejected)}`);
  }
});

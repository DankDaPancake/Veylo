import assert from "node:assert/strict";
import test from "node:test";
import { loadPa5ContractFixture } from "../lib/guides/adapters/contract-fixture.ts";
import {
  createF07NormalizationAdapter,
  mapF07ErrorCodeToOutcome,
  sanitizeNoteForF07,
} from "../lib/guides/adapters/f07-normalizer.ts";
import { createFixtureGuideRepository } from "../lib/guides/adapters/fixture-repository.ts";
import { createInMemoryGuideAuditLogger } from "../lib/guides/adapters/memory-audit.ts";
import { createGuideService } from "../lib/guides/service.ts";
import { GuideError } from "../lib/guides/validation.ts";

const contract = loadPa5ContractFixture();

function actorFromContract(id) {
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

function makeChatResponse(contentObj, status = 200) {
  return new Response(
    JSON.stringify({
      choices: [{ message: { content: JSON.stringify(contentObj) } }],
    }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

function createF07Harness(adapterOptions = {}) {
  const repository = createFixtureGuideRepository({ contract, seedDefaultHub: true });
  const normalizer = createF07NormalizationAdapter({
    endpoint: "http://127.0.0.1:18080/v1/chat/completions",
    ...adapterOptions,
  });
  const auditLogger = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });
  let tick = 0;
  const service = createGuideService({
    repository,
    normalizer,
    auditLogger,
    clock: () => new Date(Date.UTC(2026, 11, 21, 9, 0, tick++)),
  });
  return { repository, normalizer, auditLogger, service };
}

test("BOOYAH-50 F07 live adapter binds success and lossless missing/ambiguous uncertainty flags", async () => {
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");

  // 1. Grounded Vietnamese note -> success draft -> Dispatcher approves -> Rider reads published guide.
  let fetchCalls = 0;
  const { service: successService } = createF07Harness({
    fetchImpl: async () => {
      fetchCalls += 1;
      return makeChatResponse({
        facts: [
          { field: "entrance", sourceExcerpt: "cổng phụ hẻm 12" },
          { field: "parking", sourceExcerpt: "gửi xe trước sảnh B" },
        ],
        uncertainty: [],
      });
    },
  });

  const noteRes = await successService.submitLocationNote(rider, {
    location: "Tower H",
    rawText: "Vào cổng phụ hẻm 12, gửi xe trước sảnh B.",
    clientRequestId: "f07-success-1",
  });

  const prep1 = await successService.prepareDraftFromNote(dispatcher, noteRes.note.id, {
    requestId: "req-f07-once",
  });
  assert.equal(fetchCalls, 1);
  assert.equal(prep1.replayed, false);
  assert.equal(prep1.preparation.adapterName, "booyah-50-note-normalization");
  assert.equal(prep1.preparation.mode, "live");
  assert.equal(prep1.preparation.outcome, "success");
  assert.equal(prep1.preparation.errorCode, null);
  assert.equal(prep1.manualFallbackRequired, false);
  assert.ok(prep1.draft);
  assert.equal(prep1.draft.origin, "AI");
  assert.equal(prep1.draft.facts.length, 2);
  assert.deepEqual(prep1.draft.uncertaintyFlags, []);

  // Idempotent preparation replay returns existing preparation and draft without calling normalizeNote again.
  const prepReplay = await successService.prepareDraftFromNote(dispatcher, noteRes.note.id, {
    requestId: "req-f07-once",
  });
  assert.equal(fetchCalls, 1);
  assert.equal(prepReplay.replayed, true);
  assert.equal(prepReplay.preparation.id, prep1.preparation.id);
  assert.equal(prepReplay.draft?.id, prep1.draft.id);

  // Live mode rejects fixture-only simulateOutcome overrides.
  await assert.rejects(
    () => successService.prepareDraftFromNote(dispatcher, noteRes.note.id, { simulateOutcome: "timeout" }),
    (err) => err instanceof GuideError && err.status === 400 && err.code === "VALIDATION_ERROR",
  );

  // Approve & publish and confirm Rider visibility.
  const approved = await successService.approveDraft(dispatcher, prep1.draft.id, {
    expectedDraftRevision: 1,
    expectedPublishedVersion: 0,
  });
  const riderView = await successService.getPublishedGuide(rider, approved.publishedGuide.id);
  assert.equal(riderView.version, 1);
  assert.match(riderView.guidance, /cổng phụ hẻm 12/);

  // 2. Ambiguous + missing uncertainty flags preserve field, kind, and nullable sourceExcerpt losslessly.
  const { service: flagService } = createF07Harness({
    fetchImpl: async () =>
      makeChatResponse({
        facts: [{ field: "entrance", sourceExcerpt: "cổng phía tây" }],
        uncertainty: [
          { field: "parking", kind: "missing", sourceExcerpt: null },
          { field: "access", kind: "ambiguous", sourceExcerpt: "Nghe nói cửa sau khóa sau 18h." },
        ],
      }),
  });

  const partialNote = await flagService.submitLocationNote(rider, {
    location: "Tower J",
    rawText: "Vào cổng phía tây. Nghe nói cửa sau khóa sau 18h.",
  });
  const prepFlags = await flagService.prepareDraftFromNote(dispatcher, partialNote.note.id, {});
  assert.equal(prepFlags.preparation.outcome, "missing-fact");
  assert.ok(prepFlags.draft);
  assert.deepEqual(prepFlags.draft.uncertaintyFlags, [
    { field: "parking", kind: "missing", sourceExcerpt: null },
    { field: "access", kind: "ambiguous", sourceExcerpt: "Nghe nói cửa sau khóa sau 18h." },
  ]);
  assert.deepEqual(prepFlags.preparation.uncertaintyFlags, prepFlags.draft.uncertaintyFlags);

  // Editing draft preserves structured flags cleanly.
  const updated = await flagService.updateDraft(dispatcher, prepFlags.draft.id, {
    expectedRevision: 1,
    uncertaintyFlags: [{ field: "parking", kind: "missing", sourceExcerpt: null }],
  });
  assert.deepEqual(updated.draft.uncertaintyFlags, [
    { field: "parking", kind: "missing", sourceExcerpt: null },
  ]);
});

test("BOOYAH-50 F07 controlled error categories preserve raw notes and enable manual fallback", async () => {
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");

  // 1. Missing OpenRouter API key -> PROVIDER_UNAVAILABLE without issuing network calls.
  const { service: unconfiguredService, repository: repo1 } = createF07Harness({
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    apiKey: "",
  });
  const n1 = await unconfiguredService.submitLocationNote(rider, {
    location: "Tower K",
    rawText: "Đi thang máy hàng tầng hầm.",
  });
  const p1 = await unconfiguredService.prepareDraftFromNote(dispatcher, n1.note.id, {});
  assert.equal(p1.preparation.outcome, "provider-unavailable");
  assert.equal(p1.preparation.errorCode, "PROVIDER_UNAVAILABLE");
  assert.equal(p1.manualFallbackRequired, true);
  assert.equal(p1.draft, null);
  assert.equal((await repo1.getRawNoteById("pa5-hub-a", n1.note.id))?.rawText, "Đi thang máy hàng tầng hầm.");

  // Manual fallback succeeds and publishes cleanly after F07 error.
  const manual = await unconfiguredService.createManualDraft(dispatcher, n1.note.id, {
    title: "Tower K Access Guide",
    guidance: "Đi thang máy hàng tầng hầm.",
  });
  const published = await unconfiguredService.approveDraft(dispatcher, manual.draft.id, {
    expectedDraftRevision: 1,
    expectedPublishedVersion: 0,
  });
  assert.equal(published.publishedGuide.version, 1);

  // 2. Ungrounded / hallucinated model response -> INVALID_RESPONSE -> invalid-json outcome.
  const { service: invalidService } = createF07Harness({
    fetchImpl: async () =>
      makeChatResponse({
        facts: [{ field: "entrance", sourceExcerpt: "cổng không có trong ghi chú" }],
        uncertainty: [],
      }),
  });
  const n2 = await invalidService.submitLocationNote(rider, {
    location: "Tower L",
    rawText: "Gửi xe ở góc đường.",
  });
  const p2 = await invalidService.prepareDraftFromNote(dispatcher, n2.note.id, {});
  assert.equal(p2.preparation.outcome, "invalid-json");
  assert.equal(p2.preparation.errorCode, "INVALID_RESPONSE");
  assert.equal(p2.manualFallbackRequired, true);

  // 3. HTTP 500 -> PROVIDER_ERROR -> provider-error outcome.
  const { service: errorService } = createF07Harness({
    fetchImpl: async () => new Response("gateway failure", { status: 500 }),
  });
  const n3 = await errorService.submitLocationNote(rider, {
    location: "Tower M",
    rawText: "Gặp bảo vệ cổng chính.",
  });
  const p3 = await errorService.prepareDraftFromNote(dispatcher, n3.note.id, {});
  assert.equal(p3.preparation.outcome, "provider-error");
  assert.equal(p3.preparation.errorCode, "PROVIDER_ERROR");
  assert.equal(p3.manualFallbackRequired, true);

  // 4. Caller AbortSignal -> CANCELLED -> cancelled outcome.
  const abortController = new AbortController();
  abortController.abort();
  const p4 = await errorService.prepareDraftFromNote(
    dispatcher,
    n3.note.id,
    {},
    { signal: abortController.signal },
  );
  assert.equal(p4.preparation.outcome, "cancelled");
  assert.equal(p4.preparation.errorCode, "CANCELLED");
  assert.equal(p4.manualFallbackRequired, true);

  // 5. Controlled TIMEOUT from normalizeNote -> timeout outcome + manual fallback.
  const { service: timeoutService } = createF07Harness({
    normalizeNoteImpl: async (input) => ({
      source: input.source,
      elapsedMs: 20_000,
      publicationChanged: false,
      status: "error",
      draft: null,
      error: { code: "TIMEOUT" },
      manualFallback: true,
    }),
  });
  const n5 = await timeoutService.submitLocationNote(rider, {
    location: "Tower N",
    rawText: "Lấy thẻ tại bàn lễ tân.",
  });
  const p5 = await timeoutService.prepareDraftFromNote(dispatcher, n5.note.id, {});
  assert.equal(p5.preparation.outcome, "timeout");
  assert.equal(p5.preparation.errorCode, "TIMEOUT");
  assert.equal(p5.manualFallbackRequired, true);
  assert.equal(p5.draft, null);

  assert.equal(mapF07ErrorCodeToOutcome("INVALID_INPUT"), "invalid-input");
  assert.equal(sanitizeNoteForF07("  Vào\u0000 cổng\tA\n  "), "Vào cổng\tA");
});

test("PR #47 recheck: overlapping in-flight preparations with same requestId coalesce to one F07 call", async () => {
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");
  let normalizeCalls = 0;

  const { service } = createF07Harness({
    fetchImpl: async () => {
      normalizeCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return makeChatResponse({
        facts: [{ field: "entrance", sourceExcerpt: "cổng phía đông" }],
        uncertainty: [{ field: "parking", kind: "missing", sourceExcerpt: null }],
      });
    },
  });

  const saved = await service.submitLocationNote(rider, {
    location: "Tower Coalesce",
    rawText: "Vào cổng phía đông.",
  });

  const [first, second] = await Promise.all([
    service.prepareDraftFromNote(dispatcher, saved.note.id, { requestId: "req-overlap-1" }),
    service.prepareDraftFromNote(dispatcher, saved.note.id, { requestId: "req-overlap-1" }),
  ]);

  assert.equal(normalizeCalls, 1);
  assert.equal(first.preparation.id, second.preparation.id);
  assert.ok(first.draft && second.draft);
  assert.equal(first.draft.id, second.draft.id);
  assert.deepEqual([first.replayed, second.replayed].sort(), [false, true]);
});

test("PR #47 recheck #3: two GuideService instances sharing a repository coalesce concurrent requestId calls", async () => {
  const dispatcher = actorFromContract("pa5-dispatcher-a");
  const rider = actorFromContract("pa5-rider-a");
  let normalizeCalls = 0;

  const repository = createFixtureGuideRepository({ contract, seedDefaultHub: true });
  const normalizer = createF07NormalizationAdapter({
    endpoint: "http://127.0.0.1:18080/v1/chat/completions",
    fetchImpl: async () => {
      normalizeCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 25));
      return makeChatResponse({
        facts: [{ field: "entrance", sourceExcerpt: "cổng phía đông" }],
        uncertainty: [{ field: "parking", kind: "missing", sourceExcerpt: null }],
      });
    },
  });
  const auditLogger = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });

  const serviceA = createGuideService({
    repository,
    normalizer,
    auditLogger,
    clock: () => new Date(Date.UTC(2026, 11, 21, 10, 0, 0)),
  });
  const serviceB = createGuideService({
    repository,
    normalizer,
    auditLogger,
    clock: () => new Date(Date.UTC(2026, 11, 21, 10, 0, 1)),
  });

  const saved = await serviceA.submitLocationNote(rider, {
    location: "Shared Repo Tower",
    rawText: "Vào cổng phía đông.",
  });

  const [first, second] = await Promise.all([
    serviceA.prepareDraftFromNote(dispatcher, saved.note.id, { requestId: "req-two-instances" }),
    serviceB.prepareDraftFromNote(dispatcher, saved.note.id, { requestId: "req-two-instances" }),
  ]);

  assert.equal(normalizeCalls, 1);
  assert.equal(first.preparation.id, second.preparation.id);
  assert.ok(first.draft && second.draft);
  assert.equal(first.draft.id, second.draft.id);
  assert.deepEqual([first.replayed, second.replayed].sort(), [false, true]);
});

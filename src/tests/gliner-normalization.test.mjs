import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { normalizeNoteWithGliner } from '../lib/ai/gliner/normalize.ts';

const endpoint = 'http://127.0.0.1:18060/normalize';
const input = (rawText = 'Vào cổng phụ; gửi xe bên trái.', sanitizedText = rawText) => ({
  source: { noteId: 'note-secret', hubId: 'hub-secret', addressKey: 'address-secret', rawText },
  sanitizedText,
});
const draft = (facts = [], uncertainty = []) => ({ facts, uncertainty });
const envelope = (candidate, diagnostics = { serviceElapsedMs: 4.5 }) => Response.json({ draft: candidate, diagnostics });

test('sends only the immutable sanitized source and maps the service draft through the shared validator', async () => {
  const original = input('Raw source is retained locally.', 'sanitized route text');
  const before = structuredClone(original);
  let result;
  let calls = 0;
  const pending = normalizeNoteWithGliner(original, { endpoint, fetchImpl: async (url, options) => {
    calls += 1;
    assert.equal(url, endpoint);
    assert.equal(options.method, 'POST');
    assert.equal(options.redirect, 'error');
    assert.equal(options.credentials, 'omit');
    assert.deepEqual(JSON.parse(options.body), { noteText: 'sanitized route text' });
    assert.equal(options.headers.authorization, undefined);
    await Promise.resolve();
    return envelope(draft([{ field: 'entrance', sourceExcerpt: 'sanitized route text' }], []));
  } });
  original.source.noteId = 'mutated-note';
  original.source.rawText = 'changed source';
  original.sanitizedText = 'changed sanitized value';
  result = await pending;
  assert.equal(calls, 1);
  assert.equal(result.status, 'draft');
  assert.deepEqual(result.source, before.source);
  assert.equal(result.draft.visibility, 'dispatcher-review');
  assert.deepEqual(result.draft.facts, [{ field: 'entrance', sourceExcerpt: 'sanitized route text' }]);
  assert.deepEqual(result.draft.uncertainty, [{ field: 'parking', kind: 'missing', sourceExcerpt: null }]);
  assert.equal(result.publicationChanged, false);
  assert.equal(result.manualFallback, false);
});

test('rejects remote, credentialed, query, fragment, and wrong-path endpoints before transport', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return envelope(draft()); };
  for (const badEndpoint of [
    'https://127.0.0.1:18060/normalize',
    'http://example.test/normalize',
    'http://user:pass@127.0.0.1:18060/normalize',
    `${endpoint}?token=secret`,
    `${endpoint}#part`,
    'http://127.0.0.1:18060/v1/normalize',
  ]) {
    const result = await normalizeNoteWithGliner(input(), { endpoint: badEndpoint, fetchImpl });
    assert.equal(result.status, 'error');
    assert.equal(result.error.code, 'INVALID_INPUT');
    assert.equal(result.manualFallback, true);
  }
  assert.equal(calls, 0);
});

test('invalid note input and pre-cancellation preserve the source without a request', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls += 1; return envelope(draft()); };
  const invalid = await normalizeNoteWithGliner(input('   '), { endpoint, fetchImpl });
  assert.equal(invalid.error.code, 'INVALID_INPUT');
  assert.equal(invalid.source.rawText, '   ');

  const controller = new AbortController();
  controller.abort();
  const cancelled = await normalizeNoteWithGliner(input(), { endpoint, signal: controller.signal, fetchImpl });
  assert.equal(cancelled.error.code, 'CANCELLED');
  assert.equal(cancelled.draft, null);
  assert.equal(cancelled.manualFallback, true);
  assert.equal(calls, 0);
});

test('rejects malformed, unknown, ungrounded, and service-rejected drafts as controlled invalid responses', async () => {
  const responses = [
    new Response('{bad json'),
    envelope({ facts: [], uncertainty: [], extra: true }),
    envelope(draft([{ field: 'entrance', sourceExcerpt: 'not in source' }], [])),
    envelope(null, { rejectReason: 'ambiguous_mapping' }),
    Response.json({ draft: null, diagnostics: {} }),
    Response.json({ draft: { facts: [], uncertainty: [] }, diagnostics: null }),
  ];
  for (const response of responses) {
    const result = await normalizeNoteWithGliner(input(), { endpoint, fetchImpl: async () => response });
    assert.equal(result.status, 'error');
    assert.equal(result.error.code, 'INVALID_RESPONSE');
    assert.equal(result.draft, null);
    assert.equal(result.manualFallback, true);
    assert.equal(result.source.rawText, 'Vào cổng phụ; gửi xe bên trái.');
  }
});

test('non-2xx service failures are not consumed and never expose their body', async () => {
  let cancelled = false;
  const result = await normalizeNoteWithGliner(input(), {
    endpoint,
    fetchImpl: async () => new Response(new ReadableStream({ cancel() { cancelled = true; } }), { status: 503 }),
  });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'PROVIDER_ERROR');
  assert.equal(cancelled, true);
  assert.equal(JSON.stringify(result).includes('provider'), false);
});

test('response bodies over 64 KiB are cancelled and rejected', async () => {
  let cancelled = false;
  const result = await normalizeNoteWithGliner(input(), {
    endpoint,
    fetchImpl: async () => new Response(new ReadableStream({
      start(controller) { controller.enqueue(new Uint8Array(65_537)); },
      cancel() { cancelled = true; },
    })),
  });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'INVALID_RESPONSE');
  assert.equal(cancelled, true);
});

test('caller cancellation discards a late body even when the injected transport ignores abort', async () => {
  const controller = new AbortController();
  let aborted = false;
  let lateBodyReads = 0;
  const pending = normalizeNoteWithGliner(input(), {
    endpoint,
    signal: controller.signal,
    fetchImpl: async (_url, options) => {
      options.signal.addEventListener('abort', () => { aborted = true; });
      await new Promise((resolve) => setTimeout(resolve, 20));
      return new Response(new ReadableStream({
        pull(stream) {
          lateBodyReads += 1;
          stream.enqueue(new TextEncoder().encode(JSON.stringify({
            draft: draft([{ field: 'entrance', sourceExcerpt: 'Vào cổng phụ' }], []),
            diagnostics: {},
          })));
          stream.close();
        },
      }, { highWaterMark: 0 }));
    },
  });
  controller.abort();
  const result = await pending;
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'CANCELLED');
  assert.equal(result.draft, null);
  assert.equal(aborted, true);
  assert.equal(lateBodyReads, 0);
});

test('a late response is TIMEOUT even before the real timer callback runs', async (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const result = await normalizeNoteWithGliner(input(), { endpoint, fetchImpl: async () => {
    now = 20_001;
    return envelope(draft([{ field: 'entrance', sourceExcerpt: 'Vào cổng phụ' }], []));
  } });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'TIMEOUT');
  assert.equal(result.manualFallback, true);
});

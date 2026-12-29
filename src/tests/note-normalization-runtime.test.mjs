import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { normalizeNote } from '../lib/ai/note-normalization/index.ts';
import { NOTE_NORMALIZATION_RUNTIME_CONFIG } from '../lib/ai/note-normalization/runtime-config.ts';
import { WIRE_PROTOCOL } from '../lib/ai/note-normalization/wire-schema.ts';
import { RESPONSE_SCHEMA } from '../lib/ai/note-normalization/wire-schema.ts';

const input = {
  source: { noteId: 'runtime-test', hubId: 'synthetic-hub', addressKey: 'synthetic-place', rawText: ' Cổng Đông. ' },
  sanitizedText: 'Cổng Đông.',
};
const endpoint = 'http://127.0.0.1:18050/v1/chat/completions';
const payloadFor = (content) => ({ choices: [{ message: { content: JSON.stringify(content) } }] });
const payload = payloadFor({ facts: [{ field: 'entrance', sourceExcerpt: 'Cổng Đông.' }], uncertainty: [] });

test('the adapter sends the configured Gemma 4 31B OpenRouter alias and fixed request settings at the JSON root', async () => {
  let requestBody;
  let requestHeaders;
  const result = await normalizeNote(input, { endpoint, fetchImpl: async (_url, request) => {
    requestBody = JSON.parse(request.body);
    requestHeaders = request.headers;
    return Response.json(payload);
  } });
  assert.equal(result.status, 'draft');
  assert.equal(WIRE_PROTOCOL, 'public-draft-v1');
  assert.equal(requestBody.model, NOTE_NORMALIZATION_RUNTIME_CONFIG.modelAlias);
  assert.equal(requestBody.model, 'google/gemma-4-31b-it:free');
  assert.equal(requestBody.temperature, 0);
  assert.equal(requestBody.max_tokens, 512);
  assert.deepEqual(requestBody.reasoning, { enabled: false });
  assert.equal(Object.hasOwn(requestBody, 'provider'), false);
  assert.equal(Object.hasOwn(requestHeaders, 'authorization'), false);
  assert.equal(requestBody.messages[0].content.includes('google/gemma-4-31b-it:free'), false);
  assert.equal(requestBody.messages[1].content.includes('runtime-test'), false);
  assert.deepEqual(JSON.parse(requestBody.messages[1].content), { noteText: input.sanitizedText });
  const schema = requestBody.response_format.json_schema.schema;
  assert.deepEqual(schema, RESPONSE_SCHEMA);
  assert.deepEqual(schema.required, ['facts', 'uncertainty']);
  assert.equal(schema.additionalProperties, false);
  assert.deepEqual(schema.properties.facts.items.required, ['field', 'sourceExcerpt']);
  const branches = schema.properties.uncertainty.items.anyOf;
  for (const branch of branches) assert.deepEqual(branch.required, ['field', 'kind', 'sourceExcerpt']);
  assert.deepEqual(branches.map(branch => [branch.properties.kind.enum[0], branch.properties.sourceExcerpt.type]), [['missing', 'null'], ['ambiguous', 'string']]);
  assert.deepEqual(requestBody.response_format, {
    type: 'json_schema',
    json_schema: {
      name: 'note_normalization',
      strict: true,
      schema: requestBody.response_format.json_schema.schema,
    },
  });
});

test('OpenRouter endpoint requires an API key, attaches Bearer auth, and rejects arbitrary remote hosts', async () => {
  const openRouterEndpoint = NOTE_NORMALIZATION_RUNTIME_CONFIG.endpoint;
  assert.equal(openRouterEndpoint, 'https://openrouter.ai/api/v1/chat/completions');
  let capturedHeaders;
  let capturedBody;
  let calls = 0;
  const okResult = await normalizeNote(input, {
    endpoint: openRouterEndpoint,
    apiKey: 'test-openrouter-key',
    fetchImpl: async (_url, request) => {
      calls += 1;
      capturedHeaders = request.headers;
      capturedBody = JSON.parse(request.body);
      return Response.json(payload);
    },
  });
  assert.equal(okResult.status, 'draft');
  assert.equal(calls, 1);
  assert.equal(capturedHeaders.authorization, 'Bearer test-openrouter-key');
  assert.equal(Object.hasOwn(capturedBody, 'provider'), false);

  const missingKey = await normalizeNote(input, {
    endpoint: openRouterEndpoint,
    apiKey: '   ',
    fetchImpl: async () => {
      calls += 1;
      return Response.json(payload);
    },
  });
  assert.equal(missingKey.status, 'error');
  assert.equal(missingKey.error.code, 'PROVIDER_UNAVAILABLE');
  assert.equal(calls, 1);

  const foreignHttps = await normalizeNote(input, {
    endpoint: 'https://example.com/api/v1/chat/completions',
    apiKey: 'test-openrouter-key',
    fetchImpl: async () => {
      calls += 1;
      return Response.json(payload);
    },
  });
  assert.equal(foreignHttps.status, 'error');
  assert.equal(foreignHttps.error.code, 'INVALID_INPUT');
  assert.equal(calls, 1);
});

test('missing environment key enables manual fallback without sending a request', async () => {
  const previous = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  let calls = 0;
  try {
    const result = await normalizeNote(input, {
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      fetchImpl: async () => { calls++; return Response.json(payload); },
    });
    assert.equal(result.error.code, 'PROVIDER_UNAVAILABLE');
    assert.equal(result.manualFallback, true);
    assert.equal(calls, 0);
  } finally {
    if (previous !== undefined) process.env.OPENROUTER_API_KEY = previous;
  }
});

test('invalid saved-note references and sanitized text never reach inference', async () => {
  let calls = 0;
  const options = { endpoint, fetchImpl: async () => { calls++; return Response.json(payload); } };
  for (const key of ['noteId', 'hubId', 'addressKey']) {
    for (const value of ['', '  ']) {
      const result = await normalizeNote({ ...input, source: { ...input.source, [key]: value } }, options);
      assert.equal(result.error.code, 'INVALID_INPUT');
    }
  }
  for (const sanitizedText of ['  ', 'x'.repeat(501)]) {
    const result = await normalizeNote({ ...input, sanitizedText }, options);
    assert.equal(result.error.code, 'INVALID_INPUT');
  }
  assert.equal(calls, 0);
});

test('OpenRouter falls back once on quota and transient gateway errors', async (t) => {
  for (const status of [429, 502, 503, 504]) {
    await t.test(String(status), async () => {
      const openRouterEndpoint = NOTE_NORMALIZATION_RUNTIME_CONFIG.endpoint;
      const models = [];
      const providers = [];
      const fallbackResult = await normalizeNote(input, {
        endpoint: openRouterEndpoint,
        apiKey: 'test-openrouter-key',
        fetchImpl: async (_url, request) => {
          const body = JSON.parse(request.body);
          models.push(body.model);
          providers.push(body.provider ?? null);
          if (models.length === 1) return new Response('retryable', { status });
          return Response.json(payload);
        },
      });
      assert.equal(fallbackResult.status, 'draft');
      assert.deepEqual(models, ['google/gemma-4-31b-it:free', 'google/gemma-4-31b-it:floor']);
      assert.deepEqual(providers, [null, { require_parameters: true }]);
    });
  }
});

test('a failed paid fallback ends the request even on another gateway error', async () => {
  const models = [];
  const result = await normalizeNote(input, {
    endpoint: NOTE_NORMALIZATION_RUNTIME_CONFIG.endpoint,
    apiKey: 'test-openrouter-key',
    fetchImpl: async (_url, request) => {
      models.push(JSON.parse(request.body).model);
      return new Response(null, { status: 503 });
    },
  });
  assert.deepEqual(models, ['google/gemma-4-31b-it:free', 'google/gemma-4-31b-it:floor']);
  assert.equal(result.error.code, 'PROVIDER_ERROR');
  assert.equal(result.manualFallback, true);
});

test('HTTP 500 and loopback 429 do not trigger paid fallback', async () => {
  const openRouterEndpoint = NOTE_NORMALIZATION_RUNTIME_CONFIG.endpoint;
  let serverErrorCalls = 0;
  const serverError = await normalizeNote(input, {
    endpoint: openRouterEndpoint,
    apiKey: 'test-openrouter-key',
    fetchImpl: async () => {
      serverErrorCalls += 1;
      return new Response('upstream error', { status: 500 });
    },
  });
  assert.equal(serverError.status, 'error');
  assert.equal(serverError.error.code, 'PROVIDER_ERROR');
  assert.equal(serverErrorCalls, 1);

  let loopback429Calls = 0;
  const loopback429 = await normalizeNote(input, {
    endpoint,
    fetchImpl: async () => {
      loopback429Calls += 1;
      return new Response('rate limited', { status: 429 });
    },
  });
  assert.equal(loopback429.status, 'error');
  assert.equal(loopback429.error.code, 'PROVIDER_ERROR');
  assert.equal(loopback429Calls, 1);

  const invalidFallbackModels = [];
  const invalidFallbackProviders = [];
  const invalidFallback = await normalizeNote(input, {
    endpoint: openRouterEndpoint,
    apiKey: 'test-openrouter-key',
    fetchImpl: async (_url, request) => {
      const body = JSON.parse(request.body);
      invalidFallbackModels.push(body.model);
      invalidFallbackProviders.push(body.provider ?? null);
      if (invalidFallbackModels.length === 1) {
        return Response.json({ choices: [{ message: { content: 'not valid json' } }] });
      }
      return Response.json(payload);
    },
  });
  assert.equal(invalidFallback.status, 'draft');
  assert.deepEqual(invalidFallbackModels, ['google/gemma-4-31b-it:free', 'google/gemma-4-31b-it:floor']);
  assert.deepEqual(invalidFallbackProviders, [null, { require_parameters: true }]);
});

test('response grounding uses the same sanitized snapshot sent to inference', async () => {
  const mutable = structuredClone(input);
  const original = structuredClone(mutable.source);
  const mutatedText = 'Bãi xe ở sân sau. Cổng phụ mở.';
  const mutatedPayload = payloadFor({ facts: [
    { field: 'parking', sourceExcerpt: 'Bãi xe ở sân sau.' },
    { field: 'entrance', sourceExcerpt: 'Cổng phụ mở.' },
  ], uncertainty: [] });
  const control = await normalizeNote({ ...structuredClone(input), sanitizedText: mutatedText }, { endpoint, fetchImpl: async () => Response.json(mutatedPayload) });
  assert.equal(control.status, 'draft');
  const result = await normalizeNote(mutable, { endpoint, fetchImpl: async (_url, request) => {
    const sent = JSON.parse(JSON.parse(request.body).messages[1].content);
    assert.equal(sent.noteText, 'Cổng Đông.');
    mutable.sanitizedText = mutatedText;
    mutable.source.rawText = 'changed by caller';
    return Response.json(mutatedPayload);
  } });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'INVALID_RESPONSE');
  assert.equal(result.draft, null);
  assert.deepEqual(result.source, original);
});

test('request uses the fixed public-draft schema and rejects incomplete or historical candidate wire formats', async () => {
  const source = 'Cổng xanh; bãi bên trái.';
  const multi = { ...input, sanitizedText: source };
  const good = { facts: [
    { field: 'entrance', sourceExcerpt: 'Cổng xanh;' },
    { field: 'parking', sourceExcerpt: ' bãi bên trái.' },
  ], uncertainty: [] };
  for (const [content, expected] of [[good, 'draft'], [{ facts: good.facts }, 'error'], [{ items: [] }, 'error']]) {
    const result = await normalizeNote(multi, { endpoint, fetchImpl: async (_url, request) => {
      const body = JSON.parse(request.body);
      assert.deepEqual(body.response_format.json_schema.schema, RESPONSE_SCHEMA);
      assert.deepEqual(JSON.parse(body.messages[1].content), { noteText: source });
      return Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });
    } });
    assert.equal(result.status, expected);
    if (result.status === 'draft') assert.deepEqual(result.draft.facts.map((f) => f.sourceExcerpt), ['Cổng xanh;', ' bãi bên trái.']);
    else assert.equal(result.error.code, 'INVALID_RESPONSE');
  }
});

test('a late validation error is TIMEOUT even before the timer callback runs', async (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const result = await normalizeNote(input, { endpoint, fetchImpl: async () => {
    now = 20_001;
    return Response.json({ choices: [] });
  } });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'TIMEOUT');
});

test('HTTP errors cancel their unread response body', async () => {
  let cancelled = false;
  const result = await normalizeNote(input, { endpoint, fetchImpl: async () => new Response(new ReadableStream({
    cancel() { cancelled = true; },
  }), { status: 503 }) });
  assert.equal(result.error.code, 'PROVIDER_ERROR');
  assert.equal(cancelled, true);
});

test('invalid runtime options fail before any transport and preserve the note', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return Response.json(payload); };
  for (const options of [
    undefined, null, {}, { endpoint: {} }, { endpoint, signal: {} },
    { endpoint, fetchImpl: 3 }, { endpoint: `${endpoint}?key=synthetic` },
    { endpoint: `${endpoint}#fragment` },
  ]) {
    const result = await normalizeNote(input, options === undefined ? options : { fetchImpl, ...options });
    assert.equal(result.status, 'error');
    assert.equal(result.error.code, 'INVALID_INPUT');
    assert.deepEqual(result.source, input.source);
    assert.equal(result.manualFallback, true);
  }
  assert.equal(calls, 0);
});

test('a loopback redirect never forwards a note to a second endpoint', async () => {
  let forwarded = 0;
  const target = createServer((request, response) => {
    forwarded++;
    request.resume();
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(payload));
  });
  await listen(target);
  const redirect = createServer((request, response) => {
    request.resume();
    response.writeHead(307, { location: `http://127.0.0.1:${target.address().port}/v1/chat/completions` });
    response.end();
  });
  await listen(redirect);
  try {
    const result = await normalizeNote(input, { endpoint: `http://127.0.0.1:${redirect.address().port}/v1/chat/completions` });
    assert.equal(result.status, 'error');
    assert.equal(result.draft, null);
    assert.equal(result.manualFallback, true);
    assert.deepEqual(result.source, input.source);
    assert.equal(forwarded, 0);
  } finally {
    await Promise.all([close(redirect), close(target)]);
  }
});

test('broken response streams report a provider failure without leaking the body', async () => {
  const result = await normalizeNote(input, {
    endpoint,
    fetchImpl: async () => new Response(new ReadableStream({
      start(controller) { controller.error(new Error('private provider diagnostic')); },
    })),
  });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'PROVIDER_ERROR');
  assert.equal(JSON.stringify(result).includes('private provider diagnostic'), false);
});

test('oversized provider envelopes are cancelled and rejected', async () => {
  let cancelled = false;
  const result = await normalizeNote(input, {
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

test('caller cancellation during a response cannot deliver a successful late draft', async () => {
  const caller = new AbortController();
  const result = await normalizeNote(input, {
    endpoint,
    signal: caller.signal,
    fetchImpl: async () => {
      const response = Response.json(payload);
      queueMicrotask(() => caller.abort());
      return response;
    },
  });
  assert.equal(result.status, 'error');
  assert.equal(result.error.code, 'CANCELLED');
  assert.equal(result.draft, null);
});

test('standalone CLI distinguishes argument/file failures from complete controlled results', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'veylo-note-cli-'));
  const script = fileURLToPath(new URL('../scripts/normalize-note.mjs', import.meta.url));
  const file = join(directory, 'synthetic.json');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  try {
    await writeFile(file, JSON.stringify(input));
    for (const args of [
      ['--input', '--endpoint', endpoint],
      ['--input', file, '--input', file, '--endpoint', endpoint],
      ['--input', file, '--endpoint', endpoint, file],
      ['--input', join(directory, 'missing.json'), '--endpoint', endpoint],
    ]) {
      const result = run(...args);
      assert.equal(result.status, 2);
      assert.equal(result.stdout, '');
      assert.notEqual(result.stderr, '');
    }
    await writeFile(file, '{invalid json');
    assert.equal(run('--input', file, '--endpoint', endpoint).status, 2);
    await writeFile(file, JSON.stringify(input));
    const controlled = run('--input', file, '--endpoint', 'https://example.test/v1/chat/completions');
    assert.equal(controlled.status, 1);
    const outcome = JSON.parse(controlled.stdout);
    assert.equal(outcome.error.code, 'INVALID_INPUT');
    assert.deepEqual(outcome.source, input.source);
    assert.equal(outcome.draft, null);
    assert.equal(outcome.publicationChanged, false);
    assert.equal(outcome.manualFallback, true);
    assert.equal(typeof outcome.elapsedMs, 'number');
    assert.equal(run('--help').status, 0);
  } finally {
    await rm(directory, { recursive: true });
  }
});

async function listen(server) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
}

async function close(server) {
  server.closeAllConnections();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

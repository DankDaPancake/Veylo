import { makeNoteNormalizationUserPayload, NOTE_NORMALIZATION_SYSTEM_PROMPT } from './prompt.ts';
import { NOTE_NORMALIZATION_RUNTIME_CONFIG } from './runtime-config.ts';
import { hasValidInput, isAllowedChatEndpoint, isOpenRouterChatEndpoint, parseModelDraft } from './validation.ts';
import { RESPONSE_SCHEMA } from './wire-schema.ts';
import type {
  NormalizationErrorCode,
  NormalizationInput,
  NormalizationOptions,
  NormalizationResult,
  NoteSource,
} from './types.ts';

const DEADLINE_MS = 20_000;
const MAX_RESPONSE_BYTES = 64 * 1024;
export async function normalizeNote(
  input: NormalizationInput,
  options: NormalizationOptions,
): Promise<NormalizationResult> {
  const started = performance.now();
  const source = safeSource(input);
  const failure = (code: NormalizationErrorCode): NormalizationResult => ({
    source,
    elapsedMs: elapsed(started),
    publicationChanged: false,
    status: 'error',
    draft: null,
    error: { code },
    manualFallback: true,
  });

  if (!hasValidInput(input) || !validOptions(options)) {
    return failure('INVALID_INPUT');
  }
  if (options.signal?.aborted) return failure('CANCELLED');
  // Use one immutable value for both the request and response grounding checks.
  // Preserve literal excerpts where possible, but never send oversized padding.
  const text = input.sanitizedText;
  const snapshot: NormalizationInput = { source, sanitizedText: text.length > 500 ? text.trim() : text };

  const controller = new AbortController();
  let stopCode: 'CANCELLED' | 'TIMEOUT' | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let removeCallerListener = (): void => {};
  const callerSignal = options.signal;

  const cancellation = new Promise<never>((_, reject) => {
    const cancel = (): void => {
      stopCode ??= 'CANCELLED';
      controller.abort();
      reject(new ControlledFailure(stopCode));
    };
    if (callerSignal) {
      callerSignal.addEventListener('abort', cancel, { once: true });
      removeCallerListener = () => callerSignal.removeEventListener('abort', cancel);
    }
  });
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      stopCode ??= 'TIMEOUT';
      controller.abort();
      reject(new ControlledFailure(stopCode));
    }, Math.max(0, DEADLINE_MS - elapsed(started)));
  });

  try {
    const operation = requestAndValidate(snapshot, options, controller.signal);
    const draft = await Promise.race([operation, cancellation, deadline]);
    if (stopCode) return failure(stopCode);
    if (callerSignal?.aborted) return failure('CANCELLED');
    if (elapsed(started) >= DEADLINE_MS) return failure('TIMEOUT');
    return {
      source,
      elapsedMs: elapsed(started),
      publicationChanged: false,
      status: 'draft',
      draft,
      manualFallback: false,
    };
  } catch (error) {
    if (stopCode) return failure(stopCode);
    if (elapsed(started) >= DEADLINE_MS) return failure('TIMEOUT');
    if (callerSignal?.aborted) return failure('CANCELLED');
    if (error instanceof ControlledFailure) return failure(error.code);
    if (error instanceof TypeError) return failure('PROVIDER_UNAVAILABLE');
    return failure('PROVIDER_ERROR');
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    removeCallerListener();
  }
}

async function sendChatRequest(
  fetchRequest: typeof fetch,
  endpoint: string,
  headers: Record<string, string>,
  model: string,
  requireParameters: boolean,
  input: NormalizationInput,
  signal: AbortSignal,
): Promise<Response> {
  const payload: Record<string, unknown> = {
    model,
    temperature: NOTE_NORMALIZATION_RUNTIME_CONFIG.temperature,
    max_tokens: NOTE_NORMALIZATION_RUNTIME_CONFIG.maxTokens,
    reasoning: NOTE_NORMALIZATION_RUNTIME_CONFIG.reasoning,
    messages: [
      { role: 'system', content: NOTE_NORMALIZATION_SYSTEM_PROMPT },
      { role: 'user', content: makeNoteNormalizationUserPayload(input.sanitizedText) },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: { name: 'note_normalization', strict: true, schema: RESPONSE_SCHEMA },
    },
  };
  if (requireParameters) {
    payload.provider = NOTE_NORMALIZATION_RUNTIME_CONFIG.providerRouting;
  }
  try {
    return await fetchRequest(endpoint, {
      method: 'POST',
      headers,
      redirect: 'error',
      signal,
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ControlledFailure('PROVIDER_UNAVAILABLE');
  }
}

async function requestAndValidate(
  input: NormalizationInput,
  options: NormalizationOptions,
  signal: AbortSignal,
) {
  const fetchRequest = options.fetchImpl ?? fetch;
  const isOpenRouter = isOpenRouterChatEndpoint(options.endpoint);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (isOpenRouter) {
    const apiKey = resolveOpenRouterApiKey(options);
    if (!apiKey) throw new ControlledFailure('PROVIDER_UNAVAILABLE');
    headers.authorization = `Bearer ${apiKey}`;
  }
  const canFallback = Boolean(
    isOpenRouter && NOTE_NORMALIZATION_RUNTIME_CONFIG.fallbackModelAlias,
  );
  const fallbackRequest = async () => {
    const fallbackResponse = await sendChatRequest(
      fetchRequest,
      options.endpoint,
      headers,
      NOTE_NORMALIZATION_RUNTIME_CONFIG.fallbackModelAlias,
      true,
      input,
      signal,
    );
    return validateChatResponse(fallbackResponse, input.sanitizedText);
  };

  const response = await sendChatRequest(
    fetchRequest,
    options.endpoint,
    headers,
    NOTE_NORMALIZATION_RUNTIME_CONFIG.modelAlias,
    false,
    input,
    signal,
  );
  if ([429, 502, 503, 504].includes(response.status) && canFallback && !signal.aborted) {
    void response.body?.cancel().catch(() => {});
    return fallbackRequest();
  }
  try {
    return await validateChatResponse(response, input.sanitizedText);
  } catch (error) {
    if (
      canFallback &&
      !signal.aborted &&
      error instanceof ControlledFailure &&
      error.code === 'INVALID_RESPONSE'
    ) {
      return fallbackRequest();
    }
    throw error;
  }
}

async function validateChatResponse(response: Response, sanitizedText: string) {
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    throw new ControlledFailure('PROVIDER_ERROR');
  }

  let body: string;
  try {
    body = await readResponseBody(response);
  } catch (error) {
    if (error instanceof ControlledFailure) throw error;
    throw new ControlledFailure('PROVIDER_ERROR');
  }
  let envelope: unknown;
  try {
    envelope = JSON.parse(body);
  } catch {
    throw new ControlledFailure('INVALID_RESPONSE');
  }
  if (!isRecord(envelope) || !Array.isArray(envelope.choices) ||
    !isRecord(envelope.choices[0]) || !isRecord(envelope.choices[0].message) ||
    typeof envelope.choices[0].message.content !== 'string') {
    throw new ControlledFailure('INVALID_RESPONSE');
  }
  const draft = parseModelDraft(envelope.choices[0].message.content, sanitizedText);
  if (!draft) throw new ControlledFailure('INVALID_RESPONSE');
  return draft;
}

function resolveOpenRouterApiKey(options: Pick<NormalizationOptions, 'apiKey'>): string | null {
  const raw = options.apiKey !== undefined ? options.apiKey : process.env.OPENROUTER_API_KEY;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validOptions(options: unknown): options is NormalizationOptions {
  if (!isRecord(options) || typeof options.endpoint !== 'string' ||
    !isAllowedChatEndpoint(options.endpoint)) return false;
  const url = new URL(options.endpoint);
  if (url.search || url.hash) return false;
  if (options.apiKey !== undefined && typeof options.apiKey !== 'string') return false;
  if (options.fetchImpl !== undefined && typeof options.fetchImpl !== 'function') return false;
  if (options.signal !== undefined) {
    if (!(options.signal instanceof AbortSignal)) return false;
  }
  return true;
}

async function readResponseBody(response: Response): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES) {
        void reader.cancel().catch(() => {});
        throw new ControlledFailure('INVALID_RESPONSE');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function safeSource(input: unknown): NoteSource {
  if (isRecord(input) && isRecord(input.source)) {
    const source = input.source;
    return {
      noteId: typeof source.noteId === 'string' ? source.noteId : '',
      hubId: typeof source.hubId === 'string' ? source.hubId : '',
      addressKey: typeof source.addressKey === 'string' ? source.addressKey : '',
      rawText: typeof source.rawText === 'string' ? source.rawText : '',
    };
  }
  return { noteId: '', hubId: '', addressKey: '', rawText: '' };
}

function elapsed(started: number): number {
  return Math.max(0, performance.now() - started);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

class ControlledFailure extends Error {
  readonly code: NormalizationErrorCode;

  constructor(code: NormalizationErrorCode) {
    super(code);
    this.code = code;
  }
}

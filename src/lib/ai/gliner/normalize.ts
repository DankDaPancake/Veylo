import { hasValidInput, parseModelDraft } from '../note-normalization/validation.ts';
import type {
  NormalizationErrorCode,
  NormalizationInput,
  NormalizationResult,
  NoteSource,
} from '../note-normalization/types.ts';

const DEADLINE_MS = 20_000;
const MAX_RESPONSE_BYTES = 64 * 1024;

export interface GlinerNormalizationOptions {
  readonly endpoint: string;
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}

/** Prepare a private draft through the local frozen GLiNER service. */
export async function normalizeNoteWithGliner(
  input: NormalizationInput,
  options: GlinerNormalizationOptions,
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

  if (!hasValidInput(input) || !validOptions(options)) return failure('INVALID_INPUT');
  if (options.signal?.aborted) return failure('CANCELLED');

  // Snapshot both pieces before transport: IDs and rawText stay local, and only
  // this immutable sanitized string is placed in the service request.
  const snapshot: NormalizationInput = { source, sanitizedText: input.sanitizedText };
  const controller = new AbortController();
  let stopCode: 'CANCELLED' | 'TIMEOUT' | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let removeCallerListener = (): void => {};
  const callerSignal = options.signal;

  const cancellation = new Promise<never>((_, reject) => {
    if (!callerSignal) return;
    const cancel = (): void => {
      stopCode ??= 'CANCELLED';
      controller.abort();
      reject(new ControlledFailure(stopCode));
    };
    callerSignal.addEventListener('abort', cancel, { once: true });
    removeCallerListener = () => callerSignal.removeEventListener('abort', cancel);
    if (callerSignal.aborted) cancel();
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

async function requestAndValidate(
  input: NormalizationInput,
  options: GlinerNormalizationOptions,
  signal: AbortSignal,
) {
  const fetchRequest = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchRequest(options.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      signal,
      body: JSON.stringify({ noteText: input.sanitizedText }),
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ControlledFailure('PROVIDER_UNAVAILABLE');
  }
  if (signal.aborted) {
    void response.body?.cancel().catch(() => {});
    throw new ControlledFailure('CANCELLED');
  }
  if (!response.ok) {
    void response.body?.cancel().catch(() => {});
    throw new ControlledFailure('PROVIDER_ERROR');
  }

  let body: string;
  try {
    body = await readResponseBody(response, signal);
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
  if (!isRecord(envelope) || !hasExactKeys(envelope, ['draft', 'diagnostics']) ||
    !isRecord(envelope.diagnostics)) throw new ControlledFailure('INVALID_RESPONSE');
  if (envelope.draft === null) {
    if (typeof envelope.diagnostics.rejectReason !== 'string' ||
      envelope.diagnostics.rejectReason.trim().length === 0) {
      throw new ControlledFailure('INVALID_RESPONSE');
    }
    throw new ControlledFailure('INVALID_RESPONSE');
  }
  if (!isRecord(envelope.draft) || !hasExactKeys(envelope.draft, ['facts', 'uncertainty'])) {
    throw new ControlledFailure('INVALID_RESPONSE');
  }
  const draft = parseModelDraft(JSON.stringify(envelope.draft), input.sanitizedText);
  if (!draft) throw new ControlledFailure('INVALID_RESPONSE');
  return draft;
}

function validOptions(options: unknown): options is GlinerNormalizationOptions {
  if (!isRecord(options) || typeof options.endpoint !== 'string' ||
    !isGlinerLoopbackEndpoint(options.endpoint)) return false;
  if (options.fetchImpl !== undefined && typeof options.fetchImpl !== 'function') return false;
  return options.signal === undefined || options.signal instanceof AbortSignal;
}

function isGlinerLoopbackEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/gu, '');
    return url.protocol === 'http:' &&
      (host === '127.0.0.1' || host === 'localhost' || host === '::1') &&
      !url.username && !url.password && !url.search && !url.hash && url.pathname === '/normalize';
  } catch {
    return false;
  }
}

async function readResponseBody(response: Response, signal: AbortSignal): Promise<string> {
  if (!response.body) throw new ControlledFailure('INVALID_RESPONSE');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      if (signal.aborted) {
        void reader.cancel().catch(() => {});
        throw new ControlledFailure('CANCELLED');
      }
      const { done, value } = await reader.read();
      if (signal.aborted) {
        void reader.cancel().catch(() => {});
        throw new ControlledFailure('CANCELLED');
      }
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
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new ControlledFailure('INVALID_RESPONSE');
  }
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

function hasExactKeys(value: Record<string, unknown>, expected: string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === expected.length && expected.every((key) => Object.hasOwn(value, key));
}

class ControlledFailure extends Error {
  readonly code: NormalizationErrorCode;

  constructor(code: NormalizationErrorCode) {
    super(code);
    this.code = code;
  }
}

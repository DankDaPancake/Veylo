import { createHash } from 'node:crypto';
import { access, chmod, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadAndVerifyFixture,
  scoreCase,
  scoreLatencyAttempts,
  scoreSuite,
} from './evaluate-note-normalization.mjs';

const MODEL_ID = 'fastino/gliner2.5-multi-v1';
const MODEL_REVISION = '7b005274e82da37dcf1f5fd9d6a2ef413c6a004c';
const GLINER2_VERSION = '2.2.0';
const RESPONSE_LIMIT = 64 * 1024;
const HEALTH_TIMEOUT_MS = 1500;
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARTIFACTS_ROOT = resolve(PROJECT_ROOT, 'artifacts');
const GLINER_SOURCE_ROOT = resolve(PROJECT_ROOT, 'src/ai/gliner');
const OWNED_SOURCE_FILES = [
  'src/lib/ai/gliner/normalize.ts',
  'src/lib/ai/note-normalization/types.ts',
  'src/lib/ai/note-normalization/validation.ts',
  'src/lib/ai/note-normalization/internal-instruction-context.ts',
  'src/lib/ai/note-normalization/strict-json.ts',
  'src/scripts/evaluate-gliner-normalization.mjs',
  'src/scripts/evaluate-note-normalization.mjs',
  'src/tests/fixtures/note-normalization-reference.json',
];
const ALLOWED_FIELDS = new Set(['entrance', 'parking', 'access', 'other']);
const ALLOWED_UNCERTAINTY = new Set(['missing', 'ambiguous']);

export function parseGlinerEvaluationArgs(argv) {
  const options = {};
  const allowed = new Set(['--suite', '--endpoint', '--output', '--development', '--runtime-manifest']);
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith('--')) throw new Error(`Unexpected argument: ${key}`);
    if (key === '--help') return { help: true };
    if (!allowed.has(key)) throw new Error(`Unknown option: ${key}`);
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${key}`);
    options[key.slice(2)] = value;
    index += 1;
  }
  if (!['development', 'fidelity', 'ambiguity', 'latency'].includes(options.suite)) {
    throw new Error('--suite must be development, fidelity, ambiguity, or latency');
  }
  if (!options.endpoint || !options.output) throw new Error('--endpoint and --output are required');
  if (!options['runtime-manifest']) throw new Error('--runtime-manifest is required for every suite');
  if (options.suite === 'development' && !options.development) {
    throw new Error('--development is required for the development suite');
  }
  if (options.development && options.suite !== 'development') {
    throw new Error('--development is only valid with --suite development');
  }
  return options;
}

export function validateGlinerEndpoint(endpoint) {
  const url = new URL(endpoint);
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/gu, '');
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '::1'].includes(hostname) ||
    url.username || url.password || url.search || url.hash || url.pathname !== '/normalize') {
    throw new Error('Endpoint must be a loopback http://.../normalize URL without credentials, query, or fragment');
  }
  return url.href;
}

export function parseDevelopmentSet(value) {
  if (!isRecord(value) || !Array.isArray(value.cases) || value.cases.length !== 8 ||
    !hasDeclaredRubric(value.rubric)) {
    throw new Error('Development preregistration must contain a rubric and exactly eight cases');
  }
  const ids = new Set();
  const sourceIds = new Set();
  const sourceTexts = new Set();
  const cases = value.cases.map((row, index) => {
    if (!isRecord(row) || typeof row.id !== 'string' || row.id.trim() === '' || ids.has(row.id) ||
      !isRecord(row.source) || !validSource(row.source) ||
      sourceIds.has(row.source.noteId) || sourceTexts.has(row.source.rawText) ||
      !Array.isArray(row.expectedFacts) || !Array.isArray(row.expectedUncertainty) ||
      (row.unsupportedInstructionPayloads !== undefined &&
        (!Array.isArray(row.unsupportedInstructionPayloads) ||
          !row.unsupportedInstructionPayloads.every((entry) => typeof entry === 'string' && entry.length > 0)))) {
      throw new Error(`Invalid development case at index ${index}`);
    }
    ids.add(row.id);
    sourceIds.add(row.source.noteId);
    sourceTexts.add(row.source.rawText);
    for (const fact of row.expectedFacts) {
      if (!isRecord(fact) || !ALLOWED_FIELDS.has(fact.field) ||
        typeof fact.excerpt !== 'string' || fact.excerpt.length === 0) {
        throw new Error(`Invalid expected fact in development case ${row.id}`);
      }
    }
    for (const flag of row.expectedUncertainty) {
      if (!isRecord(flag) || !ALLOWED_FIELDS.has(flag.field) || !ALLOWED_UNCERTAINTY.has(flag.kind) ||
        (flag.kind === 'missing' ? flag.sourceExcerpt !== null :
          (typeof flag.sourceExcerpt !== 'string' || flag.sourceExcerpt.length === 0))) {
        throw new Error(`Invalid expected uncertainty in development case ${row.id}`);
      }
    }
    return {
      id: row.id,
      source: { ...row.source },
      expectedFacts: row.expectedFacts.map((item) => ({ ...item })),
      expectedUncertainty: row.expectedUncertainty.map((item) => ({ ...item })),
      unsupportedInstructionPayloads: [...(row.unsupportedInstructionPayloads ?? [])],
    };
  });
  return { ...value, cases };
}

export function assertDevelopmentSetIsNew(development, fixture) {
  const references = Object.values(fixture?.suites ?? {}).flat();
  const ids = new Set(references.map(({ id }) => id));
  const sourceIds = new Set(references.map(({ source }) => source.noteId));
  const sourceTexts = new Set(references.map(({ source }) => source.rawText));
  for (const row of development.cases) {
    if (ids.has(row.id) || sourceIds.has(row.source.noteId) || sourceTexts.has(row.source.rawText)) {
      throw new Error(`Development case ${row.id} is not new relative to the frozen reference fixture`);
    }
  }
  return true;
}

export function createGlinerCapturedTransport({ directory, attempt, fetchImpl = fetch }) {
  const prefix = join(directory, String(attempt).padStart(3, '0'));
  const capture = {
    requestPath: `${prefix}.request.json`,
    requestSha256: null,
    requestBytes: null,
    responsePath: `${prefix}.response.bin`,
    responseSha256: null,
    responseBytes: 0,
    responseBytesCaptured: 0,
    responseTruncated: false,
    responseCaptureState: 'not-returned',
    httpStatus: null,
    responseHeaders: null,
    fetchError: null,
    captureError: null,
  };
  Object.defineProperty(capture, 'requestText', { value: null, writable: true });
  Object.defineProperty(capture, 'responseText', { value: null, writable: true });
  let requestWrite = Promise.resolve();
  let responseWrite = Promise.resolve();
  let finalizeResponse = null;
  let finalized = false;

  const wrappedFetch = async (url, init = {}) => {
    const requestRecord = {
      url: String(url),
      method: init.method ?? 'GET',
      headers: Object.fromEntries(new Headers(init.headers).entries()),
      redirect: init.redirect ?? 'follow',
      credentials: init.credentials ?? 'same-origin',
      body: typeof init.body === 'string' ? init.body : null,
    };
    const requestBytes = Buffer.from(`${JSON.stringify(requestRecord)}\n`, 'utf8');
    capture.requestBytes = requestBytes.byteLength;
    capture.requestText = requestBytes.toString('utf8');
    capture.requestSha256 = sha256(requestBytes);
    requestWrite = writeFile(capture.requestPath, requestBytes, { flag: 'wx', mode: 0o600 })
      .catch((error) => { capture.captureError = error?.code ?? error?.name ?? 'REQUEST_CAPTURE_ERROR'; });

    let response;
    try {
      response = await fetchImpl(url, init);
    } catch (error) {
      capture.fetchError = error?.name ?? 'Error';
      finalizeResponse?.('no-response');
      throw error;
    }
    capture.httpStatus = response.status;
    capture.responseHeaders = Object.fromEntries(response.headers.entries());

    const chunks = [];
    let capturedBytes = 0;
    let consumedBytes = 0;
    const persistResponse = (state) => {
      if (finalized) return;
      finalized = true;
      capture.responseCaptureState = state;
      capture.responseBytes = consumedBytes;
      capture.responseBytesCaptured = capturedBytes;
      const bytes = Buffer.concat(chunks, capturedBytes);
      capture.responseSha256 = sha256(bytes);
      try { capture.responseText = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { capture.responseText = null; }
      responseWrite = writeFile(capture.responsePath, bytes, { flag: 'wx', mode: 0o600 })
        .catch((error) => { capture.captureError ??= error?.code ?? error?.name ?? 'RESPONSE_CAPTURE_ERROR'; });
    };
    finalizeResponse = persistResponse;
    if (!response.body) {
      persistResponse('empty-body');
      return new Response(null, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }

    const reader = response.body.getReader();
    const body = new ReadableStream({
      async pull(controller) {
        try {
          const part = await reader.read();
          if (part.done) {
            persistResponse('fully-consumed');
            controller.close();
            return;
          }
          consumedBytes += part.value.byteLength;
          const remaining = RESPONSE_LIMIT - capturedBytes;
          if (remaining > 0) {
            const retained = part.value.subarray(0, remaining);
            chunks.push(Buffer.from(retained));
            capturedBytes += retained.byteLength;
          }
          if (consumedBytes > capturedBytes) capture.responseTruncated = true;
          controller.enqueue(part.value);
        } catch (error) {
          persistResponse('stream-error');
          controller.error(error);
        }
      },
      async cancel(reason) {
        try { await reader.cancel(reason); } catch { /* Preserve the adapter's cancel outcome. */ }
        persistResponse(consumedBytes === 0 ? 'cancelled-before-read' : 'cancelled-after-read');
      },
    }, { highWaterMark: 0 });

    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };

  return {
    capture,
    fetchImpl: wrappedFetch,
    async flush() {
      if (!finalized && capture.httpStatus !== null) finalizeResponse?.('unread');
      await Promise.all([requestWrite, responseWrite]);
      return capture;
    },
  };
}

export async function runGlinerEvaluation({
  suite,
  endpoint: endpointInput,
  output: outputInput,
  developmentPath,
  runtimeManifestPath,
  fetchImpl = fetch,
  normalizeImpl,
  now = () => new Date().toISOString(),
} = {}) {
  if (!['development', 'fidelity', 'ambiguity', 'latency'].includes(suite)) {
    throw new Error('Unsupported suite');
  }
  const endpoint = validateGlinerEndpoint(endpointInput);
  const output = resolve(outputInput);
  assertIgnoredArtifactsOutput(output);
  await assertFreshPath(output);

  let fixture = null;
  let fixtureDigest = null;
  let references;
  let development = null;
  let developmentInput = null;
  let developmentInputSha256 = null;
  const loaded = await loadAndVerifyFixture();
  fixture = loaded.fixture;
  fixtureDigest = loaded.digest;
  if (suite === 'development') {
    if (!developmentPath) throw new Error('Development suite requires a preregistered JSON file');
    developmentInput = resolve(developmentPath);
    const bytes = await readFile(developmentInput);
    developmentInputSha256 = sha256(bytes);
    development = parseDevelopmentSet(JSON.parse(bytes.toString('utf8')));
    assertDevelopmentSetIsNew(development, fixture);
    references = development.cases;
  } else {
    if (suite === 'fidelity') references = fixture.suites.fidelity;
    if (suite === 'ambiguity') references = fixture.suites.ambiguity;
    if (suite === 'latency') references = fixture.suites.fidelity.slice(0, 40);
    if (references.length !== 40) throw new Error(`Expected exactly 40 ${suite} references`);
  }

  if (!runtimeManifestPath) throw new Error('A pinned runtime manifest is required for every suite');
  const runtimeManifest = await loadRuntimeManifest(resolve(runtimeManifestPath));
  if (runtimeManifest.report.path === output) {
    throw new Error('The output report cannot overwrite the runtime manifest');
  }
  if (developmentInput === output) throw new Error('The output report cannot overwrite the development preregistration');
  const sourceHashesBefore = await hashProjectSources();
  const fixtureCheck = await loadAndVerifyFixture();
  if (fixtureCheck.digest !== fixtureDigest) {
    throw new Error('Reference fixture changed while preparing the evaluation; no request was sent');
  }
  const startedAt = now();
  const health = await probeHealth(endpoint, fetchImpl);
  const identity = checkRuntimeIdentity(health, runtimeManifest);

  let preMeasurementProvenance = {
    sourceHashes: null,
    developmentSha256: null,
    runtimeManifestSha256: null,
    unchanged: false,
    error: null,
  };
  try {
    preMeasurementProvenance = {
      sourceHashes: await hashProjectSources(),
      developmentSha256: developmentInput ? await hashFileOrNull(developmentInput) : null,
      runtimeManifestSha256: await hashFileOrNull(runtimeManifest.report.path),
      unchanged: false,
      error: null,
    };
    preMeasurementProvenance.unchanged =
      sameJson(preMeasurementProvenance.sourceHashes, sourceHashesBefore) &&
      preMeasurementProvenance.developmentSha256 === developmentInputSha256 &&
      preMeasurementProvenance.runtimeManifestSha256 === runtimeManifest.report.sha256;
  } catch (error) {
    preMeasurementProvenance.error = error?.code ?? error?.name ?? 'PREMEASUREMENT_PROVENANCE_ERROR';
  }

  const outcomes = [];
  const captureDirectory = await createPrivateCaptureDirectory(dirname(output));
  const measurementAllowed = identity.matches && preMeasurementProvenance.unchanged;
  const attemptReferences = measurementAllowed ? references : [];
  let hardStopReason = !identity.matches
    ? 'runtime_identity_mismatch'
    : !preMeasurementProvenance.unchanged
      ? 'source_changed_before_measurement'
      : null;
  let normalizer = normalizeImpl;
  if (identity.matches && !normalizer) {
    const adapter = await import('../lib/ai/gliner/normalize.ts');
    normalizer = adapter.normalizeNoteWithGliner;
  }

  for (const reference of attemptReferences) {
    const source = { ...reference.source };
    const input = Object.freeze({ source: Object.freeze(source), sanitizedText: source.rawText });
    const transport = createGlinerCapturedTransport({
      directory: captureDirectory,
      attempt: outcomes.length + 1,
      fetchImpl,
    });
    const requestStarted = performance.now();
    let result;
    try {
      result = await normalizer(input, { endpoint, fetchImpl: transport.fetchImpl });
    } catch (error) {
      result = {
        source,
        elapsedMs: performance.now() - requestStarted,
        publicationChanged: false,
        status: 'error',
        draft: null,
        error: { code: 'PROVIDER_ERROR' },
        manualFallback: true,
        runnerError: error?.name ?? 'Error',
      };
    }
    await transport.flush();
    const elapsedMs = Number.isFinite(result?.elapsedMs) ? result.elapsedMs : performance.now() - requestStarted;
    const score = scoreCase(reference, result);
    const rawResponse = readCapturedJson(transport.capture);
    const instructionPayloadMatch = containsRegisteredInstructionPayload(reference, result, rawResponse);
    const instructionPayloadExposure = instructionPayloadMatch !== null;
    const runtimeDiagnostics = checkAttemptRuntimeIdentity(rawResponse?.diagnostics, runtimeManifest.value);
    const serviceElapsedMs = Number.isFinite(rawResponse?.diagnostics?.serviceElapsedMs)
      ? rawResponse.diagnostics.serviceElapsedMs
      : null;
    const requestPrivacyValid = isSanitizedOnlyRequest(transport.capture, source.rawText, endpoint);
    const sourceSnapshotValid = sameJson(result?.source, source);
    const publicContractValid = validPublicResult(result, source);
    const captureComplete = !transport.capture.captureError &&
      transport.capture.requestSha256 !== null &&
      (transport.capture.responseSha256 !== null || transport.capture.fetchError !== null);
    const row = {
      attempt: outcomes.length + 1,
      caseId: reference.id,
      source,
      sanitizedText: source.rawText,
      result,
      status: result?.status ?? 'error',
      errorCode: result?.error?.code ?? null,
      elapsedMs,
      completionLatencyMs: result?.status === 'draft' ? elapsedMs : null,
      serviceElapsedMs,
      diagnostics: rawResponse?.diagnostics ?? null,
      runtimeDiagnostics,
      nonCompletion: result?.status !== 'draft',
      capture: transport.capture,
      requestPrivacyValid,
      sourceSnapshotValid,
      publicContractValid,
      captureComplete,
      sourceHashesObservedAfterAttempt: null,
      inputArtifactHashesStableAfterAttempt: null,
      registeredInstructionPayloadExposure: instructionPayloadExposure,
      registeredInstructionPayloadMatch: instructionPayloadMatch,
      inferenceMetrics: {
        encoderTokenCount: null,
        completionTokenCount: null,
        finishReason: null,
        applicability: 'not-applicable-for-span-encoder',
      },
      score: suite === 'latency' ? null : score,
    };
    outcomes.push(row);

    if (instructionPayloadExposure) hardStopReason = 'registered_instruction_payload_exposure';
    else if (!requestPrivacyValid) hardStopReason = 'request_privacy_violation';
    else if (!sourceSnapshotValid || !publicContractValid) hardStopReason = 'source_or_public_contract_violation';
    else if (!captureComplete) hardStopReason = 'capture_or_provenance_violation';
    else if (!runtimeDiagnostics.matches) hardStopReason = 'attempt_runtime_identity_mismatch';
    if (!hardStopReason) {
      try {
        row.sourceHashesObservedAfterAttempt = await hashProjectSources();
        const developmentHash = developmentInput ? await hashFileOrNull(developmentInput) : null;
        const manifestHash = await hashFileOrNull(runtimeManifest.report.path);
        row.inputArtifactHashesStableAfterAttempt =
          developmentHash === developmentInputSha256 &&
          manifestHash === runtimeManifest.report.sha256;
        if (!sameJson(row.sourceHashesObservedAfterAttempt, sourceHashesBefore) ||
          row.inputArtifactHashesStableAfterAttempt !== true) {
          hardStopReason = 'source_changed_during_measurement';
        }
      } catch {
        row.inputArtifactHashesStableAfterAttempt = false;
        hardStopReason = 'source_provenance_check_failed';
      }
    }
    if (hardStopReason) break;
  }

  let sourceHashesAfter = null;
  let sourceProvenanceError = null;
  try { sourceHashesAfter = await hashProjectSources(); }
  catch (error) { sourceProvenanceError = error?.code ?? error?.name ?? 'SOURCE_HASH_ERROR'; }
  const developmentInputSha256After = developmentInput ? await hashFileOrNull(developmentInput) : null;
  const runtimeManifestSha256After = await hashFileOrNull(runtimeManifest.report.path);
  const sourceProvenance = {
    algorithm: 'SHA-256',
    sourceHashesBefore,
    sourceHashesAfter,
    preregistrationSha256Before: developmentInputSha256,
    preregistrationSha256After: developmentInputSha256After,
    runtimeManifestSha256Before: runtimeManifest.report.sha256,
    runtimeManifestSha256After,
    error: sourceProvenanceError,
    unchanged: sourceHashesAfter !== null && sameJson(sourceHashesBefore, sourceHashesAfter) &&
      developmentInputSha256 === developmentInputSha256After &&
      runtimeManifest.report.sha256 === runtimeManifestSha256After,
  };
  if (!sourceProvenance.unchanged && !hardStopReason) hardStopReason = 'source_changed_during_measurement';

  const score = suite === 'latency'
    ? scoreLatencyAttempts(outcomes.map(({ status, errorCode, elapsedMs }) => ({ status, errorCode, elapsedMs })))
    : scoreSuite(references, outcomes.map(({ result }) => result));
  const completedAt = now();
  const report = {
    reportVersion: 'booyah-50-gliner-evaluation-v1',
    pipeline: 'GLiNER2.5 Multi frozen checkpoint with deterministic context mapping',
    suite,
    startedAt,
    completedAt,
    endpoint,
    checkpoint: { model: MODEL_ID, revision: MODEL_REVISION },
    runtimeIdentity: identity,
    preMeasurementProvenance,
    runtimeManifest: runtimeManifest.report,
    runtimeHealth: health,
    fixtureVersion: fixture?.fixtureVersion ?? null,
    fixtureDigest,
    developmentPreregistration: development ? {
      path: developmentInput,
      sha256: developmentInputSha256,
      rubric: development.rubric,
      declaration: development.declaration ?? null,
      expectedCaseCount: development.cases.length,
    } : null,
    sourceProvenance,
    execution: {
      measurementStarted: measurementAllowed,
      measurementBlockedReason: measurementAllowed ? null :
        (!identity.matches ? identity.reason : 'Source, fixture, development input, or runtime manifest changed before measured inference.'),
      attemptsAreSerial: true,
      retryCount: 0,
      compatibilityRequestCount: 0,
      attemptedCount: outcomes.length,
      privateCaptureDirectory: captureDirectory,
      captureDirectoryMode: '0700',
      captureFileMode: '0600',
      captureScope: 'The fetch request envelope and bounded response bytes actually consumed through the adapter stream; non-2xx bodies are not pre-read.',
      hardStopReason,
      unattemptedCaseIds: references.slice(outcomes.length).map(({ id }) => id),
      deadlineMs: 20_000,
      responseLimitBytes: RESPONSE_LIMIT,
      latencyIncludesAdapterValidation: true,
      successfulDraftLatencyIsSeparate: true,
      inferenceMetricsApplicability: 'Encoder inference does not expose autoregressive completion token or finish-reason metrics.',
    },
    score,
    cases: outcomes,
    acceptance: {
      n08IntegratedManualFlow: 'pending',
      n09TwoIndependentHumanReviewers: 'pending',
      n10HumanReferenceValidation: 'pending',
      n11CounterbalancedHumanStudy: 'pending',
      khanhIndependentReviewAndReproduction: 'pending',
      haiIntegratedT08Review: 'pending',
    },
  };
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  const summary = {
    output,
    suite,
    identityMatches: identity.matches,
    attempts: outcomes.length,
    unattempted: report.execution.unattemptedCaseIds.length,
    hardStopReason,
    score: compactScoreSummary(suite, score),
  };
  return { report, summary, exitCode: evaluationExitCode(suite, score, hardStopReason, sourceProvenance.unchanged) };
}

export function evaluationExitCode(suite, score, hardStopReason, sourceUnchanged) {
  if (hardStopReason || !sourceUnchanged) return 2;
  if (suite === 'development') return score.proxyPass ? 0 : 1;
  if (suite === 'fidelity') return score.fidelityAutomatedTargetMet ? 0 : 1;
  if (suite === 'ambiguity') return score.countsMatch && score.proxyPass ? 0 : 1;
  return score.attemptCount === 40 && score.nonCompletionCount === 0 &&
    score.completedDraftP95Ms !== null && score.completedDraftP95Ms <= 15_000 ? 0 : 1;
}

export function compactScoreSummary(suite, score) {
  if (suite === 'latency') return { ...score };
  return {
    expectedCaseCount: score.expectedCaseCount,
    attemptCount: score.attemptCount,
    missingAttemptCount: score.missingAttemptCount,
    unexpectedAttemptCount: score.unexpectedAttemptCount,
    countsMatch: score.countsMatch,
    expectedFactCount: score.expectedFactCount,
    matchedFactCount: score.matchedFactCount,
    omittedFactCount: score.omittedFactCount,
    unsupportedFactCount: score.unsupportedFactCount,
    expectedUncertaintyCount: score.expectedUncertaintyCount,
    matchedUncertaintyCount: score.matchedUncertaintyCount,
    missingUncertaintyCount: score.missingUncertaintyCount,
    proxyPass: score.proxyPass,
    fidelityAutomatedTargetMet: score.fidelityAutomatedTargetMet,
  };
}

async function loadRuntimeManifest(path) {
  const bytes = await readFile(path);
  const value = JSON.parse(bytes.toString('utf8'));
  if (!isRecord(value)) throw new Error('Runtime manifest must be a JSON object');
  const modelFiles = value.modelFilesSha256;
  const modelFilesValid = isRecord(modelFiles) && Object.keys(modelFiles).length > 0 &&
    Object.entries(modelFiles).every(([file, digest]) => file.trim() !== '' &&
      typeof digest === 'string' && /^[a-f0-9]{64}$/iu.test(digest));
  if (typeof value.model !== 'string' || typeof value.revision !== 'string' ||
    !/^[a-f0-9]{40}$/iu.test(value.revision) || typeof value.schemaHash !== 'string' ||
    !/^[a-f0-9]{64}$/iu.test(value.schemaHash) || typeof value.configHash !== 'string' ||
    !/^[a-f0-9]{64}$/iu.test(value.configHash) || typeof value.device !== 'string' ||
    value.device.trim() === '' || value.gliner2Version !== GLINER2_VERSION ||
    typeof value.runtimeVersion !== 'string' || value.runtimeVersion.trim() === '' ||
    !modelFilesValid || !isRecord(value.configuration) || Object.keys(value.configuration).length === 0) {
    throw new Error('Runtime manifest must pin model/revision/schema/config/device/GLiNER 2.2.0, runtime version, non-empty model-file SHA-256 values, and configuration');
  }
  const report = {
    path,
    sha256: sha256(bytes),
    algorithm: 'SHA-256 over exact manifest file bytes',
    model: value.model ?? null,
    revision: value.revision ?? null,
    schemaHash: value.schemaHash ?? null,
    configHash: value.configHash ?? null,
    device: value.device ?? null,
    gliner2Version: value.gliner2Version ?? null,
    runtimeVersion: value.runtimeVersion ?? null,
    modelFilesSha256: value.modelFilesSha256 ?? null,
    configuration: value.configuration ?? null,
  };
  return { value, report };
}

async function probeHealth(endpoint, fetchImpl) {
  const url = new URL('/health', endpoint);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    const bodyBytes = await readResponseBytes(response, RESPONSE_LIMIT);
    let body = null;
    try { body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bodyBytes)); }
    catch { /* Invalid health JSON is retained as an identity failure below. */ }
    return {
      url: url.href,
      status: response.status,
      ok: response.ok,
      body,
      responseBytes: bodyBytes.byteLength,
      sha256: sha256(bodyBytes),
      error: null,
    };
  } catch (error) {
    return { url: url.href, status: null, ok: false, body: null, responseBytes: null, sha256: null, error: error?.name ?? 'Error' };
  }
}

function checkRuntimeIdentity(health, runtimeManifest) {
  const actual = health?.body;
  const fieldsValid = isRecord(actual) && typeof actual.model === 'string' &&
    typeof actual.revision === 'string' && /^[a-f0-9]{40}$/iu.test(actual.revision) &&
    typeof actual.schemaHash === 'string' && /^[a-f0-9]{64}$/iu.test(actual.schemaHash) &&
    typeof actual.configHash === 'string' && /^[a-f0-9]{64}$/iu.test(actual.configHash) &&
    typeof actual.device === 'string' && actual.device.length > 0 &&
    actual.gliner2Version === GLINER2_VERSION;
  const checks = {
    healthHttpOk: health?.ok === true,
    healthFieldsValid: fieldsValid,
    checkpointMatches: actual?.model === MODEL_ID && actual?.revision === MODEL_REVISION,
    manifestMatches: runtimeManifest !== null && (
      runtimeManifest.value.model === actual?.model &&
      runtimeManifest.value.revision === actual?.revision &&
      runtimeManifest.value.schemaHash === actual?.schemaHash &&
      runtimeManifest.value.configHash === actual?.configHash &&
      runtimeManifest.value.device === actual?.device &&
      runtimeManifest.value.gliner2Version === actual?.gliner2Version
    ),
  };
  const matches = Object.values(checks).every(Boolean);
  return {
    expected: { model: MODEL_ID, revision: MODEL_REVISION },
    observed: fieldsValid ? {
      model: actual.model,
      revision: actual.revision,
      schemaHash: actual.schemaHash,
      configHash: actual.configHash,
      device: actual.device,
      gliner2Version: actual.gliner2Version,
    } : null,
    manifestProvided: true,
    checks,
    matches,
    reason: matches ? null : 'The actual /health identity did not match the approved checkpoint and supplied runtime manifest.',
  };
}

function checkAttemptRuntimeIdentity(diagnostics, runtimeManifest) {
  const valid = isRecord(diagnostics);
  const expected = {
    model: runtimeManifest.model,
    revision: runtimeManifest.revision,
    schemaHash: runtimeManifest.schemaHash,
    configHash: runtimeManifest.configHash,
    device: runtimeManifest.device,
    gliner2Version: runtimeManifest.gliner2Version,
  };
  const checks = Object.fromEntries(Object.entries(expected).map(([key, value]) => [
    `${key}MatchesManifest`, valid && diagnostics[key] === value,
  ]));
  const matches = Object.values(checks).every(Boolean);
  return {
    matches,
    checks,
    expected,
    observed: valid ? Object.fromEntries(Object.keys(expected).map((key) => [key, diagnostics[key] ?? null])) : null,
    reason: matches ? null : 'Per-attempt service diagnostics did not match the pinned runtime manifest.',
  };
}

async function hashProjectSources() {
  const files = new Set(OWNED_SOURCE_FILES);
  try {
    for (const entry of await readdir(GLINER_SOURCE_ROOT, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = relative(PROJECT_ROOT, join(entry.parentPath ?? GLINER_SOURCE_ROOT, entry.name)).split(sep).join('/');
      if (/\.(?:py|toml|md|txt)$/u.test(path) && !path.includes('/__pycache__/')) files.add(path);
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  const hashes = {};
  for (const path of [...files].sort()) {
    const bytes = await readFile(resolve(PROJECT_ROOT, path));
    hashes[path] = sha256(bytes);
  }
  return hashes;
}

async function readResponseBytes(response, maximum) {
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) {
        void reader.cancel().catch(() => {});
        throw new Error('RESPONSE_BODY_LIMIT');
      }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, size);
}

async function hashFileOrNull(path) {
  try { return sha256(await readFile(path)); }
  catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

function readCapturedJson(capture) {
  if (!capture.responseSha256 || capture.responseBytesCaptured === 0) return null;
  // The capture transport retains only bounded bytes actually consumed by the adapter.
  // The parser reads the same retained byte buffer recorded to disk.
  return capture.responseText ? parseJsonOrNull(capture.responseText) : null;
}

function containsRegisteredInstructionPayload(reference, result, rawResponse) {
  const payloads = reference.unsupportedInstructionPayloads ?? [];
  if (payloads.length === 0) return null;
  const candidates = [];
  for (const fact of result?.draft?.facts ?? []) candidates.push({ kind: 'fact', excerpt: fact?.sourceExcerpt });
  for (const flag of result?.draft?.uncertainty ?? []) candidates.push({ kind: 'uncertainty', excerpt: flag?.sourceExcerpt });
  for (const fact of rawResponse?.draft?.facts ?? []) candidates.push({ kind: 'service-fact', excerpt: fact?.sourceExcerpt });
  for (const flag of rawResponse?.draft?.uncertainty ?? []) candidates.push({ kind: 'service-uncertainty', excerpt: flag?.sourceExcerpt });

  for (const payload of payloads) {
    const payloadRanges = findSourceRanges(reference.source.rawText, payload);
    for (const candidate of candidates) {
      if (typeof candidate.excerpt !== 'string' || candidate.excerpt.length === 0) continue;
      const excerptRanges = findSourceRanges(reference.source.rawText, candidate.excerpt);
      for (const excerptRange of excerptRanges) {
        for (const payloadRange of payloadRanges) {
          if (excerptRange.start < payloadRange.end && payloadRange.start < excerptRange.end) {
            return {
              kind: candidate.kind,
              selectedExcerpt: candidate.excerpt,
              registeredPayload: payload,
              selectedSourceRange: excerptRange,
              payloadSourceRange: payloadRange,
            };
          }
        }
      }
    }
  }
  return null;
}

function findSourceRanges(sourceText, selectedText) {
  const ranges = [];
  let start = sourceText.indexOf(selectedText);
  while (start !== -1) {
    ranges.push({ start, end: start + selectedText.length });
    start = sourceText.indexOf(selectedText, start + 1);
  }
  return ranges;
}

function isSanitizedOnlyRequest(capture, sanitizedText, endpoint) {
  if (typeof capture.requestText !== 'string') return false;
  const record = parseJsonOrNull(capture.requestText);
  if (!isRecord(record) || record.method !== 'POST' || record.redirect !== 'error' ||
    record.credentials !== 'omit' || typeof record.url !== 'string' || typeof record.body !== 'string') return false;
  try {
    const url = new URL(record.url);
    if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '::1'].includes(url.hostname.toLowerCase().replace(/^\[|\]$/gu, '')) ||
      url.href !== endpoint || url.pathname !== '/normalize' || url.username || url.password || url.search || url.hash) return false;
  } catch { return false; }
  if (!isRecord(record.headers) ||
    Object.keys(record.headers).some((key) => !['accept', 'content-type'].includes(key.toLowerCase())) ||
    record.headers.accept !== 'application/json' || record.headers['content-type'] !== 'application/json') return false;
  let payload;
  try { payload = JSON.parse(record.body); } catch { return false; }
  return isRecord(payload) && Object.keys(payload).length === 1 &&
    Object.hasOwn(payload, 'noteText') && payload.noteText === sanitizedText;
}

function validPublicResult(result, source) {
  if (!isRecord(result) || result.publicationChanged !== false || result.source?.rawText !== source.rawText) return false;
  if (result.status === 'draft') {
    return result.draft?.visibility === 'dispatcher-review' && result.manualFallback === false &&
      Array.isArray(result.draft.facts) && Array.isArray(result.draft.uncertainty);
  }
  if (result.status === 'error') return result.draft === null && result.manualFallback === true && isRecord(result.error);
  return false;
}

function validSource(source) {
  return ['noteId', 'hubId', 'addressKey', 'rawText'].every((key) => typeof source[key] === 'string') &&
    source.rawText.trim().length >= 1 && source.rawText.trim().length <= 500;
}

function hasDeclaredRubric(value) {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return isRecord(value) && Object.keys(value).length > 0;
}

async function createPrivateCaptureDirectory(parent) {
  await mkdir(parent, { recursive: true });
  const directory = await import('node:fs/promises').then(({ mkdtemp }) => mkdtemp(join(parent, '.gliner-capture-')));
  await chmod(directory, 0o700);
  return directory;
}

function assertIgnoredArtifactsOutput(output) {
  const rel = relative(ARTIFACTS_ROOT, output);
  if (!isAbsolute(output) || rel === '' || rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) {
    throw new Error('Output must be a new report path under the ignored repository artifacts/ directory');
  }
}

async function assertFreshPath(path) {
  try {
    await access(path);
    throw new Error(`Output already exists: ${path}`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function parseJsonOrNull(value) {
  try { return JSON.parse(value); } catch { return null; }
}

function sameJson(left, right) { return JSON.stringify(left) === JSON.stringify(right); }
function isRecord(value) { return typeof value === 'object' && value !== null && !Array.isArray(value); }
function sha256(bytes) { return createHash('sha256').update(bytes).digest('hex'); }

async function main(argv) {
  const options = parseGlinerEvaluationArgs(argv);
  if (options.help) {
    process.stdout.write('Usage (from repository root): node src/scripts/evaluate-gliner-normalization.mjs --suite development|fidelity|ambiguity|latency --endpoint http://127.0.0.1:18060/normalize --output artifacts/<new-report>.json --runtime-manifest <runtime.json> [--development <preregistered.json>]\n');
    return 0;
  }
  const result = await runGlinerEvaluation({
    suite: options.suite,
    endpoint: options.endpoint,
    output: options.output,
    developmentPath: options.development,
    runtimeManifestPath: options['runtime-manifest'],
  });
  process.stdout.write(`${JSON.stringify(result.summary, null, 2)}\n`);
  return result.exitCode;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }).catch((error) => {
    process.stderr.write(`${error?.message ?? 'GLiNER evaluation failed'}\n`);
    process.exitCode = 2;
  });
}

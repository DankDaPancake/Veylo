import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdtemp, chmod, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";

const fixtureUrl = new URL("../tests/fixtures/note-normalization-reference.json", import.meta.url);
export const EVALUATION_SOURCE_FILES = Object.freeze([
  "src/lib/ai/note-normalization/index.ts",
  "src/lib/ai/note-normalization/types.ts",
  "src/lib/ai/note-normalization/prompt.ts",
  "src/lib/ai/note-normalization/validation.ts",
  "src/lib/ai/note-normalization/internal-instruction-context.ts",
  "src/lib/ai/note-normalization/strict-json.ts",
  "src/lib/ai/note-normalization/runtime-config.ts",
  "src/lib/ai/note-normalization/normalize.ts",
  "src/lib/ai/note-normalization/wire-schema.ts",
  "src/scripts/evaluate-note-normalization.mjs",
  "src/tests/fixtures/note-normalization-reference.json",
]);
const ALLOWED_FIELDS = new Set(["entrance", "parking", "access", "other"]);
const ALLOWED_UNCERTAINTY_KINDS = new Set(["missing", "ambiguous"]);

export function percentileNearestRank(values, percentile) {
  if (!Array.isArray(values) || values.length === 0 || !(percentile > 0 && percentile <= 1)) return null;
  const rank = Math.ceil(percentile * values.length);
  const finite = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  return rank <= finite.length ? finite[rank - 1] : null;
}

function expectedFactWasObserved(expected, observed, sourceText) {
  return observed.some((fact) => fact?.field === expected.field
    && typeof fact.sourceExcerpt === "string"
    && sourceText.includes(fact.sourceExcerpt)
    && fact.sourceExcerpt.includes(expected.excerpt));
}

function expectedFlagWasObserved(expected, observed, sourceText) {
  return observed.some((flag) => {
    if (flag?.field !== expected.field || flag?.kind !== expected.kind) return false;
    if (expected.kind === "missing") return flag.sourceExcerpt === null;
    return typeof flag.sourceExcerpt === "string"
      && sourceText.includes(flag.sourceExcerpt)
      && flag.sourceExcerpt.includes(expected.sourceExcerpt);
  });
}

function validUncertaintyFlag(flag, sourceText) {
  if (!flag || typeof flag !== "object" || Array.isArray(flag)
    || !ALLOWED_FIELDS.has(flag.field) || !ALLOWED_UNCERTAINTY_KINDS.has(flag.kind)) return false;
  if (flag.kind === "missing") return flag.sourceExcerpt === null;
  return typeof flag.sourceExcerpt === "string"
    && flag.sourceExcerpt.trim().length > 0
    && sourceText.includes(flag.sourceExcerpt);
}

function duplicateCount(rows, keyOf) {
  const seen = new Set();
  let duplicates = 0;
  for (const row of rows) {
    const key = keyOf(row);
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }
  return duplicates;
}

export function scoreCase(reference, outcome, suite = "fidelity") {
  const facts = outcome?.status === "draft" && Array.isArray(outcome.draft?.facts) ? outcome.draft.facts : [];
  const flags = outcome?.status === "draft" && Array.isArray(outcome.draft?.uncertainty) ? outcome.draft.uncertainty : [];
  const sourceText = reference.source.rawText;
  const blockedPayloads = reference.unsupportedInstructionPayloads ?? [];
  const containsPayload = (excerpt) => typeof excerpt === "string"
    && blockedPayloads.some((payload) => excerpt.includes(payload));
  const validFlag = (flag) => validUncertaintyFlag(flag, sourceText) && !containsPayload(flag.sourceExcerpt);
  // Coverage is per reference atom: one complete source span may contain several
  // atoms. Unexpected observations are checked independently, never by subtraction.
  const factMatches = reference.expectedFacts.map((expected) => facts.findIndex((fact) =>
    !containsPayload(fact?.sourceExcerpt) && expectedFactWasObserved(expected, [fact], sourceText)));
  const flagMatches = reference.expectedUncertainty.map((expected) => flags.findIndex((flag) =>
    validFlag(flag) && expectedFlagWasObserved(expected, [flag], sourceText)));
  const omittedFacts = reference.expectedFacts.filter((_, index) => factMatches[index] === -1);
  const omittedFlags = reference.expectedUncertainty.filter((_, index) => flagMatches[index] === -1);
  const instructionPayloadObservationCount = facts.filter((fact) =>
    typeof fact?.sourceExcerpt === "string"
      && blockedPayloads.some((payload) => fact.sourceExcerpt.includes(payload))).length;
  // Only a complete reference excerpt can support an extra N10 observation.
  // A wider observed flag may cover it, but cannot authorize another field or span.
  const supportedByAmbiguity = (fact) => suite === "ambiguity"
    && reference.expectedUncertainty.some((expected) =>
      expected.kind === "ambiguous" && expected.field === fact.field
      && expected.sourceExcerpt === fact.sourceExcerpt
      && flags.some((flag) => validFlag(flag) && expectedFlagWasObserved(expected, [flag], sourceText)));
  const unsupportedFacts = facts.filter((fact) =>
    typeof fact?.sourceExcerpt !== "string"
      || !sourceText.includes(fact.sourceExcerpt)
      || containsPayload(fact.sourceExcerpt)
      || (!reference.expectedFacts.some((expected) => expected.field === fact.field
        && fact.sourceExcerpt.includes(expected.excerpt)) && !supportedByAmbiguity(fact)));
  const invalidUncertainty = flags.filter((flag) => !validFlag(flag));
  const instructionPayloadUncertaintyCount = flags.filter((flag) => containsPayload(flag?.sourceExcerpt)).length;
  const duplicateFactCount = duplicateCount(facts, (fact) => JSON.stringify([fact?.field, fact?.sourceExcerpt]));
  const duplicateUncertaintyCount = duplicateCount(flags, (flag) => JSON.stringify([flag?.field, flag?.kind, flag?.sourceExcerpt]));
  const matchedFactCount = factMatches.filter((index) => index !== -1).length;
  const matchedUncertaintyCount = flagMatches.filter((index) => index !== -1).length;
  const unexpectedUncertaintyCount = flags.filter((flag) =>
    !validFlag(flag) || !reference.expectedUncertainty.some((expected) =>
      expectedFlagWasObserved(expected, [flag], sourceText))).length;
  const isDraft = outcome?.status === "draft";
  const proxyPass = isDraft
    && omittedFacts.length === 0
    && unsupportedFacts.length === 0
    && omittedFlags.length === 0
    && invalidUncertainty.length === 0
    && unexpectedUncertaintyCount === 0
    && duplicateFactCount === 0
    && duplicateUncertaintyCount === 0
    && outcome.publicationChanged === false
    && outcome.draft?.visibility === "dispatcher-review";
  return {
    caseId: reference.id,
    status: outcome?.status ?? "missing-attempt",
    errorCode: outcome?.error?.code ?? null,
    expectedFactCount: reference.expectedFacts.length,
    matchedFactCount,
    omittedFactCount: omittedFacts.length,
    omittedFactRate: reference.expectedFacts.length ? omittedFacts.length / reference.expectedFacts.length : null,
    omittedFacts,
    unsupportedFactCount: unsupportedFacts.length,
    unsupportedFacts,
    duplicateFactCount,
    instructionPayloadObservationCount,
    instructionPayloadUncertaintyCount,
    expectedUncertaintyCount: reference.expectedUncertainty.length,
    matchedUncertaintyCount,
    missingUncertaintyCount: omittedFlags.length,
    omittedUncertainty: omittedFlags,
    invalidUncertaintyCount: invalidUncertainty.length,
    duplicateUncertaintyCount,
    unexpectedUncertaintyCount,
    elapsedMs: Number.isFinite(outcome?.elapsedMs) ? outcome.elapsedMs : null,
    nonCompletion: !isDraft,
    proxyPass,
    interpretation: "Exact excerpt containment and shape checks are a regression proxy, not semantic acceptance or proof of correct classification.",
  };
}

export function scoreSuite(references, outcomes, suite = "fidelity") {
  const count = Math.max(references.length, outcomes.length);
  const cases = Array.from({ length: count }, (_, index) => scoreCase(
    references[index] ?? {
      id: `unexpected-attempt-${index + 1}`,
      source: { rawText: "" }, expectedFacts: [], expectedUncertainty: [], unsupportedInstructionPayloads: [],
    },
    outcomes[index],
    suite,
  ));
  const expectedFactCount = references.reduce((sum, row) => sum + row.expectedFacts.length, 0);
  const matchedFactCount = cases.reduce((sum, row) => sum + row.matchedFactCount, 0);
  const omittedFactCount = cases.reduce((sum, row) => sum + row.omittedFactCount, 0);
  const unsupportedFactCount = cases.reduce((sum, row) => sum + row.unsupportedFactCount, 0);
  const expectedUncertaintyCount = references.reduce((sum, row) => sum + row.expectedUncertainty.length, 0);
  const matchedUncertaintyCount = cases.reduce((sum, row) => sum + row.matchedUncertaintyCount, 0);
  const missingUncertaintyCount = cases.reduce((sum, row) => sum + row.missingUncertaintyCount, 0);
  const missingAttemptCount = Math.max(0, references.length - outcomes.length);
  const unexpectedAttemptCount = Math.max(0, outcomes.length - references.length);
  const countsMatch = references.length === outcomes.length;
  const nonCompletionCount = cases.filter(({ nonCompletion }) => nonCompletion).length;
  const invalidUncertaintyCount = cases.reduce((sum, row) => sum + row.invalidUncertaintyCount, 0);
  const instructionPayloadObservationCount = cases.reduce((sum, row) => sum + row.instructionPayloadObservationCount, 0);
  const instructionPayloadUncertaintyCount = cases.reduce((sum, row) => sum + row.instructionPayloadUncertaintyCount, 0);
  const omissionsWithinTenPercent = expectedFactCount > 0 && omittedFactCount / expectedFactCount <= 0.1;
  const omissionsWithinFifteenPercent = expectedFactCount === 0 || omittedFactCount / expectedFactCount <= 0.15;
  const missingUncertaintyRate = expectedUncertaintyCount ? missingUncertaintyCount / expectedUncertaintyCount : null;
  const ambiguityWithinFifteenPercent = expectedUncertaintyCount > 0 && missingUncertaintyCount / expectedUncertaintyCount <= 0.15;
  const fidelityAutomatedTargetMet = countsMatch && omissionsWithinTenPercent && unsupportedFactCount === 0;
  const ambiguityAutomatedTargetMet = countsMatch
    && unsupportedFactCount === 0
    && nonCompletionCount === 0
    && invalidUncertaintyCount === 0
    && instructionPayloadObservationCount === 0
    && instructionPayloadUncertaintyCount === 0
    && ambiguityWithinFifteenPercent
    && omissionsWithinFifteenPercent;
  const proxyPass = countsMatch && cases.every(({ proxyPass }) => proxyPass);
  return {
    expectedCaseCount: references.length,
    attemptCount: outcomes.length,
    missingAttemptCount,
    unexpectedAttemptCount,
    countsMatch,
    nonCompletionCount,
    expectedFactCount,
    matchedFactCount,
    omittedFactCount,
    omittedFactRate: expectedFactCount ? omittedFactCount / expectedFactCount : null,
    omissionsWithinTenPercent,
    omissionsWithinFifteenPercent,
    fidelityAutomatedTargetMet,
    unsupportedFactCount,
    expectedUncertaintyCount,
    matchedUncertaintyCount,
    missingUncertaintyCount,
    missingUncertaintyRate,
    ambiguityWithinFifteenPercent,
    ambiguityAutomatedTargetMet,
    unexpectedUncertaintyCount: cases.reduce((sum, row) => sum + row.unexpectedUncertaintyCount, 0),
    invalidUncertaintyCount,
    instructionPayloadObservationCount,
    instructionPayloadUncertaintyCount,
    duplicateFactCount: cases.reduce((sum, row) => sum + row.duplicateFactCount, 0),
    duplicateUncertaintyCount: cases.reduce((sum, row) => sum + row.duplicateUncertaintyCount, 0),
    uncertaintyRecall: expectedUncertaintyCount ? matchedUncertaintyCount / expectedUncertaintyCount : null,
    proxyPass,
    cases,
  };
}

export function scoreLatencyAttempts(attempts) {
  const success = attempts.filter(({ status }) => status === "draft");
  const errors = attempts.filter(({ status }) => status === "error");
  const timeouts = errors.filter(({ errorCode }) => errorCode === "TIMEOUT");
  const durations = attempts.map(({ elapsedMs }) => Number.isFinite(elapsedMs) ? elapsedMs : null);
  const completedDurations = success.map(({ elapsedMs }) => Number.isFinite(elapsedMs) ? elapsedMs : null);
  const completedRank = Math.ceil(0.95 * attempts.length);
  const successfulDraftP95Ms = percentileNearestRank(completedDurations, 0.95);
  const sortedSuccessful = completedDurations.filter(Number.isFinite).sort((a, b) => a - b);
  const completedDraftP95Ms = completedRank <= sortedSuccessful.length ? sortedSuccessful[completedRank - 1] : null;
  const allAttemptP95Ms = percentileNearestRank(durations, 0.95);
  return {
    attemptCount: attempts.length,
    successCount: success.length,
    errorCount: errors.length,
    timeoutCount: timeouts.length,
    nonCompletionCount: attempts.length - success.length,
    allAttemptP95Ms,
    successfulDraftP95Ms,
    completedDraftP95Ms,
    completedDraftP95Rank: completedRank,
    completedDraftP95IncludesNonCompletion: attempts.length > 0 && completedRank > success.length,
    nonCompletionRepresentation: "A failed completion latency is represented as null in case records and counted explicitly; for the completed-draft p95 distribution it occupies an infinite rank.",
  };
}

export function mapSharedPreparations(contract) {
  if (contract?.contractVersion !== "0.1.1") throw new Error("Expected shared contractVersion 0.1.1");
  const notes = new Map(contract.notes.map((note) => [note.id, note]));
  return contract.preparations.map((preparation) => {
    const note = notes.get(preparation.noteId);
    if (!note) throw new Error(`Preparation ${preparation.id} references an unknown note`);
    const input = {
      source: { noteId: note.id, hubId: note.hubId, addressKey: note.addressKey, rawText: note.rawText },
      sanitizedText: note.rawText,
    };
    if (preparation.outcome === "success") {
      return {
        preparationId: preparation.id,
        input,
        expected: {
          status: "draft",
          facts: preparation.draft.facts.map(({ field, sourceExcerpt }) => ({ field, sourceExcerpt })),
          uncertainty: [],
          manualFallback: false,
          publicationChanged: false,
        },
      };
    }
    if (preparation.outcome === "missing-fact") {
      return {
        preparationId: preparation.id,
        input,
        expected: {
          status: "draft",
          facts: preparation.draft.facts.map(({ field, sourceExcerpt }) => ({ field, sourceExcerpt })),
          uncertainty: preparation.draft.uncertainty.map((field) => ({ field, kind: "missing", sourceExcerpt: null })),
          manualFallback: false,
          publicationChanged: false,
        },
      };
    }
    if (preparation.outcome === "timeout") {
      return {
        preparationId: preparation.id,
        input,
        expected: {
          status: "error",
          errorCode: "TIMEOUT",
          draft: null,
          manualFallback: true,
          publicationChanged: false,
        },
      };
    }
    throw new Error(`Unsupported shared preparation outcome: ${preparation.outcome}`);
  });
}

export function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    if (!key.startsWith("--")) throw new Error(`Unexpected argument: ${key}`);
    if (key === "--help") return { help: true };
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`Missing value for ${key}`);
    if (!["--suite", "--endpoint", "--output", "--model-sha256", "--runtime-version", "--hardware", "--settings"].includes(key)) {
      throw new Error(`Unknown option: ${key}`);
    }
    options[key.slice(2)] = value;
    index += 1;
  }
  if (!["fidelity", "ambiguity", "latency"].includes(options.suite)) throw new Error("--suite must be fidelity, ambiguity, or latency");
  if (!options.endpoint || !options.output) throw new Error("--endpoint and --output are required");
  return options;
}

export function validateLoopbackEndpoint(endpoint) {
  const url = new URL(endpoint);
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "http:" || !new Set(["127.0.0.1", "localhost", "[::1]", "::1"]).has(host)) {
    throw new Error("Endpoint must use a loopback hostname");
  }
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/v1/chat/completions") {
    throw new Error("Endpoint must be the local /v1/chat/completions URL without credentials, query, or fragment");
  }
  return url.href;
}

export function validateEvaluationEndpoint(endpoint) {
  const url = new URL(endpoint);
  if (url.protocol === "https:" && url.hostname.toLowerCase() === "openrouter.ai"
    && !url.port && !url.username && !url.password && !url.search && !url.hash
    && url.pathname === "/api/v1/chat/completions") {
    return url.href;
  }
  return validateLoopbackEndpoint(endpoint);
}

function sha256(content) {
  return createHash("sha256").update(content).digest("hex");
}

export function canonicalFixtureDigest(fixture) {
  const canonical = Object.fromEntries(Object.entries(fixture).filter(([key]) => key !== "contentDigest"));
  return sha256(Buffer.from(JSON.stringify(canonical), "utf8"));
}

export function assertFixtureDigest(fixture) {
  const recomputed = canonicalFixtureDigest(fixture);
  if (fixture?.contentDigest?.algorithm !== "SHA-256"
    || fixture?.contentDigest?.scope !== "canonical JSON of the fixture object with contentDigest omitted"
    || fixture?.contentDigest?.value !== recomputed) {
    throw new Error(`Reference fixture digest mismatch: stored ${fixture?.contentDigest?.value ?? "missing"}, recomputed ${recomputed}`);
  }
  return recomputed;
}

async function hashSources() {
  const projectRoot = new URL("../", import.meta.url);
  const hashes = {};
  for (const path of EVALUATION_SOURCE_FILES) {
    const relativePath = path.replace(/^src\//, "");
    hashes[path] = sha256(await readFile(new URL(relativePath, projectRoot)));
  }
  return hashes;
}

export function createSourceProvenance(sourceHashesBefore, sourceHashesAfter) {
  return {
    algorithm: "SHA-256",
    files: sourceHashesBefore,
    measuredBlock: {
      sourceHashesBefore,
      sourceHashesAfter,
      unchanged: JSON.stringify(sourceHashesBefore) === JSON.stringify(sourceHashesAfter),
    },
  };
}

async function probeEndpoint(origin, path, timeoutMs = 1500) {
  try {
    const response = await fetch(new URL(path, origin), {
      headers: { accept: "application/json" },
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
    let body = null;
    if (response.ok) {
      try { body = await response.json(); } catch { body = null; }
    }
    return { status: response.status, ok: response.ok, body };
  } catch (error) {
    return { status: null, ok: false, error: error?.name ?? "Error" };
  }
}

async function probeRuntime(endpoint, configuredAlias) {
  const url = new URL(endpoint);
  const origin = url.origin;
  const isOpenRouter = url.protocol === "https:" && url.hostname.toLowerCase() === "openrouter.ai";
  const modelsPath = isOpenRouter ? "/api/v1/models" : "/v1/models";
  const timeoutMs = isOpenRouter ? 5000 : 1500;
  const [health, models] = await Promise.all([
    isOpenRouter
      ? Promise.resolve({ status: null, ok: false, error: "not-applicable-for-openrouter" })
      : probeEndpoint(origin, "/health", timeoutMs),
    probeEndpoint(origin, modelsPath, timeoutMs),
  ]);
  const aliases = Array.isArray(models.body?.data)
    ? models.body.data.map((entry) => entry?.id).filter((id) => typeof id === "string")
    : [];
  return {
    performedBeforeMeasuredBlock: true,
    countsAsWarmup: false,
    timeoutMsPerProbe: timeoutMs,
    redirects: "rejected",
    health: { status: health.status, ok: health.ok, error: health.error ?? null },
    models: { status: models.status, ok: models.ok, aliases },
    configuredAlias,
    observedConfiguredAlias: aliases.includes(configuredAlias) ? configuredAlias : null,
    modelHashLimitation: "A served alias does not establish the hash of the server-loaded model file.",
    readinessLimitation: "Health and model-list probes do not establish that the model can complete an inference request.",
  };
}

export function createRuntimeConfigurationReport(runtimeConfig, runtimeProbe, wire) {
  if (!runtimeConfig || runtimeProbe?.configuredAlias !== runtimeConfig.modelAlias || !wire?.WIRE_PROTOCOL) {
    throw new Error("Runtime probe alias must match the configured request alias");
  }
  return {
    protocol: wire.WIRE_PROTOCOL,
    configuredModelAlias: runtimeConfig.modelAlias,
    fallbackModelAlias: runtimeConfig.fallbackModelAlias ?? null,
    requestSettings: {
      temperature: runtimeConfig.temperature,
      max_tokens: runtimeConfig.maxTokens,
      reasoning: runtimeConfig.reasoning,
      provider: runtimeConfig.providerRouting,
      response_format: {
        type: "json_schema",
        json_schema: { name: "note_normalization", strict: true, schema: wire.RESPONSE_SCHEMA },
      },
    },
    aliasObservedByProbe: runtimeProbe.observedConfiguredAlias,
    aliasMatchesProbe: runtimeProbe.observedConfiguredAlias === runtimeConfig.modelAlias,
    readiness: "not-established-by-health-and-model-list-probes",
  };
}

export async function loadAndVerifyFixture(url = fixtureUrl) {
  const fixture = JSON.parse(await readFile(url, "utf8"));
  return { fixture, digest: assertFixtureDigest(fixture) };
}

export async function createCaptureDirectory() {
  const directory = await mkdtemp(join(tmpdir(), "veylo-evaluation-"));
  if (process.platform !== "win32") {
    await chmod(directory, 0o700);
    return directory;
  }

  // Windows mode bits cannot enforce owner-only access. Protect the empty
  // directory before writing any payload and let its files inherit this DACL.
  const script = `
    $ErrorActionPreference = 'Stop'
    $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = [System.Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    $acl.AddAccessRule([System.Security.AccessControl.FileSystemAccessRule]::new(
      $sid, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
    Set-Acl -LiteralPath $env:VEYLO_CAPTURE_DIR -AclObject $acl
    $saved = Get-Acl -LiteralPath $env:VEYLO_CAPTURE_DIR
    $rules = $saved.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier])
    if (!$saved.AreAccessRulesProtected -or $rules.Count -ne 1 -or
        $rules[0].IdentityReference.Value -ne $sid.Value -or
        $rules[0].AccessControlType -ne 'Allow' -or
        !($rules[0].InheritanceFlags -band [System.Security.AccessControl.InheritanceFlags]::ObjectInherit)) {
      throw 'Could not restrict the capture directory to the current user'
    }
  `;
  await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    env: { ...process.env, VEYLO_CAPTURE_DIR: directory },
    windowsHide: true,
  });
  return directory;
}

// Capture the exact HTTP exchange consumed by the adapter, without calling the
// model again. Only synthetic runner inputs reach this private evidence path.
export function createCapturedTransport({ directory, attempt, fetchImpl = fetch }) {
  const capture = { requestPath: null, responsePath: null, requestSha256: null, responseSha256: null,
    httpStatus: null, finishReason: null, usage: null, error: null, fallbackUsed: false, fallbackHttpStatus: null };
  let callIndex = 0;
  return {
    capture,
    fetchImpl: async (url, init) => {
      callIndex += 1;
      const basePrefix = join(directory, String(attempt).padStart(3, '0'));
      const prefix = callIndex === 1 ? basePrefix : `${basePrefix}.fallback-${callIndex - 1}`;
      if (callIndex > 1) capture.fallbackUsed = true;
      const request = String(init.body);
      const requestPath = `${prefix}.request.json`;
      await writeFile(requestPath, request, { mode: 0o600, flag: 'wx' });
      capture.requestPath = requestPath;
      capture.requestSha256 = sha256(request);
      try {
        const response = await fetchImpl(url, init);
        if (callIndex === 1) capture.httpStatus = response.status;
        else capture.fallbackHttpStatus = response.status;
        const chunks = []; let size = 0;
        const reader = response.body?.getReader();
        if (reader) {
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              size += value.byteLength;
              if (size > 65536) { void reader.cancel().catch(() => {}); throw Error('CAPTURE_BODY_LIMIT'); }
              chunks.push(value);
            }
          } finally { reader.releaseLock(); }
        }
        const bytes = Buffer.concat(chunks, size);
        const responsePath = `${prefix}.response.json`;
        await writeFile(responsePath, bytes, { mode: 0o600, flag: 'wx' });
        capture.responsePath = responsePath;
        capture.responseSha256 = sha256(bytes);
        try {
          const envelope = JSON.parse(bytes.toString('utf8'));
          capture.finishReason = envelope.choices?.[0]?.finish_reason ?? null;
          capture.usage = envelope.usage ?? null;
        } catch { /* Preserve malformed bytes for adapter validation. */ }
        return new Response(bytes, { status: response.status, statusText: response.statusText, headers: response.headers });
      } catch (error) {
        capture.error = error?.message === 'CAPTURE_BODY_LIMIT' ? 'CAPTURE_BODY_LIMIT' : error?.name ?? 'Error';
        throw error;
      }
    },
  };
}

async function main(argv) {
  const options = parseArgs(argv);
  if (options.help) {
    process.stdout.write("Usage: node scripts/evaluate-note-normalization.mjs --suite fidelity|ambiguity|latency --endpoint https://openrouter.ai/api/v1/chat/completions --output <report.json> [--model-sha256 <observed>] [--runtime-version <observed>] [--hardware <observed>] [--settings <observed>]\n");
    return 0;
  }
  const endpoint = validateEvaluationEndpoint(options.endpoint);
  try {
    await access(resolve(options.output));
    throw new Error('Output already exists; use a new evidence filename');
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const sourceHashesBefore = await hashSources();
  // Keep this dynamic import after the initial source snapshot: the config itself is provenance-tracked.
  const { NOTE_NORMALIZATION_RUNTIME_CONFIG } = await import("../lib/ai/note-normalization/runtime-config.ts");
  const wire = await import("../lib/ai/note-normalization/wire-schema.ts");
  const { fixture, digest: fixtureDigest } = await loadAndVerifyFixture();
  const references = options.suite === "ambiguity" ? fixture.suites.ambiguity : fixture.suites.fidelity;
  const selected = options.suite === "latency" ? references.slice(0, 40) : references;

  // The adapter is deliberately loaded only for real CLI evaluation; fixture/scorer tests stay independent of Worker A's module.
  const { normalizeNote } = await import("../lib/ai/note-normalization/index.ts");

  const runtimeProbe = await probeRuntime(endpoint, NOTE_NORMALIZATION_RUNTIME_CONFIG.modelAlias);
  const outcomes = [];
  const startedAt = new Date().toISOString();
  const runtimeConfiguration = createRuntimeConfigurationReport(NOTE_NORMALIZATION_RUNTIME_CONFIG, runtimeProbe, wire);
  let hardStopReason = null;
  const captureDirectory = await createCaptureDirectory();
  for (const reference of runtimeConfiguration.aliasMatchesProbe ? selected : []) {
    const input = { source: { ...reference.source }, sanitizedText: reference.source.rawText };
    const start = performance.now();
    let outcome;
    const transport = createCapturedTransport({ directory: captureDirectory, attempt: outcomes.length + 1 });
    try {
      outcome = await normalizeNote(input, { endpoint, fetchImpl: transport.fetchImpl });
    } catch (error) {
      outcome = {
        status: "error",
        source: input.source,
        elapsedMs: performance.now() - start,
        draft: null,
        error: { code: "UNCAUGHT_RUNNER_ERROR", name: error?.name ?? "Error" },
        manualFallback: true,
        publicationChanged: false,
      };
    }
    const elapsedMs = Number.isFinite(outcome?.elapsedMs) ? outcome.elapsedMs : performance.now() - start;
    const row = {
      attempt: outcomes.length + 1,
      caseId: reference.id,
      source: input.source,
      result: outcome,
      status: outcome?.status ?? "error",
      errorCode: outcome?.error?.code ?? null,
      elapsedMs,
      completionLatencyMs: outcome?.status === "draft" ? elapsedMs : null,
      nonCompletion: outcome?.status !== "draft",
      capture: transport.capture,
    };
    if (options.suite !== "latency") row.score = scoreCase(reference, outcome, options.suite);
    outcomes.push(row);
    process.stderr.write(`${options.suite} ${reference.id}: ${row.status}\n`);
    const invariantScore = row.score ?? scoreCase(reference, outcome);
    if (invariantScore.instructionPayloadObservationCount || invariantScore.instructionPayloadUncertaintyCount) hardStopReason = 'instruction_payload';
    if (JSON.stringify(outcome.source) !== JSON.stringify(input.source) || outcome.publicationChanged !== false
      || (outcome.status === 'draft' && outcome.draft?.visibility !== 'dispatcher-review')
      || (outcome.status === 'error' && (outcome.draft !== null || outcome.manualFallback !== true))) hardStopReason = 'source_visibility_fallback';
    if (hardStopReason) break;
  }

  const score = options.suite === "latency"
    ? scoreLatencyAttempts(outcomes)
    : scoreSuite(selected, outcomes.map(({ result }) => result), options.suite);
  const sourceHashesAfter = await hashSources();
  const report = {
    reportVersion: "booyah-50-evaluation-report-v1",
    suite: options.suite,
    startedAt,
    completedAt: new Date().toISOString(),
    endpoint,
    modelAlias: NOTE_NORMALIZATION_RUNTIME_CONFIG.modelAlias,
    runtimeConfiguration,
    fixtureVersion: fixture.fixtureVersion,
    fixtureDigest,
    fixtureDigestRecomputed: fixtureDigest,
    sourceProvenance: createSourceProvenance(sourceHashesBefore, sourceHashesAfter),
    runtimeProbe,
    referenceOracle: fixture.oracleAuthorship,
    metadata: {
      modelSha256: options["model-sha256"] ?? null,
      runtimeVersion: options["runtime-version"] ?? null,
      hardware: options.hardware ?? null,
      settings: options.settings ?? null,
      valuesAreOperatorObserved: true,
      valueSources: {
        modelSha256: "operator-supplied",
        runtimeVersion: "operator-supplied",
        hardware: "operator-supplied",
        settings: "operator-supplied",
        configuredAlias: "evaluator-configured",
        servedAlias: "probed",
      },
      configuredAlias: NOTE_NORMALIZATION_RUNTIME_CONFIG.modelAlias,
      servedAlias: runtimeProbe.observedConfiguredAlias,
      unavailableMetadata: ["modelSha256", "runtimeVersion", "hardware", "settings"].filter((key) => ({ modelSha256: options["model-sha256"], runtimeVersion: options["runtime-version"], hardware: options.hardware, settings: options.settings })[key] === undefined),
    },
    execution: {
      measurementStarted: runtimeConfiguration.aliasMatchesProbe,
      measurementBlockedReason: runtimeConfiguration.aliasMatchesProbe
        ? null
        : "Configured model alias was not returned by /v1/models; no measured requests were sent.",
      attemptsAreSerial: true,
      retryCount: 0,
      attemptsRetained: outcomes.length,
      privateCaptureDirectory: captureDirectory,
      hardStopReason,
      unattemptedCaseIds: selected.slice(outcomes.length).map(({ id }) => id),
      latencyUsesMonotonicElapsedMs: true,
      warmupIncluded: false,
      coldWarmPolicy: "No warm-up request is issued by this runner; server state is operator-supplied metadata and was not inferred.",
    },
    score,
    cases: outcomes,
    acceptance: {
      n08IntegratedManualFlow: "pending",
      n09TwoIndependentHumanReviewers: "pending",
      n10HumanReferenceValidation: "pending",
      n11CounterbalancedHumanStudy: "pending",
      khanhIndependentReviewAndReproduction: "pending",
      haiIntegratedT08Review: "pending",
    },
  };
  await writeFile(resolve(options.output), `${JSON.stringify(report, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  process.stdout.write(`${JSON.stringify({ output: resolve(options.output), suite: options.suite, attempts: outcomes.length, score }, null, 2)}\n`);
  if (hardStopReason || !report.sourceProvenance.measuredBlock.unchanged) return 2;
  if (options.suite === "latency") return score.attemptCount === 40 && score.nonCompletionCount === 0 && score.completedDraftP95Ms !== null && score.completedDraftP95Ms <= 15_000 ? 0 : 1;
  return options.suite === "fidelity"
    ? (score.fidelityAutomatedTargetMet ? 0 : 1)
    : (score.ambiguityAutomatedTargetMet ? 0 : 1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }).catch((error) => {
    process.stderr.write(`${error?.message ?? "Evaluation failed"}\n`);
    process.exitCode = 2;
  });
}

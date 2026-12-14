import { hasNul } from "../orders/validation.ts";
import type { GuideSimulatedOutcome, GuideUncertaintyFlag, GuideUncertaintyKind } from "./types.ts";

export type GuideFieldError = { field: string; message: string };

export class GuideError extends Error {
  status: number;
  code: string;
  errors: GuideFieldError[];

  constructor(status: number, code: string, errors: GuideFieldError[] = []) {
    super(code);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export const MAX_NOTE_LENGTH = 500;
export const MAX_LOCATION_LENGTH = 200;
export const MAX_TITLE_LENGTH = 120;
export const MAX_GUIDANCE_LENGTH = 1000;
export const MAX_REASON_LENGTH = 500;
export const MAX_CLIENT_REQUEST_ID_LENGTH = 100;
export const MAX_SEARCH_QUERY_LENGTH = 120;
const POSTGRES_INT4_MAX = 2_147_483_647;
const SIMULATED_OUTCOMES: readonly GuideSimulatedOutcome[] = ["success", "missing-fact", "timeout"];
const UNCERTAINTY_KINDS: readonly GuideUncertaintyKind[] = ["missing", "ambiguous"];

export function normalizeAddressKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function sanitizeRiderReturnTo(raw: string | null | undefined, fallback = "/rider/guides"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed || hasNul(trimmed)) return fallback;
  if (!trimmed.startsWith("/rider")) return fallback;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  const pathPart = trimmed.split("?")[0].split("#")[0];
  if (pathPart.split("/").includes("..")) return fallback;
  if (pathPart !== "/rider" && !pathPart.startsWith("/rider/")) return fallback;
  return trimmed;
}

export function formatUncertaintyFlag(flag: GuideUncertaintyFlag): string {
  const field = flag.field.trim();
  const excerpt = flag.sourceExcerpt?.trim() || null;
  if (flag.kind === "missing" && !excerpt) return field;
  if (!excerpt) return `${field} [${flag.kind}]`;
  return `${field} [${flag.kind}]: ${excerpt}`;
}

export function parseUncertaintyFlagString(raw: string): GuideUncertaintyFlag {
  const trimmed = raw.trim();
  const withExcerpt = /^([^\[\]:]+?)\s*\[(missing|ambiguous)\]\s*:\s*(.+)$/i.exec(trimmed);
  if (withExcerpt) {
    return {
      field: withExcerpt[1].trim(),
      kind: withExcerpt[2].toLowerCase() as GuideUncertaintyKind,
      sourceExcerpt: withExcerpt[3].trim() || null,
    };
  }
  const withoutExcerpt = /^([^\[\]:]+?)\s*\[(missing|ambiguous)\]$/i.exec(trimmed);
  if (withoutExcerpt) {
    return {
      field: withoutExcerpt[1].trim(),
      kind: withoutExcerpt[2].toLowerCase() as GuideUncertaintyKind,
      sourceExcerpt: null,
    };
  }
  return { field: trimmed, kind: "missing", sourceExcerpt: null };
}

function dedupeUncertaintyFlags(flags: readonly GuideUncertaintyFlag[]): GuideUncertaintyFlag[] {
  const seen = new Set<string>();
  const out: GuideUncertaintyFlag[] = [];
  for (const item of flags) {
    const normalized: GuideUncertaintyFlag = {
      field: item.field.trim(),
      kind: item.kind,
      sourceExcerpt: item.sourceExcerpt?.trim() ? item.sourceExcerpt.trim() : null,
    };
    const key = `${normalized.field.toLowerCase()}|${normalized.kind}|${normalized.sourceExcerpt ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(normalized);
    }
  }
  return out;
}

function requireObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field: "body", message: "Expected a JSON object" }]);
  }
  return value as Record<string, unknown>;
}

function rejectUnknownKeys(body: Record<string, unknown>, allowed: readonly string[]) {
  const errors = Object.keys(body)
    .filter((key) => !allowed.includes(key))
    .map((field) => ({ field, message: "Field is not permitted" }));
  if (errors.length) {
    throw new GuideError(400, "VALIDATION_ERROR", errors);
  }
}

function requireTrimmedString(value: unknown, field: string, label: string, maxLength: number): string {
  if (typeof value !== "string" || hasNul(value)) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field, message: `Provide a valid ${label}` }]);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field, message: `${label} is required` }]);
  }
  if (trimmed.length > maxLength) {
    throw new GuideError(400, "VALIDATION_ERROR", [
      { field, message: `${label} must not exceed ${maxLength} characters` },
    ]);
  }
  return trimmed;
}

function parseUncertaintyList(value: unknown): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new GuideError(400, "VALIDATION_ERROR", [
      { field: "uncertainty", message: "uncertainty must be an array of strings" },
    ]);
  }
  const seen = new Set<string>();
  const items: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || hasNul(entry)) {
      throw new GuideError(400, "VALIDATION_ERROR", [
        { field: "uncertainty", message: "Each uncertainty flag must be a valid string" },
      ]);
    }
    const trimmed = entry.trim();
    if (!trimmed) continue;
    if (trimmed.length > 260) {
      throw new GuideError(400, "VALIDATION_ERROR", [
        { field: "uncertainty", message: "Each uncertainty flag must not exceed 260 characters" },
      ]);
    }
    if (!seen.has(trimmed)) {
      seen.add(trimmed);
      items.push(trimmed);
    }
  }
  return items;
}

export function parseUncertaintyFlagsInput(value: unknown): GuideUncertaintyFlag[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new GuideError(400, "VALIDATION_ERROR", [
      { field: "uncertaintyFlags", message: "uncertaintyFlags must be an array of structured flags" },
    ]);
  }
  const parsed: GuideUncertaintyFlag[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new GuideError(400, "VALIDATION_ERROR", [
        { field: "uncertaintyFlags", message: "Each uncertainty flag entry must be an object" },
      ]);
    }
    const record = entry as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!["field", "kind", "sourceExcerpt"].includes(key)) {
        throw new GuideError(400, "VALIDATION_ERROR", [
          { field: "uncertaintyFlags", message: `Field "${key}" is not permitted on uncertaintyFlags` },
        ]);
      }
    }
    const field = requireTrimmedString(record.field, "uncertaintyFlags", "Uncertainty field", 64);
    if (typeof record.kind !== "string" || !UNCERTAINTY_KINDS.includes(record.kind as GuideUncertaintyKind)) {
      throw new GuideError(400, "VALIDATION_ERROR", [
        { field: "uncertaintyFlags", message: "Uncertainty kind must be missing or ambiguous" },
      ]);
    }
    let sourceExcerpt: string | null = null;
    if (record.sourceExcerpt !== undefined && record.sourceExcerpt !== null) {
      if (typeof record.sourceExcerpt !== "string" || hasNul(record.sourceExcerpt)) {
        throw new GuideError(400, "VALIDATION_ERROR", [
          { field: "uncertaintyFlags", message: "sourceExcerpt must be a string or null" },
        ]);
      }
      const trimmed = record.sourceExcerpt.trim();
      if (trimmed.length > MAX_NOTE_LENGTH) {
        throw new GuideError(400, "VALIDATION_ERROR", [
          { field: "uncertaintyFlags", message: `sourceExcerpt must not exceed ${MAX_NOTE_LENGTH} characters` },
        ]);
      }
      sourceExcerpt = trimmed || null;
    }
    parsed.push({ field, kind: record.kind as GuideUncertaintyKind, sourceExcerpt });
  }
  return dedupeUncertaintyFlags(parsed);
}

function normalizeDraftUncertainty(
  rawStrings: unknown,
  rawFlags: unknown,
): { uncertainty: string[]; uncertaintyFlags: GuideUncertaintyFlag[] } | null {
  if (rawStrings === undefined && rawFlags === undefined) return null;
  if (rawFlags !== undefined) {
    const flags = parseUncertaintyFlagsInput(rawFlags);
    return { uncertainty: flags.map(formatUncertaintyFlag), uncertaintyFlags: flags };
  }
  const strings = parseUncertaintyList(rawStrings);
  const flags = dedupeUncertaintyFlags(strings.map(parseUncertaintyFlagString));
  return { uncertainty: flags.map(formatUncertaintyFlag), uncertaintyFlags: flags };
}

function requireSafeInt(value: unknown, field: string, min: number, message: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > POSTGRES_INT4_MAX) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field, message }]);
  }
  return value;
}

export function validateResourceId(value: unknown, field: string): string {
  return requireTrimmedString(value, field, field, 160);
}

export function validateSearchQuery(value: string | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "string" || hasNul(value)) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field: "q", message: "Invalid search query" }]);
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_SEARCH_QUERY_LENGTH) {
    throw new GuideError(400, "VALIDATION_ERROR", [
      { field: "q", message: `Search query must not exceed ${MAX_SEARCH_QUERY_LENGTH} characters` },
    ]);
  }
  return trimmed;
}

export function validateSubmitNoteInput(value: unknown): {
  location: string;
  addressKey: string;
  rawText: string;
  clientRequestId: string | null;
  sourceGuideId: string | null;
} {
  const body = requireObject(value);
  rejectUnknownKeys(body, ["location", "rawText", "clientRequestId", "sourceGuideId"]);

  const errors: GuideFieldError[] = [];
  let location = "";
  let rawText = "";
  let clientRequestId: string | null = null;
  let sourceGuideId: string | null = null;

  try {
    location = requireTrimmedString(body.location, "location", "Location", MAX_LOCATION_LENGTH);
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  try {
    rawText = requireTrimmedString(body.rawText, "rawText", "Location note", MAX_NOTE_LENGTH);
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  if (body.clientRequestId !== undefined && body.clientRequestId !== null) {
    try {
      clientRequestId = requireTrimmedString(
        body.clientRequestId,
        "clientRequestId",
        "Client request ID",
        MAX_CLIENT_REQUEST_ID_LENGTH,
      );
    } catch (err) {
      if (err instanceof GuideError) errors.push(...err.errors);
      else throw err;
    }
  }

  if (body.sourceGuideId !== undefined && body.sourceGuideId !== null && body.sourceGuideId !== "") {
    try {
      sourceGuideId = requireTrimmedString(body.sourceGuideId, "sourceGuideId", "Source guide ID", 160);
    } catch (err) {
      if (err instanceof GuideError) errors.push(...err.errors);
      else throw err;
    }
  }

  if (errors.length) {
    throw new GuideError(400, "VALIDATION_ERROR", errors);
  }

  return {
    location,
    addressKey: normalizeAddressKey(location),
    rawText,
    clientRequestId,
    sourceGuideId,
  };
}

export function validatePrepareNoteInput(value: unknown): {
  simulateOutcome?: GuideSimulatedOutcome;
  requestId?: string;
} {
  if (value === undefined || value === null) return {};
  const body = requireObject(value);
  rejectUnknownKeys(body, ["simulateOutcome", "requestId"]);

  const result: { simulateOutcome?: GuideSimulatedOutcome; requestId?: string } = {};

  if (body.simulateOutcome !== undefined && body.simulateOutcome !== null && body.simulateOutcome !== "") {
    if (
      typeof body.simulateOutcome !== "string" ||
      !SIMULATED_OUTCOMES.includes(body.simulateOutcome as GuideSimulatedOutcome)
    ) {
      throw new GuideError(400, "VALIDATION_ERROR", [
        { field: "simulateOutcome", message: "simulateOutcome must be one of: success, missing-fact, timeout" },
      ]);
    }
    result.simulateOutcome = body.simulateOutcome as GuideSimulatedOutcome;
  }

  if (body.requestId !== undefined && body.requestId !== null && body.requestId !== "") {
    result.requestId = requireTrimmedString(
      body.requestId,
      "requestId",
      "Preparation request ID",
      MAX_CLIENT_REQUEST_ID_LENGTH,
    );
  }

  return result;
}

export function validateCreateManualDraftInput(value: unknown): {
  title: string;
  guidance: string;
  uncertainty: string[];
  uncertaintyFlags: GuideUncertaintyFlag[];
} {
  const body = requireObject(value);
  rejectUnknownKeys(body, ["title", "guidance", "uncertainty", "uncertaintyFlags"]);

  const errors: GuideFieldError[] = [];
  let title = "";
  let guidance = "";
  let normalizedUncertainty: { uncertainty: string[]; uncertaintyFlags: GuideUncertaintyFlag[] } = {
    uncertainty: [],
    uncertaintyFlags: [],
  };

  try {
    title = requireTrimmedString(body.title, "title", "Guide title", MAX_TITLE_LENGTH);
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  try {
    guidance = requireTrimmedString(body.guidance, "guidance", "Guidance text", MAX_GUIDANCE_LENGTH);
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  try {
    const resolved = normalizeDraftUncertainty(body.uncertainty, body.uncertaintyFlags);
    if (resolved) normalizedUncertainty = resolved;
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  if (errors.length) {
    throw new GuideError(400, "VALIDATION_ERROR", errors);
  }
  return { title, guidance, ...normalizedUncertainty };
}

export function validateUpdateDraftInput(value: unknown): {
  expectedRevision: number;
  title?: string;
  guidance?: string;
  uncertainty?: string[];
  uncertaintyFlags?: GuideUncertaintyFlag[];
} {
  const body = requireObject(value);
  rejectUnknownKeys(body, ["expectedRevision", "title", "guidance", "uncertainty", "uncertaintyFlags"]);

  const expectedRevision = requireSafeInt(
    body.expectedRevision,
    "expectedRevision",
    1,
    "Supply a positive integer expectedRevision",
  );

  const result: {
    expectedRevision: number;
    title?: string;
    guidance?: string;
    uncertainty?: string[];
    uncertaintyFlags?: GuideUncertaintyFlag[];
  } = { expectedRevision };

  const errors: GuideFieldError[] = [];
  if (body.title !== undefined) {
    try {
      result.title = requireTrimmedString(body.title, "title", "Guide title", MAX_TITLE_LENGTH);
    } catch (err) {
      if (err instanceof GuideError) errors.push(...err.errors);
      else throw err;
    }
  }
  if (body.guidance !== undefined) {
    try {
      result.guidance = requireTrimmedString(body.guidance, "guidance", "Guidance text", MAX_GUIDANCE_LENGTH);
    } catch (err) {
      if (err instanceof GuideError) errors.push(...err.errors);
      else throw err;
    }
  }
  try {
    const resolved = normalizeDraftUncertainty(body.uncertainty, body.uncertaintyFlags);
    if (resolved) {
      result.uncertainty = resolved.uncertainty;
      result.uncertaintyFlags = resolved.uncertaintyFlags;
    }
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  if (result.title === undefined && result.guidance === undefined && result.uncertainty === undefined) {
    errors.push({ field: "body", message: "Provide at least one editable draft field (title, guidance, or uncertainty)" });
  }

  if (errors.length) {
    throw new GuideError(400, "VALIDATION_ERROR", errors);
  }
  return result;
}

export function validateApproveDraftInput(value: unknown): {
  expectedDraftRevision: number;
  expectedPublishedVersion: number;
} {
  const body = requireObject(value);
  rejectUnknownKeys(body, ["expectedDraftRevision", "expectedPublishedVersion"]);

  const expectedDraftRevision = requireSafeInt(
    body.expectedDraftRevision,
    "expectedDraftRevision",
    1,
    "Supply a positive integer expectedDraftRevision",
  );
  const expectedPublishedVersion = requireSafeInt(
    body.expectedPublishedVersion,
    "expectedPublishedVersion",
    0,
    "Supply a non-negative integer expectedPublishedVersion",
  );

  return { expectedDraftRevision, expectedPublishedVersion };
}

export function validateRejectDraftInput(value: unknown): {
  expectedDraftRevision: number;
  reason: string;
} {
  const body = requireObject(value);
  rejectUnknownKeys(body, ["expectedDraftRevision", "reason"]);

  const errors: GuideFieldError[] = [];
  let expectedDraftRevision = 0;
  let reason = "";

  try {
    expectedDraftRevision = requireSafeInt(
      body.expectedDraftRevision,
      "expectedDraftRevision",
      1,
      "Supply a positive integer expectedDraftRevision",
    );
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  try {
    reason = requireTrimmedString(body.reason, "reason", "Rejection reason", MAX_REASON_LENGTH);
  } catch (err) {
    if (err instanceof GuideError) errors.push(...err.errors);
    else throw err;
  }

  if (errors.length) {
    throw new GuideError(400, "VALIDATION_ERROR", errors);
  }
  return { expectedDraftRevision, reason };
}

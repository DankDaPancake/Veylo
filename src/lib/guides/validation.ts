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

export const PA4_GUIDE_PREFIX = "pa4-guide:";
export const MAX_RESOURCE_ID_LENGTH = 160;
export const MAX_LEGACY_ADDRESS_KEY_CODE_POINTS = 255;
export const MAX_LEGACY_ADDRESS_KEY_UTF8_BYTES = MAX_LEGACY_ADDRESS_KEY_CODE_POINTS * 4;
export const MAX_LEGACY_GUIDE_ID_LENGTH =
  PA4_GUIDE_PREFIX.length + Math.ceil((MAX_LEGACY_ADDRESS_KEY_UTF8_BYTES * 4) / 3);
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
const UTF8_ENCODER = new TextEncoder();
const UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });

function encodeBase64UrlUtf8(text: string): string {
  const bytes = UTF8_ENCODER.encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64UrlUtf8(token: string): string | null {
  if (!token || !/^[A-Za-z0-9_-]+$/.test(token) || token.length % 4 === 1) return null;
  const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return UTF8_DECODER.decode(bytes);
  } catch {
    return null;
  }
}

export function legacyGuideId(addressKey: string): string {
  return `${PA4_GUIDE_PREFIX}${encodeBase64UrlUtf8(addressKey)}`;
}

export function decodeLegacyAddressKey(guideId: string): string | null {
  if (!guideId.startsWith(PA4_GUIDE_PREFIX)) return null;
  const token = guideId.slice(PA4_GUIDE_PREFIX.length);
  const decoded = decodeBase64UrlUtf8(token);
  if (!decoded || hasNul(decoded)) return null;
  if (encodeBase64UrlUtf8(decoded) !== token) return null;
  return decoded;
}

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
  const withExcerpt = /^([^\[\]:]+?)\s*\[(missing|ambiguous)\]\s*:\s*([\s\S]+)$/i.exec(trimmed);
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
  return requireTrimmedString(value, field, field, MAX_RESOURCE_ID_LENGTH);
}

/** Validate guide identifiers, allowing canonical PA4 legacy Base64URL IDs up to 255 address code points. */
export function validateGuideId(value: unknown, field = "guideId", label = field): string {
  if (typeof value !== "string" || hasNul(value)) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field, message: `Provide a valid ${label}` }]);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new GuideError(400, "VALIDATION_ERROR", [{ field, message: `${label} is required` }]);
  }
  if (trimmed.length <= MAX_RESOURCE_ID_LENGTH) {
    return trimmed;
  }
  if (trimmed.startsWith(PA4_GUIDE_PREFIX) && trimmed.length <= MAX_LEGACY_GUIDE_ID_LENGTH) {
    const decoded = decodeLegacyAddressKey(trimmed);
    if (decoded !== null && [...decoded].length <= MAX_LEGACY_ADDRESS_KEY_CODE_POINTS) {
      return trimmed;
    }
  }
  throw new GuideError(400, "VALIDATION_ERROR", [
    { field, message: `${label} must not exceed ${MAX_RESOURCE_ID_LENGTH} characters` },
  ]);
}

/** Decode a Next.js App Router dynamic `[guideId]` segment once without throwing on malformed escapes. */
export function decodeGuideIdRouteParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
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
      sourceGuideId = validateGuideId(body.sourceGuideId, "sourceGuideId", "Source guide ID");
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

export type PrivateDetailCategory =
  | "access-code"
  | "phone-number"
  | "email"
  | "order-code"
  | "recipient-detail";

export type PrivateDetailField = "title" | "guidance" | "location" | "addressKey";

export type PrivateDetailFinding = {
  field: PrivateDetailField;
  category: PrivateDetailCategory;
  message: string;
};

const PRIVATE_ACCESS_CODE_PATTERNS: readonly RegExp[] = [
  /(?:^|[^\p{L}\p{N}_])(?:mã\s+(?:số\s+)?(?:cửa|cổng|khóa|khoá|mở\s+(?:cửa|cổng|khóa|khoá)|vào(?:\s+(?:cửa|nhà))?|bấm|ra\s+vào|thang\s+máy|riêng|pin)|mật\s+(?:khẩu|mã)|pass\s+(?:cửa|cổng|vào|nhà|khóa|khoá))(?=$|[^\p{L}\p{N}_])[^\n.!?;]{0,40}?(?:[:=\-]|(?:^|[^\p{L}\p{N}_])là(?=$|[^\p{L}\p{N}_])|[ \t])\s*[*#]?(?=[A-Za-z0-9*#]*\d)(?!\d{1,2}h(?:\d{2})?(?:$|[^\p{L}\p{N}_]))[A-Za-z0-9*#]{3,16}(?=$|[^\p{L}\p{N}_])/iu,
  /(?:^|[^\p{L}\p{N}_])(?:(?:door|gate|access|entry|lock|keypad|security|intercom|building|apartment|unit)\s+(?:code|pin|passcode|password)|pin\s+code|passcode|pass\s+code|password)(?=$|[^\p{L}\p{N}_])[^\n.!?;]{0,30}?(?:[:=\-]|(?:^|[^\p{L}\p{N}_])is(?=$|[^\p{L}\p{N}_])|[ \t])\s*[*#]?(?=[A-Za-z0-9*#]*\d)(?!\d{1,2}h(?:\d{2})?(?:$|[^\p{L}\p{N}_]))[A-Za-z0-9*#]{3,16}(?=$|[^\p{L}\p{N}_])/iu,
  /(?:^|[^\p{L}\p{N}_])pin(?=$|[^\p{L}\p{N}_])\s*(?:[:=\-]|(?:^|[^\p{L}\p{N}_])(?:is|là)(?=$|[^\p{L}\p{N}_]))\s*[*#]?\d{3,10}(?=$|[^\p{L}\p{N}_])/iu,
  /(?:^|[^\p{L}\p{N}_])(?:(?:mật\s+(?:khẩu|mã))(?:\s+(?:cửa|cổng|khóa|khoá|vào|riêng))?|password|passcode|pass\s+code)(?=$|[^\p{L}\p{N}_])\s*(?:[:=\-]|(?:^|[^\p{L}\p{N}_])(?:là|is)(?=$|[^\p{L}\p{N}_]))\s*[A-Za-z0-9*#!@$%^&\-_]{4,24}(?=$|[^\p{L}\p{N}_])/iu,
  /(?:\*\d{3,10}[*#]?|#\d{3,10}[*#]|(?:^|[^\p{L}\p{N}_])\d{3,10}[*#])(?=$|[^\p{L}\p{N}_*#])/u,
];

const PRIVATE_PHONE_PATTERNS: readonly RegExp[] = [
  /(?:^|[^\p{L}\p{N}_+])(?:\+?84|0)(?:[\s.\-()]?\d){9,10}(?=$|[^\p{L}\p{N}_])/u,
  /(?:^|[^\p{L}\p{N}_+])(?:\+\d{1,3}[\s.\-]?)?(?:\(\d{3}\)|\d{3})[\s.\-]\d{3}[\s.\-]\d{4}(?=$|[^\p{L}\p{N}_])/u,
];

const PRIVATE_EMAIL_PATTERN =
  /(?:^|[^\p{L}\p{N}_.%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?=$|[^\p{L}\p{N}_])/iu;

const PRIVATE_ORDER_CODE_PATTERNS: readonly RegExp[] = [
  /(?:^|[^\p{L}\p{N}_])(?:mã\s+đơn(?:\s+hàng)?|số\s+đơn(?:\s+hàng)?|order\s+(?:code|id|number|#))(?=$|[^\p{L}\p{N}_])\s*(?:[:=\-#]|(?:^|[^\p{L}\p{N}_])(?:là|is)(?=$|[^\p{L}\p{N}_]))?\s*(?=[A-Za-z0-9\-_]*\d)[A-Za-z0-9\-_]{3,24}(?=$|[^\p{L}\p{N}_])/iu,
  /(?:^|[^\p{L}\p{N}_])(?:ORD|ORDER|DEMO|DH)-\d{2,}(?=$|[^\p{L}\p{N}_])/iu,
];

const PRIVATE_RECIPIENT_DETAIL_PATTERN =
  /(?:^|[^\p{L}\p{N}_])(?:người\s+nhận|tên\s+(?:khách(?:\s+hàng)?|người\s+nhận)|khách\s+hàng|recipient(?:\s+name)?|customer(?:\s+name)?)(?=$|[^\p{L}\p{N}_])\s*(?:[:=\-]|(?:^|[^\p{L}\p{N}_])(?:là|is)(?=$|[^\p{L}\p{N}_]))\s*[\p{L}\p{M}][\p{L}\p{M}\s'.-]{1,60}(?=$|[^\p{L}\p{N}_])/iu;

const PRIVATE_DETAIL_RULES: ReadonlyArray<{
  category: PrivateDetailCategory;
  patterns: readonly RegExp[];
  message: string;
}> = [
  {
    category: "access-code",
    patterns: PRIVATE_ACCESS_CODE_PATTERNS,
    message: "Remove private door, gate, keypad, or access codes before publishing.",
  },
  {
    category: "phone-number",
    patterns: PRIVATE_PHONE_PATTERNS,
    message: "Remove phone numbers before publishing reusable building guidance.",
  },
  {
    category: "email",
    patterns: [PRIVATE_EMAIL_PATTERN],
    message: "Remove email addresses before publishing reusable building guidance.",
  },
  {
    category: "order-code",
    patterns: PRIVATE_ORDER_CODE_PATTERNS,
    message: "Remove order identifiers or tracking codes before publishing.",
  },
  {
    category: "recipient-detail",
    patterns: [PRIVATE_RECIPIENT_DETAIL_PATTERN],
    message: "Remove recipient or customer personal details before publishing.",
  },
];

export function findPrivateGuideDetails(input: {
  title?: string;
  guidance?: string;
  location?: string;
  addressKey?: string;
}): PrivateDetailFinding[] {
  const findings: PrivateDetailFinding[] = [];
  const fields: ReadonlyArray<{ field: PrivateDetailField; value: string | undefined }> = [
    { field: "title", value: input.title },
    { field: "guidance", value: input.guidance },
    { field: "location", value: input.location },
    { field: "addressKey", value: input.addressKey },
  ];

  for (const { field, value } of fields) {
    if (!value || !value.trim()) continue;
    for (const rule of PRIVATE_DETAIL_RULES) {
      if (rule.patterns.some((pattern) => pattern.test(value))) {
        findings.push({
          field,
          category: rule.category,
          message: rule.message,
        });
      }
    }
  }

  return findings;
}

export function assertPublishableGuideContent(input: {
  title: string;
  guidance: string;
  location?: string;
  addressKey?: string;
}): void {
  const findings = findPrivateGuideDetails(input);
  if (findings.length > 0) {
    throw new GuideError(
      400,
      "PRIVATE_CONTENT_BLOCKED",
      findings.map(({ field, message }) => ({ field, message })),
    );
  }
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

import { hasNul, objectBody, parseLocalDateTime, rejectUnknown } from "../orders/validation.ts";

export type ShiftFieldError = { field: string; message: string };

export class ShiftError extends Error {
  status: number;
  code: string;
  errors: ShiftFieldError[];

  constructor(status: number, code: string, errors: ShiftFieldError[] = []) {
    super(code);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export { objectBody, rejectUnknown };

const POSTGRES_INT4_MAX = 2_147_483_647;

export function parseShiftInstant(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || hasNul(trimmed)) return null;

  const local = parseLocalDateTime(trimmed);
  if (local) return local;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})$/.exec(trimmed);
  if (!isoMatch) return null;

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);
  const hour = Number(isoMatch[4]);
  const minute = Number(isoMatch[5]);
  const second = Number(isoMatch[6] ?? "0");
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) return null;

  const checkDate = new Date(Date.UTC(year, month - 1, day));
  if (
    checkDate.getUTCFullYear() !== year ||
    checkDate.getUTCMonth() !== month - 1 ||
    checkDate.getUTCDate() !== day
  ) {
    return null;
  }

  const parsed = new Date(trimmed);
  const utcYear = parsed.getUTCFullYear();
  if (!Number.isFinite(parsed.getTime()) || utcYear < 1 || utcYear > 9999) return null;
  return parsed;
}

export function parseShiftInterval(startsAt: unknown, endsAt: unknown): { startsAt: Date; endsAt: Date } {
  const errors: ShiftFieldError[] = [];
  const start = parseShiftInstant(startsAt);
  const end = parseShiftInstant(endsAt);
  if (!start) {
    errors.push({ field: "startsAt", message: "Supply a valid start time (YYYY-MM-DD HH:mm in Asia/Ho_Chi_Minh or ISO-8601)" });
  }
  if (!end) {
    errors.push({ field: "endsAt", message: "Supply a valid end time (YYYY-MM-DD HH:mm in Asia/Ho_Chi_Minh or ISO-8601)" });
  }
  if (start && end && end <= start) {
    errors.push({ field: "endsAt", message: "End time must be strictly after start time" });
  }
  if (errors.length) throw new ShiftError(400, "VALIDATION_ERROR", errors);
  return { startsAt: start!, endsAt: end! };
}

export function intervalsOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export type DecimalLike = { toFixed?: () => string; toString(): string } | string | number;

type ScaledDecimal = { digits: bigint; scale: number };

export function expandScientificNotation(raw: string): string {
  const trimmed = raw.trim();
  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))[eE]([+-]?\d+)$/.exec(trimmed);
  if (!match) return trimmed;
  const sign = match[1] === "-" ? "-" : "";
  const whole = match[2] ?? "0";
  const frac = match[3] ?? match[4] ?? "";
  const exponent = Number(match[5]);
  if (!Number.isSafeInteger(exponent)) return trimmed;

  const digitsRaw = (whole + frac).replace(/^0+/, "");
  if (!digitsRaw) return "0";

  // Align exponent relative to all digits before stripping leading zeros
  const allDigits = whole + frac;
  const newPoint = whole.length + exponent;
  let plain: string;
  if (newPoint <= 0) {
    plain = `0.${"0".repeat(-newPoint)}${allDigits}`;
  } else if (newPoint >= allDigits.length) {
    plain = `${allDigits}${"0".repeat(newPoint - allDigits.length)}`;
  } else {
    plain = `${allDigits.slice(0, newPoint)}.${allDigits.slice(newPoint)}`;
  }
  // Clean unnecessary leading zeros on integer part
  const dotIdx = plain.indexOf(".");
  if (dotIdx === -1) {
    plain = plain.replace(/^0+(?=\d)/, "");
  } else {
    const intPart = plain.slice(0, dotIdx).replace(/^0+(?=\d)/, "");
    const fracPart = plain.slice(dotIdx + 1).replace(/0+$/, "");
    plain = fracPart.length > 0 ? `${intPart}.${fracPart}` : intPart;
  }
  return `${sign}${plain}`;
}

export function normalizeDecimalString(value: DecimalLike): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return String(value);
    return expandScientificNotation(String(value));
  }
  if (typeof value === "string") {
    return expandScientificNotation(value);
  }
  if (typeof value.toFixed === "function") {
    return expandScientificNotation(value.toFixed());
  }
  return expandScientificNotation(value.toString());
}

function parsePositiveDecimal(value: DecimalLike): ScaledDecimal | null {
  if (typeof value === "number" && (!Number.isFinite(value) || value <= 0)) return null;
  const normalized = normalizeDecimalString(value);
  const match = /^\+?(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) return null;
  const whole = match[1];
  const frac = match[2] ?? "";
  const digits = BigInt(whole + frac);
  if (digits <= BigInt(0)) return null;
  return { digits, scale: frac.length };
}

function parseNonNegativeDecimal(value: DecimalLike): ScaledDecimal | null {
  if (typeof value === "number" && (!Number.isFinite(value) || value < 0)) return null;
  const normalized = normalizeDecimalString(value);
  const match = /^\+?(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) return null;
  const whole = match[1];
  const frac = match[2] ?? "";
  return { digits: BigInt(whole + frac), scale: frac.length };
}

function alignScaled(values: ScaledDecimal[]): { scale: number; scaled: bigint[] } {
  const scale = values.reduce((max, item) => Math.max(max, item.scale), 2);
  const scaled = values.map((item) => item.digits * (BigInt(10) ** BigInt(scale - item.scale)));
  return { scale, scaled };
}

function formatScaled(digits: bigint, scale: number, minFractionDigits = 2): string {
  const sign = digits < BigInt(0) ? "-" : "";
  const abs = digits < BigInt(0) ? -digits : digits;
  const raw = abs.toString().padStart(scale + 1, "0");
  const split = raw.length - scale;
  const whole = raw.slice(0, split);
  let frac = scale > 0 ? raw.slice(split) : "";
  while (frac.length > minFractionDigits && frac.endsWith("0")) {
    frac = frac.slice(0, -1);
  }
  if (frac.length < minFractionDigits) {
    frac = frac.padEnd(minFractionDigits, "0");
  }
  return frac.length > 0 ? `${sign}${whole}.${frac}` : `${sign}${whole}`;
}

export function sumWeightsKg(weights: Array<DecimalLike>): string {
  const parsed: ScaledDecimal[] = [];
  for (const weight of weights) {
    const item = parseNonNegativeDecimal(weight);
    if (!item) throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "weightKg", message: "Invalid parcel weight" }]);
    parsed.push(item);
  }
  if (parsed.length === 0) return "0.00";
  const { scale, scaled } = alignScaled(parsed);
  const total = scaled.reduce((acc, value) => acc + value, BigInt(0));
  return formatScaled(total, scale, 2);
}

export function checkCapacity(
  weights: Array<DecimalLike>,
  capacityKg: DecimalLike | null | undefined,
): { ok: boolean; totalKg: string; capacityKg: string | null; excessKg: string | null } {
  const totalKg = sumWeightsKg(weights);
  if (capacityKg === null || capacityKg === undefined || normalizeDecimalString(capacityKg) === "") {
    return { ok: false, totalKg, capacityKg: null, excessKg: null };
  }
  const capParsed = parsePositiveDecimal(capacityKg);
  if (!capParsed) {
    return { ok: false, totalKg, capacityKg: null, excessKg: null };
  }
  const totalParsed = parseNonNegativeDecimal(totalKg)!;
  const { scale, scaled } = alignScaled([totalParsed, capParsed]);
  const [totalScaled, capScaled] = scaled;
  const normalizedCap = formatScaled(capScaled, scale, 2);
  if (totalScaled > capScaled) {
    return {
      ok: false,
      totalKg,
      capacityKg: normalizedCap,
      excessKg: formatScaled(totalScaled - capScaled, scale, 2),
    };
  }
  return { ok: true, totalKg, capacityKg: normalizedCap, excessKg: null };
}

export function reorderStopIds(orderIds: readonly string[], index: number, direction: "up" | "down"): string[] {
  const copy = [...orderIds];
  if (index < 0 || index >= copy.length) return copy;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= copy.length) return copy;
  const temp = copy[index];
  copy[index] = copy[target];
  copy[target] = temp;
  return copy;
}

export function requirePositiveVersion(value: unknown, field = "version"): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1 || value > POSTGRES_INT4_MAX) {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field, message: "Supply a positive integer version" }]);
  }
  return value;
}

export function requireNonEmptyId(value: unknown, field: string, message: string): string {
  if (typeof value !== "string" || !value.trim() || hasNul(value)) {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field, message }]);
  }
  return value.trim();
}

export function validateOrderIdList(value: unknown, allowEmpty = false): string[] {
  if (!Array.isArray(value)) {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "orderIds", message: "orderIds must be an array of order IDs" }]);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !item.trim() || hasNul(item)) {
      throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "orderIds", message: "Each orderId must be a valid non-empty identifier" }]);
    }
    const id = item.trim();
    if (seen.has(id)) {
      throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "orderIds", message: `Duplicate orderId ${id} in shift sequence` }]);
    }
    seen.add(id);
    result.push(id);
  }
  if (!allowEmpty && result.length === 0) {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "orderIds", message: "Select at least one order" }]);
  }
  return result;
}

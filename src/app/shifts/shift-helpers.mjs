export function toHoChiMinhInput(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16).replace("T", " ");
}

export function isValidLocalDateTime(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(trimmed)) return false;
  const parsed = new Date(trimmed.replace(" ", "T") + ":00+07:00");
  return Number.isFinite(parsed.getTime()) && toHoChiMinhInput(parsed.toISOString()) === trimmed;
}

export function validateIntervalInputs(startsAt, endsAt) {
  if (!isValidLocalDateTime(startsAt) || !isValidLocalDateTime(endsAt)) {
    return { valid: false, message: "Enter valid YYYY-MM-DD HH:mm start and end times (Asia/Ho_Chi_Minh)." };
  }
  const start = new Date(startsAt.trim().replace(" ", "T") + ":00+07:00");
  const end = new Date(endsAt.trim().replace(" ", "T") + ":00+07:00");
  if (end <= start) {
    return { valid: false, message: "End time must be strictly after start time." };
  }
  return { valid: true, message: "" };
}

function parseScaled(value) {
  const text = String(value ?? "").trim();
  const match = /^\+?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return null;
  const frac = match[2] ?? "";
  return { digits: BigInt(match[1] + frac), scale: frac.length };
}

function formatScaled(digits, scale) {
  const abs = digits < BigInt(0) ? -digits : digits;
  const raw = abs.toString().padStart(scale + 1, "0");
  const split = raw.length - scale;
  const whole = raw.slice(0, split);
  let frac = scale > 0 ? raw.slice(split) : "";
  while (frac.length > 2 && frac.endsWith("0")) frac = frac.slice(0, -1);
  if (frac.length < 2) frac = frac.padEnd(2, "0");
  return `${digits < BigInt(0) ? "-" : ""}${whole}.${frac}`;
}

export function computeCapacityStatus(weights, capacityKg) {
  const parsedWeights = weights.map(parseScaled).filter(Boolean);
  const scale = parsedWeights.reduce((m, item) => Math.max(m, item.scale), 2);
  const totalDigits = parsedWeights.reduce(
    (sum, item) => sum + item.digits * (BigInt(10) ** BigInt(scale - item.scale)),
    BigInt(0),
  );
  const totalKg = formatScaled(totalDigits, scale);
  const capParsed = parseScaled(capacityKg);
  if (!capParsed || capParsed.digits <= BigInt(0)) {
    return { ok: false, totalKg, capacityKg: null, excessKg: null };
  }
  const cmpScale = Math.max(scale, capParsed.scale);
  const totalCmp = totalDigits * (BigInt(10) ** BigInt(cmpScale - scale));
  const capCmp = capParsed.digits * (BigInt(10) ** BigInt(cmpScale - capParsed.scale));
  const normalizedCap = formatScaled(capCmp, cmpScale);
  if (totalCmp > capCmp) {
    return {
      ok: false,
      totalKg,
      capacityKg: normalizedCap,
      excessKg: formatScaled(totalCmp - capCmp, cmpScale),
    };
  }
  return { ok: true, totalKg, capacityKg: normalizedCap, excessKg: null };
}

export function moveOrderInSequence(orderIds, index, direction) {
  const next = [...orderIds];
  if (index < 0 || index >= next.length) return next;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= next.length) return next;
  const temp = next[index];
  next[index] = next[target];
  next[target] = temp;
  return next;
}

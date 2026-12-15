import {
  decodeGuideIdRouteParam,
  decodeLegacyAddressKey,
  MAX_LEGACY_ADDRESS_KEY_CODE_POINTS,
  MAX_LEGACY_GUIDE_ID_LENGTH,
  MAX_LOCATION_LENGTH,
  MAX_RESOURCE_ID_LENGTH,
  PA4_GUIDE_PREFIX,
} from "../../lib/guides/validation.ts";

const EXACT_ALLOWED_DESTINATIONS = new Set([
  "/orders",
  "/admin/accounts",
  "/admin/hub",
  "/admin/audit",
  "/shifts",
  "/rider/shift",
  "/rider/guides",
]);

function hasControlCharsOrUnsafeSlashes(value: string): boolean {
  return (
    value.startsWith("//") ||
    value.includes("\\") ||
    value.includes("#") ||
    /[\u0000-\u001f\u007f]/.test(value)
  );
}

function isValidGuideSegment(rawSegment: string): boolean {
  if (!rawSegment || rawSegment === "." || rawSegment === ".." || rawSegment === "notes") return false;
  if (rawSegment.includes("/") || rawSegment.includes("%2f") || rawSegment.includes("%2F")) return false;
  const decoded = decodeGuideIdRouteParam(rawSegment);
  if (!decoded || decoded !== decoded.trim() || decoded.includes("/") || decoded.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f]/.test(decoded)) return false;

  if (rawSegment.startsWith("pa4-guide%25") || decoded.startsWith("pa4-guide%")) return false;

  if (decoded.startsWith(PA4_GUIDE_PREFIX)) {
    if (!/^pa4-guide(?::|%3[Aa])[A-Za-z0-9_-]+$/.test(rawSegment)) return false;
    if (decoded.length > MAX_LEGACY_GUIDE_ID_LENGTH) return false;
    const addressKey = decodeLegacyAddressKey(decoded);
    return addressKey !== null && [...addressKey].length <= MAX_LEGACY_ADDRESS_KEY_CODE_POINTS;
  }

  return /^[A-Za-z0-9_-]+$/.test(rawSegment) && decoded.length <= MAX_RESOURCE_ID_LENGTH;
}

function isAllowedRiderReturnTo(value: string): boolean {
  if (!value || hasControlCharsOrUnsafeSlashes(value)) return false;
  return (
    value === "/rider/guides" ||
    /^\/rider(?:\/shifts\/[A-Za-z0-9_-]+(?:\/stops\/[A-Za-z0-9_-]+)?)?$/.test(value)
  );
}

/** Validate `next` query targets after sign-in, restoring safe internal Rider guide destinations. */
export function resolveSignInDestination(next: string | null | undefined): string {
  if (typeof next !== "string" || !next.startsWith("/") || hasControlCharsOrUnsafeSlashes(next)) {
    return "/";
  }
  if (EXACT_ALLOWED_DESTINATIONS.has(next)) {
    return next;
  }
  if (
    /^\/dispatch(?:\/[A-Za-z0-9_-]+)?$/.test(next) ||
    /^\/rider(?:\/shifts\/[A-Za-z0-9_-]+(?:\/stops\/[A-Za-z0-9_-]+)?)?$/.test(next)
  ) {
    return next;
  }

  const qIndex = next.indexOf("?");
  const pathname = qIndex === -1 ? next : next.slice(0, qIndex);
  const rawQuery = qIndex === -1 ? "" : next.slice(qIndex + 1);
  const params = new URLSearchParams(rawQuery);

  if (pathname === "/rider/guides/notes") {
    for (const [key, val] of params.entries()) {
      if (key === "address") {
        if (val.length > MAX_LOCATION_LENGTH || /[\u0000-\u001f\u007f]/.test(val)) return "/";
      } else if (key === "guideId") {
        if (!isValidGuideSegment(val)) return "/";
      } else if (key === "returnTo") {
        if (!isAllowedRiderReturnTo(val)) return "/";
      } else {
        return "/";
      }
    }
    return next;
  }

  if (pathname.startsWith("/rider/guides/")) {
    const segment = pathname.slice("/rider/guides/".length);
    if (!isValidGuideSegment(segment)) return "/";
    for (const [key, val] of params.entries()) {
      if (key !== "returnTo" || !isAllowedRiderReturnTo(val)) {
        return "/";
      }
    }
    return next;
  }

  return "/";
}

export type Coordinates = Readonly<{ latitude: number; longitude: number }>;
export type RecommendationCandidate = Readonly<{
  stopId: string;
  sequence: number;
  windowEndMs: number | null;
  priority: "HIGH" | "NORMAL";
  coordinates: Coordinates | null;
}>;
export type RecommendationReference = Readonly<{
  source: "COMPLETED_ATTEMPT" | "HUB";
  coordinates: Coordinates;
}> | null;
export type ReasonCode = "ONLY_ELIGIBLE" | "WINDOW_GROUP" | "WINDOW_END"
  | "PRIORITY" | "DISTANCE" | "DISTANCE_AVAILABLE" | "SEQUENCE" | "STOP_ID";
export type RankedStop = Readonly<{
  stopId: string;
  windowGroup: "NOT_OVERDUE" | "OVERDUE" | "UNKNOWN";
  windowEndMs: number | null;
  priority: "HIGH" | "NORMAL";
  distanceMeters: number | null;
  sequence: number;
}>;
export type RecommendationResult = Readonly<{
  ranked: readonly RankedStop[];
  suggestedStopId: string | null;
  reason: Readonly<{
    code: ReasonCode;
    comparedStopId: string | null;
    missing: readonly ("WINDOW" | "DISTANCE")[];
  }> | null;
  referenceSource: "COMPLETED_ATTEMPT" | "HUB" | "UNAVAILABLE";
}>;
type Evidence = { candidate: RecommendationCandidate; ranked: RankedStop; key: readonly number[] };

function validCoordinates(value: Coordinates | null): Coordinates | null {
  if (!value || !Number.isFinite(value.latitude) || !Number.isFinite(value.longitude)
    || value.latitude < -90 || value.latitude > 90 || value.longitude < -180 || value.longitude > 180) return null;
  return value;
}

function distance(a: Coordinates, b: Coordinates): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDelta = radians(b.latitude - a.latitude);
  const longitudeDelta = radians(b.longitude - a.longitude);
  const intermediate = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(longitudeDelta / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, intermediate))));
}

const compareKeys = (a: readonly number[], b: readonly number[]) => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return 0;
};

export function rankNextStops(
  candidates: readonly RecommendationCandidate[],
  referenceTimeMs: number,
  reference: RecommendationReference,
): RecommendationResult {
  if (!Number.isFinite(referenceTimeMs)) throw new TypeError("referenceTimeMs must be finite");
  const ids = new Set<string>();
  const origin = reference ? validCoordinates(reference.coordinates) : null;
  const referenceSource = origin ? reference!.source : "UNAVAILABLE";
  const evidence: Evidence[] = candidates.map((candidate) => {
    if (!candidate.stopId || ids.has(candidate.stopId)) throw new TypeError("stopId values must be nonempty and unique");
    ids.add(candidate.stopId);
    if (!Number.isInteger(candidate.sequence) || candidate.sequence <= 0) throw new TypeError("sequence must be a positive integer");
    if (candidate.priority !== "HIGH" && candidate.priority !== "NORMAL") throw new TypeError("priority must be HIGH or NORMAL");
    const windowEndMs = typeof candidate.windowEndMs === "number" && Number.isFinite(candidate.windowEndMs) ? candidate.windowEndMs : null;
    const windowGroup = windowEndMs === null ? "UNKNOWN" : windowEndMs < referenceTimeMs ? "OVERDUE" : "NOT_OVERDUE";
    const point = validCoordinates(candidate.coordinates);
    const distanceMeters = point && origin ? distance(origin, point) : null;
    const ranked: RankedStop = { stopId: candidate.stopId, windowGroup, windowEndMs, priority: candidate.priority, distanceMeters, sequence: candidate.sequence };
    const key = [windowGroup === "NOT_OVERDUE" ? 0 : windowGroup === "OVERDUE" ? 1 : 2,
      windowEndMs ?? 0, candidate.priority === "HIGH" ? 0 : 1,
      distanceMeters === null ? 1 : 0, distanceMeters ?? 0, candidate.sequence];
    return { candidate, ranked, key };
  });
  evidence.sort((a, b) => compareKeys(a.key, b.key) || (a.candidate.stopId < b.candidate.stopId ? -1 : a.candidate.stopId > b.candidate.stopId ? 1 : 0));
  const ranked = evidence.map(({ ranked: item }) => item);
  if (!ranked.length) return { ranked, suggestedStopId: null, reason: null, referenceSource };
  const winner = evidence[0];
  if (evidence.length === 1) return { ranked, suggestedStopId: winner.ranked.stopId, reason: { code: "ONLY_ELIGIBLE", comparedStopId: null, missing: [ ...(winner.ranked.windowEndMs === null ? ["WINDOW" as const] : []), ...(winner.ranked.distanceMeters === null ? ["DISTANCE" as const] : []) ] }, referenceSource };
  const runner = evidence[1];
  const fields: Array<[number, ReasonCode]> = [[0, "WINDOW_GROUP"], [1, "WINDOW_END"], [2, "PRIORITY"], [3, "DISTANCE_AVAILABLE"], [4, "DISTANCE"], [5, "SEQUENCE"]];
  const code = fields.find(([i]) => winner.key[i] !== runner.key[i])?.[1] ?? "STOP_ID";
  const missing = [
    ...(winner.ranked.windowEndMs === null || runner.ranked.windowEndMs === null ? ["WINDOW" as const] : []),
    ...(winner.ranked.distanceMeters === null || runner.ranked.distanceMeters === null ? ["DISTANCE" as const] : []),
  ];
  return { ranked, suggestedStopId: winner.ranked.stopId, reason: { code, comparedStopId: runner.ranked.stopId, missing }, referenceSource };
}

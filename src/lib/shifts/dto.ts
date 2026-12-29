import { normalizeDecimalString, type DecimalLike } from "./validation.ts";

export type AttemptOutcomeDto =
  | { proofRef: string; mediaType: string }
  | { reason: string; comment: string | null }
  | null;

export interface AttemptSource {
  id: string;
  hubId: string;
  riderId: string;
  shiftId: string;
  stopId: string;
  orderId: string;
  startedAt: Date;
  arrivedAt: Date | null;
  finishedAt: Date | null;
  outcomeReason?: string | null;
  outcomeComment?: string | null;
  proofRef?: string | null;
  proofMediaType?: string | null;
  failureReason?: string | null;
  failureComment?: string | null;
  proof?: { mediaType: string } | null;
  state: string;
}

export interface OrderSource {
  id: string;
  order_code: string;
  recipient_name: string;
  recipient_phone: string;
  delivery_address: string;
  window_start: Date;
  window_end: Date;
  weight_kg: DecimalLike;
  priority: string;
  note: string | null;
  latitude: number | null;
  longitude: number | null;
  status: string;
  version: number;
}

export interface StopSource {
  id: string;
  shiftId: string;
  orderId: string;
  sequence: number;
  version: number;
  eligible?: boolean;
  order: OrderSource;
  activeAttempt: AttemptSource | null;
}

export interface ShiftSource {
  id: string;
  hubId: string;
  riderId: string;
  version: number;
  state: string;
  publishedAt: Date | null;
  startsAt: Date;
  endsAt: Date;
  capacityKg: DecimalLike;
}

export interface AvailableRiderShiftSummary {
  id: string;
  startsAt: string;
  endsAt: string;
  capacityKg: string;
  version: number;
  stopCount: number;
}

export function toIsoInstant(date: Date): string {
  return date.toISOString().replace(/\.000Z$/, "Z");
}

export function formatDecimalString(value: DecimalLike): string {
  const text = normalizeDecimalString(value);
  if (!text.includes(".")) return `${text}.00`;
  const [whole, frac] = text.split(".");
  return frac.length < 2 ? `${whole}.${frac.padEnd(2, "0")}` : `${whole}.${frac}`;
}

export function toAttemptDto(attempt: AttemptSource | null) {
  if (!attempt) return null;
  let outcome: AttemptOutcomeDto = null;
  const proofMediaType = attempt.proofMediaType ?? attempt.proof?.mediaType ?? null;
  const proofRef = attempt.proofRef ?? (proofMediaType ? attempt.id : null);
  const failureReason = attempt.outcomeReason ?? attempt.failureReason ?? null;
  const failureComment = attempt.outcomeComment ?? attempt.failureComment ?? null;
  if (attempt.state === "SUCCESSFUL" && proofRef && proofMediaType) {
    outcome = { proofRef, mediaType: proofMediaType };
  } else if (attempt.state === "FAILED" && failureReason) {
    outcome = { reason: failureReason, comment: failureComment };
  }
  return {
    id: attempt.id,
    hubId: attempt.hubId,
    riderId: attempt.riderId,
    shiftId: attempt.shiftId,
    stopId: attempt.stopId,
    orderId: attempt.orderId,
    startedAt: toIsoInstant(attempt.startedAt),
    arrivedAt: attempt.arrivedAt ? toIsoInstant(attempt.arrivedAt) : null,
    finishedAt: attempt.finishedAt ? toIsoInstant(attempt.finishedAt) : null,
    outcome,
    state: attempt.state,
  };
}

export function toRiderOrderDto(order: OrderSource, eligible = order.status === "NEW") {
  const coordinates =
    order.latitude !== null && order.longitude !== null
      ? { latitude: order.latitude, longitude: order.longitude }
      : null;
  return {
    id: order.id,
    priority: order.priority,
    weightKg: formatDecimalString(order.weight_kg),
    deliveryWindowStartsAt: toIsoInstant(order.window_start),
    deliveryWindowEndsAt: toIsoInstant(order.window_end),
    coordinates,
    eligible,
    orderCode: order.order_code,
    recipientName: order.recipient_name,
    recipientPhone: order.recipient_phone,
    deliveryAddress: order.delivery_address,
    note: order.note,
    status: order.status,
    version: order.version,
  };
}

export function toRiderStopDto(stop: StopSource) {
  return {
    id: stop.id,
    shiftId: stop.shiftId,
    orderId: stop.orderId,
    sequence: stop.sequence,
    version: stop.version,
    order: toRiderOrderDto(stop.order, stop.eligible ?? stop.order.status === "NEW"),
    activeAttempt: toAttemptDto(stop.activeAttempt),
  };
}

export function toRiderShiftResponse(
  shift: ShiftSource | null,
  stops: StopSource[],
  availableShifts?: AvailableRiderShiftSummary[],
) {
  if (!shift) {
    return { shift: null, stops: [] };
  }
  return {
    shift: {
      id: shift.id,
      hubId: shift.hubId,
      riderId: shift.riderId,
      version: shift.version,
      state: shift.state,
      publishedAt: shift.publishedAt ? toIsoInstant(shift.publishedAt) : null,
      startsAt: toIsoInstant(shift.startsAt),
      endsAt: toIsoInstant(shift.endsAt),
      capacityKg: formatDecimalString(shift.capacityKg),
    },
    stops: [...stops].sort((a, b) => a.sequence - b.sequence).map(toRiderStopDto),
    ...(availableShifts ? { availableShifts } : {}),
  };
}

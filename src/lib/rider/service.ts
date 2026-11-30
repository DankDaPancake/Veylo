import "server-only";
import { getPrisma } from "@/lib/db";
import type { AttemptState, DeliveryAttempt, Order, ShiftStop } from "@/generated/prisma/client";
import type { HubActor } from "@/lib/auth/require-hub-role";
import { DeliveryError } from "@/lib/delivery/error";
import type { StartInput } from "./start-input";

const activeStates: AttemptState[] = ["STARTED", "ARRIVED"];

function visibleShift({ userId, hubId }: HubActor) {
  return { riderId: userId, hubId, state: "PUBLISHED" as const, rider: { role: "RIDER" as const, hubId } };
}

export async function listShifts(rider: HubActor) {
  return getPrisma().shift.findMany({
    where: visibleShift(rider),
    select: { id: true, startsAt: true, endsAt: true, hub: { select: { name: true } } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });
}

function stopDto(stop: ShiftStop & { order: Order; attempts: DeliveryAttempt[] }, rider: HubActor) {
  const { order } = stop;
  const last = stop.attempts[0];
  const active = last && activeStates.includes(last.state) && last.riderId === rider.userId && last.hubId === rider.hubId;
  return {
    id: stop.id, shiftId: stop.shiftId, orderId: stop.orderId, sequence: stop.sequence, version: stop.version,
    order: {
      id: order.id, orderCode: order.order_code, recipientName: order.recipient_name,
      recipientPhone: order.recipient_phone, deliveryAddress: order.delivery_address,
      deliveryWindowStartsAt: order.window_start, deliveryWindowEndsAt: order.window_end,
      weightKg: order.weight_kg.toString(), priority: order.priority, status: order.status, version: order.version,
      coordinates: order.latitude === null || order.longitude === null ? null : { latitude: order.latitude, longitude: order.longitude },
      note: order.note, eligible: order.status === "NEW" && (!last || last.state === "ABORTED"),
    },
    activeAttempt: active ? { ...last, outcome: null } : null,
    lastOutcome: last && !active && last.riderId === rider.userId ? last.state : null,
  };
}

export async function readShift(rider: HubActor, shiftId: string, stopId?: string) {
  const db = getPrisma();
  const [record] = await db.$transaction([db.shift.findFirst({
    where: { id: shiftId, ...visibleShift(rider) },
    include: {
      hub: { select: { name: true } },
      stops: {
        where: { id: stopId, releasedAt: null, order: { hubId: rider.hubId } }, orderBy: { sequence: "asc" },
        include: { order: true, attempts: { orderBy: [{ startedAt: "desc" }, { id: "desc" }], take: 1 } },
      },
    },
  })], { isolationLevel: "RepeatableRead" });
  if (!record) throw new DeliveryError(403, "FORBIDDEN");
  const { stops, capacityKg, ...shift } = record;
  return { shift: { ...shift, capacityKg: capacityKg.toString() }, stops: stops.map(stop => stopDto(stop, rider)) };
}

export async function startDelivery(rider: HubActor, shiftId: string, stopId: string, input: StartInput) {
  const { clientRequestId, expectedShiftVersion, expectedStopVersion } = input;
  const { userId: riderId, hubId } = rider;
  return getPrisma().$transaction(async tx => {
    // Serialize Start with a concurrent Start or a change to this assignment/order.
    const [target] = await tx.$queryRaw<{ orderId: string; shiftVersion: number; stopVersion: number; status: string }[]>`
      SELECT s."orderId", h.version AS "shiftVersion", s.version AS "stopVersion", o.status
      FROM "Shift" h JOIN "ShiftStop" s ON s."shiftId" = h.id
      JOIN "Order" o ON o.id = s."orderId" AND o."hubId" = h."hubId"
      JOIN "User" u ON u.id = h."riderId" AND u."hubId" = h."hubId"
      WHERE h.id = ${shiftId} AND s.id = ${stopId} AND h."hubId" = ${hubId}
        AND h."riderId" = ${riderId} AND u.role = 'RIDER' AND h.state = 'PUBLISHED' AND s."releasedAt" IS NULL
      FOR UPDATE OF h, s, o, u`;
    if (!target) throw new DeliveryError(403, "FORBIDDEN");
    const { orderId } = target;
    const key = { riderId, orderId, clientRequestId };
    const receipt = await tx.startReceipt.findUnique({
      where: { riderId_orderId_clientRequestId: key }, include: { attempt: { include: { proof: { select: {mediaType:true} } } } },
    });
    if (receipt) {
      if (receipt.attempt.stopId !== stopId || receipt.attempt.hubId !== hubId) throw new DeliveryError(409, "STALE_ASSIGNMENT");
      const { proof, ...attempt } = receipt.attempt;
      const outcome = proof ? { proofRef: attempt.id, mediaType: proof.mediaType } :
        attempt.failureReason ? { reason: attempt.failureReason, comment: attempt.failureComment } : null;
      return { created: false, attempt: { ...attempt, outcome } };
    }
    let attempt = await tx.deliveryAttempt.findFirst({ where: { orderId, state: { in: activeStates } } });
    const created = !attempt;
    if (attempt) {
      if (attempt.stopId !== stopId || attempt.riderId !== riderId || attempt.hubId !== hubId) {
        throw new DeliveryError(409, "ACTIVE_ATTEMPT_CONFLICT");
      }
    } else {
      if (target.shiftVersion !== expectedShiftVersion || target.stopVersion !== expectedStopVersion) {
        throw new DeliveryError(409, "STALE_ASSIGNMENT");
      }
      if (target.status !== "NEW" || await tx.deliveryAttempt.findFirst({
        where: { stopId, state: { in: ["SUCCESSFUL", "FAILED"] } }, select: { id: true },
      })) throw new DeliveryError(409, "STOP_INELIGIBLE");
      attempt = await tx.deliveryAttempt.create({ data: { riderId, hubId, orderId, shiftId, stopId } });
    }
    await tx.startReceipt.create({ data: { ...key, attemptId: attempt.id } });
    return { created, attempt: { ...attempt, outcome: null } };
  });
}

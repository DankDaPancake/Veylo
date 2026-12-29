import "server-only";
import { recordAudit } from "@/lib/audit/record";
import { getPrisma } from "@/lib/db";
import type { AttemptState, DeliveryAttempt, Order, ShiftStop } from "@/generated/prisma/client";
import type { HubActor } from "@/lib/auth/require-hub-role";
import { DeliveryError } from "@/lib/delivery/error";
import type { StartInput } from "./start-input";
import { rankNextStops, type RecommendationCandidate, type RecommendationResult } from "./recommendation";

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

function stopDto(stop: ShiftStop & { order: Order; attempts: DeliveryAttempt[] }, rider: HubActor, eligible?: boolean) {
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
      note: order.note, eligible: eligible ?? (order.status === "NEW" && (!last || last.state === "ABORTED")),
    },
    activeAttempt: active ? { ...last, outcome: null } : null,
    lastOutcome: last && !active && last.riderId === rider.userId ? last.state : null,
  };
}

export async function readShift(rider: HubActor, shiftId: string, stopId?: string) {
  const db = getPrisma();
  const referenceTimeMs = Date.now();
  const { record, recommendation, eligibleStopIds } = await db.$transaction(async tx => {
    const record = await tx.shift.findFirst({
      where: { id: shiftId, ...visibleShift(rider) },
      include: {
        hub: { select: { name: true } },
        stops: {
          where: { id: stopId, releasedAt: null, order: { hubId: rider.hubId } }, orderBy: { sequence: "asc" },
          include: { order: true, attempts: { orderBy: [{ startedAt: "desc" }, { id: "desc" }], take: 1 } },
        },
      },
    });
    if (!record || stopId) return { record, recommendation: null };

    if (!record.stops.length) return { record, recommendation: rankNextStops([], referenceTimeMs, null) };

    let recommendation: RecommendationResult | null = null;
    let eligibleStopIds: Set<string> | undefined;
    await tx.$executeRawUnsafe("SAVEPOINT rider_recommendation");
    try {
      const liveStops = record.stops;
      const orderIds = liveStops.map(stop => stop.orderId);
      const completedHistory = await tx.deliveryAttempt.findMany({
        where: { shiftId, riderId: rider.userId, hubId: rider.hubId, state: { in: ["SUCCESSFUL", "FAILED"] }, finishedAt: { not: null } },
        select: { id: true, finishedAt: true, stop: { select: { order: { select: { latitude: true, longitude: true } } } } },
        orderBy: [{ finishedAt: "desc" }, { id: "asc" }],
      });
      const completedOnLiveStops = await tx.deliveryAttempt.findMany({
        where: { stopId: { in: liveStops.map(stop => stop.id) }, state: { in: ["SUCCESSFUL", "FAILED"] } },
        select: { stopId: true },
      });
      const activeOnOrders = await tx.deliveryAttempt.findMany({
        where: { orderId: { in: orderIds }, state: { in: activeStates } },
        select: { orderId: true },
      });
      const finished = completedHistory.find(attempt => {
        const { latitude, longitude } = attempt.stop.order;
        return latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude)
          && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
      });
      const reference = finished?.finishedAt ? {
        source: "COMPLETED_ATTEMPT" as const,
        coordinates: { latitude: finished.stop.order.latitude!, longitude: finished.stop.order.longitude! },
      } : null;
      const ineligibleStops = new Set(completedOnLiveStops.map(attempt => attempt.stopId));
      const activeOrders = new Set(activeOnOrders.map(attempt => attempt.orderId));
      const candidates: RecommendationCandidate[] = liveStops.flatMap(stop => {
        const order = stop.order;
        if (order.status !== "NEW" || ineligibleStops.has(stop.id) || activeOrders.has(stop.orderId)) return [];
        return [{ stopId: stop.id, sequence: stop.sequence, windowEndMs: order.window_end?.getTime() ?? null,
          priority: order.priority, coordinates: order.latitude === null || order.longitude === null
            ? null : { latitude: order.latitude, longitude: order.longitude } }];
      });
      // Keep verified eligibility even if optional ranking fails.
      eligibleStopIds = new Set(candidates.map(candidate => candidate.stopId));
      recommendation = rankNextStops(candidates, referenceTimeMs, reference);
      await tx.$executeRawUnsafe("RELEASE SAVEPOINT rider_recommendation");
    } catch {
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT rider_recommendation");
      await tx.$executeRawUnsafe("RELEASE SAVEPOINT rider_recommendation");
      console.error("Rider next-stop recommendation unavailable");
    }
    return { record, recommendation, eligibleStopIds };
  }, { isolationLevel: "RepeatableRead" });
  if (!record) throw new DeliveryError(403, "FORBIDDEN");
  const { stops, capacityKg, ...shift } = record;
  return { shift: { ...shift, capacityKg: capacityKg.toString() }, stops: stops.map(stop => stopDto(stop, rider, stopId ? undefined : eligibleStopIds?.has(stop.id) ?? false)),
    ...(stopId ? {} : { recommendation }) };
}

export async function startDelivery(rider: HubActor, shiftId: string, stopId: string, input: StartInput) {
  const { clientRequestId, expectedShiftVersion, expectedStopVersion } = input;
  const { userId: riderId, hubId } = rider;
  return getPrisma().$transaction(async tx => {
    // Lock in canonical Order -> User -> Shift -> ShiftStop order to avoid deadlocks with F02/F03.
    const preStop = await tx.shiftStop.findFirst({
      where: { id: stopId, shiftId, releasedAt: null, order: { hubId }, shift: visibleShift(rider) },
      select: { orderId: true },
    });
    if (!preStop) throw new DeliveryError(403, "FORBIDDEN");

    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${preStop.orderId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${riderId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Shift" WHERE id = ${shiftId} FOR UPDATE`;

    const [target] = await tx.$queryRaw<{ orderId: string; shiftVersion: number; stopVersion: number; status: string }[]>`
      SELECT s."orderId", h.version AS "shiftVersion", s.version AS "stopVersion", o.status
      FROM "ShiftStop" s
      JOIN "Shift" h ON h.id = s."shiftId"
      JOIN "Order" o ON o.id = s."orderId" AND o."hubId" = h."hubId"
      JOIN "User" u ON u.id = h."riderId" AND u."hubId" = h."hubId"
      WHERE h.id = ${shiftId} AND s.id = ${stopId} AND h."hubId" = ${hubId}
        AND h."riderId" = ${riderId} AND u.role = 'RIDER' AND h.state = 'PUBLISHED' AND s."releasedAt" IS NULL
      FOR UPDATE OF s`;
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
      await recordAudit(tx, riderId, {
        action: "attempt-recorded", resourceType: "DeliveryAttempt", resourceId: attempt.id,
        hubId: attempt.hubId, metadata: { state: attempt.state },
      });
    }
    await tx.startReceipt.create({ data: { ...key, attemptId: attempt.id } });
    return { created, attempt: { ...attempt, outcome: null } };
  });
}

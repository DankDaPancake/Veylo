import "server-only";
import { recordAudit } from "@/lib/audit/record";
import { maxFailedAttempts } from "@/lib/delivery/rules";
import { getPrisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import type { HubActor } from "@/lib/auth/require-hub-role";
import { DeliveryError } from "@/lib/delivery/error";

const history = {
  orderBy: [{ startedAt: "asc" }, { id: "asc" }],
  include: {
    rider: { select: { name: true } },
    proof: { select: { mediaType: true } },
    resolution: {
      include: {
        dispatcher: { select: { name: true } },
        destinationStop: { select: { shiftId: true } },
      },
    },
  },
} satisfies Prisma.DeliveryAttemptFindManyArgs;

export function monitoring(hubId: string) {
  return getPrisma().shift.findMany({
    where: { hubId, state: { not: "DRAFT" } },
    orderBy: { startsAt: "desc" },
    include: {
      rider: { select: { name: true } },
      stops: {
        where: { order: { hubId } },
        orderBy: { sequence: "asc" },
        include: {
          order: { select: { order_code: true, status: true } },
          attempts: {
            orderBy: [{ startedAt: "desc" }, { id: "desc" }],
            take: 1,
            select: { state: true, resolution: { select: { decision: true } } },
          },
        },
      },
    },
  });
}

async function eligibleDestinations(
  tx: Prisma.TransactionClient,
  hubId: string,
  oldShift: string,
  weight: Prisma.Decimal,
  targetId?: string,
) {
  const shifts = await tx.shift.findMany({
    where: {
      hubId,
      id: targetId ? { equals: targetId, not: oldShift } : { not: oldShift },
      state: { in: ["DRAFT", "PUBLISHED"] },
      rider: { role: "RIDER", hubId },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    include: {
      rider: { select: { name: true } },
      stops: { where: { releasedAt: null }, select: { order: { select: { weight_kg: true } } } },
    },
  });
  return shifts.filter((s) =>
    s.stops.reduce((total, stop) => total.plus(stop.order.weight_kg), weight).lte(s.capacityKg),
  );
}

export function orderHistory(hubId: string, orderId: string) {
  return getPrisma().$transaction(
    async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, hubId, stops: { some: { shift: { hubId } } } },
      });
      if (!order) throw new DeliveryError(403, "FORBIDDEN");
      const attempts = await tx.deliveryAttempt.findMany({ where: { hubId, orderId }, ...history });
      const latest = attempts.at(-1);
      const failures = attempts.filter((a) => a.state === "FAILED").length;
      const unresolved =
        order.status === "NEW" && latest?.state === "FAILED" && !latest.resolution ? latest : null;
      const shifts =
        unresolved && failures < maxFailedAttempts
          ? await eligibleDestinations(tx, hubId, unresolved.shiftId, order.weight_kg)
          : [];
      return {
        order,
        attempts,
        failures,
        unresolved,
        destinations: shifts.map((s) => ({
          id: s.id,
          version: s.version,
          label: s.id + " · " + s.rider.name + " · " + s.state,
        })),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}

export async function resolveFailure(actor: HubActor, attemptId: string, value: unknown) {
  if (!value || typeof value !== "object") throw new DeliveryError(400, "Invalid decision.");
  const { decision, confirmed, reason, destinationId, expectedVersion } = value as Record<
    string,
    unknown
  >;
  if (confirmed !== true || (decision !== "REDISPATCH" && decision !== "TERMINAL_CLOSE"))
    throw new DeliveryError(400, "Confirm a resolution decision.");
  const note = typeof reason === "string" ? reason.trim() : "";
  if (decision === "TERMINAL_CLOSE" && (!note || note.includes("\0")))
    throw new DeliveryError(400, "Enter a closure reason.");
  if (
    decision === "REDISPATCH" &&
    (typeof destinationId !== "string" || !destinationId || !Number.isSafeInteger(expectedVersion))
  )
    throw new DeliveryError(400, "Choose a current destination shift.");
  return getPrisma().$transaction(async (tx) => {
    const [order] = await tx.$queryRaw<{ id: string; status: string }[]>`
      SELECT o.id,o.status FROM "Order" o JOIN "DeliveryAttempt" a ON a."orderId"=o.id AND a."hubId"=o."hubId"
      JOIN "User" u ON u."hubId"=o."hubId" AND u.role='DISPATCHER'
      WHERE a.id=${attemptId} AND o."hubId"=${actor.hubId} AND u.id=${actor.userId} FOR UPDATE OF o,u`;
    if (!order) throw new DeliveryError(403, "FORBIDDEN");
    const attempt = await tx.deliveryAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      include: {
        resolution: { include: { destinationStop: { select: { shiftId: true } } } },
        stop: true,
      },
    });
    const prior = attempt.resolution;
    if (prior) {
      if (
        prior.decision === decision &&
        (decision === "REDISPATCH"
          ? prior.destinationStop?.shiftId === destinationId
          : prior.reason === note)
      )
        return prior;
      throw new DeliveryError(409, "This failure already has a different decision.");
    }
    const records = await tx.deliveryAttempt.findMany({
      where: { orderId: order.id },
      orderBy: [{ startedAt: "desc" }, { id: "desc" }],
      select: { id: true, state: true },
    });
    if (
      order.status !== "NEW" ||
      records[0]?.id !== attemptId ||
      attempt.state !== "FAILED" ||
      attempt.stop.releasedAt ||
      records.some((a) => a.state === "STARTED" || a.state === "ARRIVED")
    )
      throw new DeliveryError(409, "This failure is no longer awaiting resolution.");
    const target = decision === "REDISPATCH" ? String(destinationId) : attempt.shiftId;
    await tx.$queryRaw`SELECT id FROM "Shift" WHERE id IN (${target},${attempt.shiftId}) AND "hubId"=${actor.hubId} ORDER BY id FOR UPDATE`;
    let destinationStopId: string | null = null;
    if (decision === "REDISPATCH") {
      if (records.filter((a) => a.state === "FAILED").length >= maxFailedAttempts)
        throw new DeliveryError(409, "Three failed attempts require a closure decision.");
      const item = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        select: { weight_kg: true },
      });
      const [destination] = await eligibleDestinations(
        tx,
        actor.hubId,
        attempt.shiftId,
        item.weight_kg,
        target,
      );
      if (!destination || destination.version !== expectedVersion)
        throw new DeliveryError(409, "Destination changed or exceeds capacity. Refresh and choose again.");
    }
    const released = await tx.shiftStop.updateMany({
      where: { id: attempt.stopId, releasedAt: null, version: attempt.stop.version },
      data: { releasedAt: new Date(), version: { increment: 1 } },
    });
    if (!released.count) throw new DeliveryError(409, "The source assignment changed.");
    await tx.shift.update({ where: { id: attempt.shiftId }, data: { version: { increment: 1 } } });
    if (decision === "REDISPATCH") {
      const tail = await tx.shiftStop.aggregate({
        where: { shiftId: target, releasedAt: null },
        _max: { sequence: true },
      });
      const placed = await tx.shiftStop.create({
        data: { orderId: order.id, shiftId: target, sequence: (tail._max.sequence ?? 0) + 1 },
      });
      destinationStopId = placed.id;
      await tx.shift.update({ where: { id: target }, data: { version: { increment: 1 } } });
    }
    await tx.order.update({
      where: { id: order.id },
      data: { status: decision === "TERMINAL_CLOSE" ? "CLOSED" : "NEW", version: { increment: 1 } },
    });
    const resolution = await tx.failureResolution.create({
      data: {
        attemptId,
        dispatcherId: actor.userId,
        decision,
        destinationStopId,
        reason: decision === "TERMINAL_CLOSE" ? note : null,
      },
    });
    if (destinationStopId) {
      await recordAudit(tx, actor.userId, {
        action: "shift-reassignment", resourceType: "ShiftStop",
        resourceId: destinationStopId, hubId: attempt.hubId,
      });
    }
    return resolution;
  });
}

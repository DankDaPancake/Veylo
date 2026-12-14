import "server-only";
import { getPrisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { recordAudit } from "@/lib/audit/record";
import type { HubActor } from "@/lib/auth/require-hub-role";
import { hasNul } from "@/lib/orders/validation";
import {
  ShiftError,
  type DecimalLike,
  checkCapacity,
  normalizeDecimalString,
  objectBody,
  parseShiftInterval,
  rejectUnknown,
  requireNonEmptyId,
  requirePositiveVersion,
  sumWeightsKg,
  validateOrderIdList,
} from "./validation";
import { formatDecimalString, toAttemptDto, toIsoInstant, toRiderShiftResponse, toRiderStopDto } from "./dto";

type TxClient = Prisma.TransactionClient;

const ACTIVE_ATTEMPT_STATES = ["STARTED", "ARRIVED"] as const;

const RIDER_SELECT = {
  id: true,
  name: true,
  email: true,
  isActive: true,
  capacityKg: true,
  serviceArea: true,
} as const;

function formatRider(rider: {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  capacityKg: DecimalLike | null;
  serviceArea: string | null;
}) {
  return {
    id: rider.id,
    name: rider.name,
    email: rider.email,
    isActive: rider.isActive,
    capacityKg: rider.capacityKg !== null ? formatDecimalString(rider.capacityKg) : null,
    serviceArea: rider.serviceArea,
  };
}

async function lockOrders(tx: TxClient, orderIds: string[]) {
  const unique = [...new Set(orderIds)].sort();
  if (!unique.length) return;
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR UPDATE`;
}

async function lockUsers(tx: TxClient, userIds: string[]) {
  const unique = [...new Set(userIds)].sort();
  if (!unique.length) return;
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR UPDATE`;
}

async function lockShifts(tx: TxClient, shiftIds: string[]) {
  const unique = [...new Set(shiftIds)].sort();
  if (!unique.length) return;
  await tx.$queryRaw`SELECT id FROM "Shift" WHERE id IN (${Prisma.join(unique)}) ORDER BY id FOR UPDATE`;
}

async function resequenceLiveStops(tx: TxClient, shiftId: string, orderedStopIds: string[]) {
  if (!orderedStopIds.length) return;
  await tx.$executeRaw`UPDATE "ShiftStop" SET "sequence" = "sequence" + 100000 WHERE "shiftId" = ${shiftId} AND "releasedAt" IS NULL`;
  for (let index = 0; index < orderedStopIds.length; index += 1) {
    await tx.shiftStop.update({
      where: { id: orderedStopIds[index] },
      data: { sequence: index + 1 },
    });
  }
}

async function getOverlappingRiderIds(
  tx: TxClient,
  hubId: string,
  startsAt: Date,
  endsAt: Date,
  excludeShiftId?: string,
) {
  const existing = await tx.shift.findMany({
    where: {
      hubId,
      state: { in: ["PUBLISHED", "COMPLETED"] },
      ...(excludeShiftId ? { id: { not: excludeShiftId } } : {}),
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
    select: { riderId: true },
  });
  return new Set(existing.map((row) => row.riderId));
}

function rejectNulId(id: string) {
  if (!id || hasNul(id)) throw new ShiftError(404, "NOT_FOUND");
}

function summarizeOrder(order: {
  id: string;
  order_code: string;
  recipient_name: string;
  delivery_address: string;
  window_start: Date;
  window_end: Date;
  weight_kg: DecimalLike;
  priority: string;
  latitude: number | null;
  longitude: number | null;
  status: string;
  version: number;
}) {
  return {
    id: order.id,
    orderCode: order.order_code,
    recipientName: order.recipient_name,
    deliveryAddress: order.delivery_address,
    deliveryWindowStartsAt: toIsoInstant(order.window_start),
    deliveryWindowEndsAt: toIsoInstant(order.window_end),
    weightKg: formatDecimalString(order.weight_kg),
    priority: order.priority,
    coordinates: order.latitude !== null && order.longitude !== null
      ? { latitude: order.latitude, longitude: order.longitude }
      : null,
    status: order.status,
    version: order.version,
  };
}

export async function getPlanningContext(hubId: string, params: URLSearchParams) {
  const rawStart = params.get("startsAt");
  const rawEnd = params.get("endsAt");
  const excludeShiftId = params.get("excludeShiftId") || undefined;
  if (excludeShiftId && hasNul(excludeShiftId)) {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "excludeShiftId", message: "Invalid shift identifier" }]);
  }
  let window: { startsAt: Date; endsAt: Date } | null = null;
  if (rawStart || rawEnd) {
    window = parseShiftInterval(rawStart ?? "", rawEnd ?? "");
  }

  return getPrisma().$transaction(async (tx) => {
    const orders = await tx.order.findMany({
      where: {
        hubId,
        status: "NEW",
        stops: {
          none: {
            OR: [{ releasedAt: null }, { attempts: { some: {} } }],
          },
        },
      },
      orderBy: [{ window_start: "asc" }, { order_code: "asc" }],
    });

    const riders = await tx.user.findMany({
      where: { hubId, role: "RIDER" },
      select: RIDER_SELECT,
      orderBy: [{ name: "asc" }, { email: "asc" }],
    });

    const overlapping = window
      ? await getOverlappingRiderIds(tx, hubId, window.startsAt, window.endsAt, excludeShiftId)
      : new Set<string>();

    return {
      window: window ? { startsAt: toIsoInstant(window.startsAt), endsAt: toIsoInstant(window.endsAt) } : null,
      eligibleOrders: orders.map(summarizeOrder),
      riders: riders.map((rider) => {
        const base = formatRider(rider);
        const hasOverlap = overlapping.has(rider.id);
        return {
          ...base,
          hasOverlap,
          eligibleForWindow: base.isActive && base.capacityKg !== null && !hasOverlap,
        };
      }),
    };
  });
}

export async function listShifts(hubId: string) {
  const shifts = await getPrisma().shift.findMany({
    where: { hubId },
    include: {
      rider: { select: RIDER_SELECT },
      stops: {
        where: { releasedAt: null },
        orderBy: { sequence: "asc" },
        include: {
          order: true,
          attempts: {
            where: { state: { in: [...ACTIVE_ATTEMPT_STATES] } },
            take: 1,
          },
        },
      },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });

  return {
    shifts: shifts.map((shift) => {
      const weights = shift.stops.map((stop) => stop.order.weight_kg);
      const activeAttemptCount = shift.stops.filter((stop) => stop.attempts.length > 0).length;
      return {
        id: shift.id,
        hubId: shift.hubId,
        riderId: shift.riderId,
        rider: formatRider(shift.rider),
        state: shift.state,
        startsAt: toIsoInstant(shift.startsAt),
        endsAt: toIsoInstant(shift.endsAt),
        capacityKg: formatDecimalString(shift.capacityKg),
        totalWeightKg: sumWeightsKg(weights),
        stopCount: shift.stops.length,
        activeAttemptCount,
        version: shift.version,
        publishedAt: shift.publishedAt ? toIsoInstant(shift.publishedAt) : null,
      };
    }),
  };
}

async function buildShiftDetail(tx: TxClient, hubId: string, shiftId: string) {
  const shift = await tx.shift.findFirst({
    where: { id: shiftId, hubId },
    include: {
      rider: { select: RIDER_SELECT },
      stops: {
        where: { releasedAt: null },
        orderBy: { sequence: "asc" },
        include: {
          order: true,
          attempts: {
            orderBy: [{ startedAt: "desc" }, { id: "desc" }],
            include: { proof: { select: { mediaType: true } } },
          },
        },
      },
    },
  });
  if (!shift) throw new ShiftError(404, "NOT_FOUND");

  const weights = shift.stops.map((stop) => stop.order.weight_kg);
  const totalWeightKg = sumWeightsKg(weights);

  const isPublished = shift.state === "PUBLISHED";
  const allRiders = isPublished
    ? await tx.user.findMany({
        where: { hubId, role: "RIDER" },
        select: RIDER_SELECT,
        orderBy: [{ name: "asc" }, { email: "asc" }],
      })
    : [];
  const overlapping = isPublished
    ? await getOverlappingRiderIds(tx, hubId, shift.startsAt, shift.endsAt, shift.id)
    : new Set<string>();

  const otherPublishedShifts = isPublished
    ? await tx.shift.findMany({
        where: { hubId, state: "PUBLISHED", id: { not: shift.id } },
        include: {
          rider: { select: { id: true, name: true } },
          stops: { where: { releasedAt: null }, include: { order: { select: { weight_kg: true } } } },
        },
        orderBy: { startsAt: "asc" },
      })
    : [];

  return {
    shift: {
      id: shift.id,
      hubId: shift.hubId,
      riderId: shift.riderId,
      rider: formatRider(shift.rider),
      state: shift.state,
      startsAt: toIsoInstant(shift.startsAt),
      endsAt: toIsoInstant(shift.endsAt),
      capacityKg: formatDecimalString(shift.capacityKg),
      totalWeightKg,
      version: shift.version,
      publishedAt: shift.publishedAt ? toIsoInstant(shift.publishedAt) : null,
      hasActiveAttempt: shift.stops.some((stop) =>
        stop.attempts.some((att) => att.state === "STARTED" || att.state === "ARRIVED"),
      ),
    },
    stops: shift.stops.map((stop) => {
      const activeAttempt = stop.attempts.find((att) => att.state === "STARTED" || att.state === "ARRIVED") ?? null;
      return {
        id: stop.id,
        shiftId: stop.shiftId,
        orderId: stop.orderId,
        sequence: stop.sequence,
        version: stop.version,
        hasAnyAttempt: stop.attempts.length > 0,
        activeAttempt: toAttemptDto(activeAttempt),
        order: summarizeOrder(stop.order),
      };
    }),
    replacementRiders: allRiders
      .filter((rider) => rider.id !== shift.riderId)
      .map((rider) => {
        const base = formatRider(rider);
        const capCheck = checkCapacity(weights, base.capacityKg);
        const hasOverlap = overlapping.has(rider.id);
        return {
          ...base,
          hasOverlap,
          fitsCurrentLoad: capCheck.ok,
          eligible: base.isActive && base.capacityKg !== null && !hasOverlap && capCheck.ok,
        };
      }),
    transferDestinations: otherPublishedShifts.map((dest) => {
      const destTotal = sumWeightsKg(dest.stops.map((s) => s.order.weight_kg));
      return {
        id: dest.id,
        version: dest.version,
        riderId: dest.riderId,
        riderName: dest.rider.name,
        startsAt: toIsoInstant(dest.startsAt),
        endsAt: toIsoInstant(dest.endsAt),
        capacityKg: formatDecimalString(dest.capacityKg),
        totalWeightKg: destTotal,
        stopCount: dest.stops.length,
      };
    }),
  };
}

export async function getShift(hubId: string, shiftId: string) {
  rejectNulId(shiftId);
  return getPrisma().$transaction((tx) => buildShiftDetail(tx, hubId, shiftId));
}

async function validateRiderForWindow(
  tx: TxClient,
  hubId: string,
  riderId: string,
  startsAt: Date,
  endsAt: Date,
  excludeShiftId?: string,
) {
  const rider = await tx.user.findFirst({
    where: { id: riderId, hubId, role: "RIDER" },
    select: { id: true, isActive: true, capacityKg: true },
  });
  if (!rider) {
    throw new ShiftError(400, "RIDER_UNAVAILABLE", [{ field: "riderId", message: "Selected rider is not in this hub" }]);
  }
  if (!rider.isActive) {
    throw new ShiftError(400, "RIDER_UNAVAILABLE", [{ field: "riderId", message: "Selected rider is inactive" }]);
  }
  if (rider.capacityKg === null || Number(normalizeDecimalString(rider.capacityKg)) <= 0) {
    throw new ShiftError(400, "RIDER_UNAVAILABLE", [{ field: "riderId", message: "Selected rider has no configured positive capacity" }]);
  }
  const overlapping = await getOverlappingRiderIds(tx, hubId, startsAt, endsAt, excludeShiftId);
  if (overlapping.has(rider.id)) {
    throw new ShiftError(409, "RIDER_OVERLAP", [{ field: "riderId", message: "Selected rider already has an overlapping shift in this window" }]);
  }
  return rider;
}

export async function createShift(hubId: string, value: unknown) {
  const body = objectBody(value);
  rejectUnknown(body, ["startsAt", "endsAt", "riderId", "orderIds", "publish"]);
  const { startsAt, endsAt } = parseShiftInterval(body.startsAt, body.endsAt);
  const riderId = requireNonEmptyId(body.riderId, "riderId", "Select an available rider");
  const publish = body.publish === true;
  if (body.publish !== undefined && typeof body.publish !== "boolean") {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "publish", message: "publish must be a boolean" }]);
  }
  const orderIds = validateOrderIdList(body.orderIds ?? [], !publish);

  return getPrisma().$transaction(async (tx) => {
    await lockOrders(tx, orderIds);
    await lockUsers(tx, [riderId]);
    const rider = await validateRiderForWindow(tx, hubId, riderId, startsAt, endsAt);

    const orders = orderIds.length
      ? await tx.order.findMany({
          where: { id: { in: orderIds }, hubId, status: "NEW" },
          include: {
            stops: {
              select: {
                id: true,
                releasedAt: true,
                attempts: { select: { id: true }, take: 1 },
              },
            },
          },
        })
      : [];

    if (orders.length !== orderIds.length) {
      throw new ShiftError(409, "ORDER_INELIGIBLE", [{ field: "orderIds", message: "One or more orders are unavailable or outside this hub" }]);
    }
    for (const order of orders) {
      if (order.stops.some((stop) => stop.releasedAt === null || stop.attempts.length > 0)) {
        throw new ShiftError(409, "ORDER_INELIGIBLE", [{ field: "orderIds", message: `Order ${order.order_code} is already assigned or has attempt history` }]);
      }
    }

    const byId = new Map(orders.map((order) => [order.id, order]));
    const weights = orderIds.map((id) => byId.get(id)!.weight_kg);
    const capCheck = checkCapacity(weights, rider.capacityKg!);
    if (publish && !capCheck.ok) {
      throw new ShiftError(400, "CAPACITY_EXCEEDED", [{
        field: "orderIds",
        message: `Selected weight (${capCheck.totalKg} kg) exceeds rider capacity (${capCheck.capacityKg} kg) by ${capCheck.excessKg} kg`,
      }]);
    }

    const created = await tx.shift.create({
      data: {
        hubId,
        riderId,
        state: publish ? "PUBLISHED" : "DRAFT",
        startsAt,
        endsAt,
        capacityKg: rider.capacityKg!,
        publishedAt: publish ? new Date() : null,
      },
    });

    for (let index = 0; index < orderIds.length; index += 1) {
      await tx.shiftStop.create({
        data: {
          shiftId: created.id,
          orderId: orderIds[index],
          sequence: index + 1,
        },
      });
    }
    return buildShiftDetail(tx, hubId, created.id);
  });
}

export async function updateDraftShift(hubId: string, shiftId: string, value: unknown) {
  rejectNulId(shiftId);
  const body = objectBody(value);
  rejectUnknown(body, ["version", "startsAt", "endsAt", "riderId", "orderIds"]);
  const version = requirePositiveVersion(body.version);
  const requestedOrderIds = body.orderIds !== undefined ? validateOrderIdList(body.orderIds, true) : undefined;
  const requestedRiderId = body.riderId !== undefined
    ? requireNonEmptyId(body.riderId, "riderId", "Select an available rider")
    : undefined;

  return getPrisma().$transaction(async (tx) => {
    const existing = await tx.shift.findFirst({
      where: { id: shiftId, hubId },
      include: { stops: { where: { releasedAt: null }, orderBy: { sequence: "asc" } } },
    });
    if (!existing) throw new ShiftError(404, "NOT_FOUND");

    const allOrderIds = [...new Set([...existing.stops.map((s) => s.orderId), ...(requestedOrderIds ?? [])])];
    await lockOrders(tx, allOrderIds);
    await lockUsers(tx, requestedRiderId ? [existing.riderId, requestedRiderId] : [existing.riderId]);
    await lockShifts(tx, [shiftId]);

    const current = await tx.shift.findFirstOrThrow({
      where: { id: shiftId, hubId },
      include: { stops: { where: { releasedAt: null }, orderBy: { sequence: "asc" } } },
    });
    if (current.state !== "DRAFT") throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "state", message: "Only draft shifts can be edited here" }]);
    if (current.version !== version) throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "version", message: "Shift changed concurrently; reload latest state" }]);

    const interval = body.startsAt !== undefined || body.endsAt !== undefined
      ? parseShiftInterval(body.startsAt ?? toIsoInstant(current.startsAt), body.endsAt ?? toIsoInstant(current.endsAt))
      : { startsAt: current.startsAt, endsAt: current.endsAt };

    const nextRiderId = requestedRiderId ?? current.riderId;
    const rider = await validateRiderForWindow(tx, hubId, nextRiderId, interval.startsAt, interval.endsAt, shiftId);

    if (requestedOrderIds !== undefined) {
      const orders = requestedOrderIds.length
        ? await tx.order.findMany({
            where: { id: { in: requestedOrderIds }, hubId, status: "NEW" },
            include: {
              stops: {
                select: {
                  id: true,
                  shiftId: true,
                  releasedAt: true,
                  attempts: { select: { id: true }, take: 1 },
                },
              },
            },
          })
        : [];
      if (orders.length !== requestedOrderIds.length) {
        throw new ShiftError(409, "ORDER_INELIGIBLE", [{ field: "orderIds", message: "One or more orders are unavailable or outside this hub" }]);
      }
      for (const order of orders) {
        const assignedElsewhere = order.stops.some((stop) => stop.releasedAt === null && stop.shiftId !== shiftId);
        const hasAttemptHistory = order.stops.some((stop) => stop.attempts.length > 0);
        if (assignedElsewhere || hasAttemptHistory) {
          throw new ShiftError(409, "ORDER_INELIGIBLE", [{ field: "orderIds", message: `Order ${order.order_code} is already assigned or has attempt history` }]);
        }
      }

      const existingStopByOrder = new Map(current.stops.map((stop) => [stop.orderId, stop]));
      const keepSet = new Set(requestedOrderIds);
      const now = new Date();

      for (const stop of current.stops) {
        if (!keepSet.has(stop.orderId)) {
          await tx.shiftStop.update({
            where: { id: stop.id },
            data: { releasedAt: now, version: { increment: 1 } },
          });
        }
      }

      await tx.$executeRaw`UPDATE "ShiftStop" SET "sequence" = "sequence" + 100000 WHERE "shiftId" = ${shiftId} AND "releasedAt" IS NULL`;

      for (let index = 0; index < requestedOrderIds.length; index += 1) {
        const orderId = requestedOrderIds[index];
        const kept = existingStopByOrder.get(orderId);
        if (kept) {
          await tx.shiftStop.update({
            where: { id: kept.id },
            data: { sequence: index + 1, version: { increment: 1 } },
          });
        } else {
          await tx.shiftStop.create({
            data: { shiftId, orderId, sequence: index + 1 },
          });
        }
      }
    }

    await tx.shift.update({
      where: { id: shiftId },
      data: {
        startsAt: interval.startsAt,
        endsAt: interval.endsAt,
        riderId: nextRiderId,
        capacityKg: rider.capacityKg!,
        version: { increment: 1 },
      },
    });

    return buildShiftDetail(tx, hubId, shiftId);
  });
}

export async function publishShift(hubId: string, shiftId: string, value: unknown) {
  rejectNulId(shiftId);
  const body = objectBody(value);
  rejectUnknown(body, ["version"]);
  const version = requirePositiveVersion(body.version);

  return getPrisma().$transaction(async (tx) => {
    const existing = await tx.shift.findFirst({
      where: { id: shiftId, hubId },
      include: { stops: { where: { releasedAt: null }, orderBy: { sequence: "asc" } } },
    });
    if (!existing) throw new ShiftError(404, "NOT_FOUND");

    await lockOrders(tx, existing.stops.map((stop) => stop.orderId));
    await lockUsers(tx, [existing.riderId]);
    await lockShifts(tx, [shiftId]);

    const current = await tx.shift.findFirstOrThrow({
      where: { id: shiftId, hubId },
      include: {
        stops: {
          where: { releasedAt: null },
          orderBy: { sequence: "asc" },
          include: {
            redispatch: { select: { attemptId: true } },
            order: {
              include: {
                stops: {
                  where: { attempts: { some: {} } },
                  select: { id: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    if (current.state !== "DRAFT" || current.version !== version) {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "version", message: "Shift changed concurrently; reload latest state" }]);
    }
    if (current.stops.length === 0) {
      throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "orderIds", message: "Select at least one order before publishing" }]);
    }

    for (const stop of current.stops) {
      if (stop.order.hubId !== hubId || stop.order.status !== "NEW" || (stop.order.stops.length > 0 && !stop.redispatch)) {
        throw new ShiftError(409, "ORDER_INELIGIBLE", [{ field: "orderIds", message: `Order ${stop.order.order_code} is no longer eligible` }]);
      }
    }

    const rider = await validateRiderForWindow(tx, hubId, current.riderId, current.startsAt, current.endsAt, shiftId);
    const capCheck = checkCapacity(
      current.stops.map((stop) => stop.order.weight_kg),
      rider.capacityKg!,
    );
    if (!capCheck.ok) {
      throw new ShiftError(400, "CAPACITY_EXCEEDED", [{
        field: "orderIds",
        message: `Selected weight (${capCheck.totalKg} kg) exceeds rider capacity (${capCheck.capacityKg} kg) by ${capCheck.excessKg} kg`,
      }]);
    }

    await tx.shift.update({
      where: { id: shiftId },
      data: {
        state: "PUBLISHED",
        publishedAt: new Date(),
        capacityKg: rider.capacityKg!,
        version: { increment: 1 },
      },
    });

    return buildShiftDetail(tx, hubId, shiftId);
  });
}

export async function replaceShiftRider({ hubId, userId }: HubActor, shiftId: string, value: unknown) {
  rejectNulId(shiftId);
  const body = objectBody(value);
  rejectUnknown(body, ["version", "riderId"]);
  const version = requirePositiveVersion(body.version);
  const riderId = requireNonEmptyId(body.riderId, "riderId", "Select a replacement rider");

  return getPrisma().$transaction(async (tx) => {
    const existing = await tx.shift.findFirst({
      where: { id: shiftId, hubId },
      include: { stops: { where: { releasedAt: null }, select: { id: true, orderId: true } } },
    });
    if (!existing) throw new ShiftError(404, "NOT_FOUND");

    await lockOrders(tx, existing.stops.map((stop) => stop.orderId));
    await lockUsers(tx, [userId, existing.riderId, riderId]);
    await lockShifts(tx, [shiftId]);

    const current = await tx.shift.findFirstOrThrow({
      where: { id: shiftId, hubId },
      include: {
        stops: {
          where: { releasedAt: null },
          include: {
            order: {
              include: {
                stops: {
                  where: { attempts: { some: { state: { in: [...ACTIVE_ATTEMPT_STATES] } } } },
                  select: { id: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    if (current.state === "COMPLETED") throw new ShiftError(409, "SHIFT_READ_ONLY", [{ field: "state", message: "Completed shifts are read-only" }]);
    if (current.state !== "PUBLISHED" || current.version !== version) {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "version", message: "Shift changed concurrently; reload before retrying" }]);
    }
    if (current.stops.some((stop) => stop.order.stops.length > 0)) {
      throw new ShiftError(409, "ACTIVE_ATTEMPT_LOCK", [{ field: "riderId", message: "Cannot replace rider while a stop has an active delivery attempt" }]);
    }
    if (riderId === current.riderId) {
      throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "riderId", message: "Choose a different replacement rider" }]);
    }

    const rider = await validateRiderForWindow(tx, hubId, riderId, current.startsAt, current.endsAt, shiftId);
    const capCheck = checkCapacity(
      current.stops.map((stop) => stop.order.weight_kg),
      rider.capacityKg!,
    );
    if (!capCheck.ok) {
      throw new ShiftError(400, "CAPACITY_EXCEEDED", [{
        field: "riderId",
        message: `Shift workload (${capCheck.totalKg} kg) exceeds replacement rider capacity (${capCheck.capacityKg} kg)`,
      }]);
    }

    await tx.shift.update({
      where: { id: shiftId },
      data: {
        riderId,
        capacityKg: rider.capacityKg!,
        version: { increment: 1 },
      },
    });

    await recordAudit(tx, userId, {
      action: "shift-reassignment", resourceType: "Shift", resourceId: current.id, hubId: current.hubId,
    });

    return buildShiftDetail(tx, hubId, shiftId);
  });
}

export async function transferShiftStop({ hubId, userId }: HubActor, sourceShiftId: string, stopId: string, value: unknown) {
  rejectNulId(sourceShiftId);
  rejectNulId(stopId);
  const body = objectBody(value);
  rejectUnknown(body, ["destinationShiftId", "expectedSourceVersion", "expectedDestinationVersion"]);
  const destinationShiftId = requireNonEmptyId(body.destinationShiftId, "destinationShiftId", "Select a destination shift");
  const expectedSourceVersion = requirePositiveVersion(body.expectedSourceVersion, "expectedSourceVersion");
  const expectedDestinationVersion = requirePositiveVersion(body.expectedDestinationVersion, "expectedDestinationVersion");

  if (destinationShiftId === sourceShiftId) {
    throw new ShiftError(400, "VALIDATION_ERROR", [{ field: "destinationShiftId", message: "Destination shift must differ from source shift" }]);
  }

  return getPrisma().$transaction(async (tx) => {
    const preSource = await tx.shift.findFirst({ where: { id: sourceShiftId, hubId }, select: { id: true } });
    const preDest = await tx.shift.findFirst({ where: { id: destinationShiftId, hubId }, select: { id: true } });
    if (!preSource || !preDest) throw new ShiftError(404, "NOT_FOUND");

    const preStop = await tx.shiftStop.findFirst({
      where: { id: stopId, shiftId: sourceShiftId },
      select: { id: true, orderId: true },
    });
    if (!preStop) throw new ShiftError(404, "NOT_FOUND");

    await lockOrders(tx, [preStop.orderId]);
    await lockUsers(tx, [userId]);
    await lockShifts(tx, [sourceShiftId, destinationShiftId]);

    const source = await tx.shift.findFirstOrThrow({
      where: { id: sourceShiftId, hubId },
      include: { stops: { where: { releasedAt: null }, orderBy: { sequence: "asc" } } },
    });
    const destination = await tx.shift.findFirstOrThrow({
      where: { id: destinationShiftId, hubId },
      include: {
        stops: {
          where: { releasedAt: null },
          orderBy: { sequence: "asc" },
          include: { order: { select: { weight_kg: true } } },
        },
      },
    });

    if (source.state === "COMPLETED" || destination.state === "COMPLETED") {
      throw new ShiftError(409, "SHIFT_READ_ONLY", [{ field: "state", message: "Completed shifts are read-only" }]);
    }
    if (source.state !== "PUBLISHED" || destination.state !== "PUBLISHED") {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "state", message: "Both source and destination shifts must be published" }]);
    }
    if (source.version !== expectedSourceVersion || destination.version !== expectedDestinationVersion) {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "version", message: "Source or destination shift changed concurrently; reload both shifts" }]);
    }

    const stop = await tx.shiftStop.findFirst({
      where: { id: stopId, shiftId: sourceShiftId, releasedAt: null },
      include: {
        attempts: { select: { id: true }, take: 1 },
        order: {
          include: {
            stops: {
              where: { attempts: { some: { state: { in: [...ACTIVE_ATTEMPT_STATES] } } } },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    });
    if (!stop) {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "stopId", message: "Stop is no longer active on source shift; reload shift" }]);
    }
    if (stop.attempts.length > 0 || stop.order.stops.length > 0) {
      throw new ShiftError(409, "ACTIVE_ATTEMPT_LOCK", [{ field: "stopId", message: "Stop with an active or recorded delivery attempt cannot be transferred" }]);
    }
    if (stop.order.status !== "NEW") {
      throw new ShiftError(409, "ORDER_INELIGIBLE", [{ field: "stopId", message: "Cancelled orders cannot be transferred" }]);
    }

    const destWeights = [
      ...destination.stops.map((s) => s.order.weight_kg),
      stop.order.weight_kg,
    ];
    const capCheck = checkCapacity(destWeights, destination.capacityKg);
    if (!capCheck.ok) {
      throw new ShiftError(400, "CAPACITY_EXCEEDED", [{
        field: "destinationShiftId",
        message: `Destination shift would reach ${capCheck.totalKg} kg, exceeding capacity (${capCheck.capacityKg} kg) by ${capCheck.excessKg} kg`,
      }]);
    }

    const now = new Date();
    await tx.shiftStop.update({
      where: { id: stop.id },
      data: { releasedAt: now, version: { increment: 1 } },
    });

    const remainingSourceStopIds = source.stops.filter((s) => s.id !== stop.id).map((s) => s.id);
    await resequenceLiveStops(tx, sourceShiftId, remainingSourceStopIds);

    const newStop = await tx.shiftStop.create({
      data: {
        shiftId: destinationShiftId,
        orderId: stop.orderId,
        sequence: destination.stops.length + 1,
      },
    });

    await tx.shift.update({ where: { id: sourceShiftId }, data: { version: { increment: 1 } } });
    await tx.shift.update({ where: { id: destinationShiftId }, data: { version: { increment: 1 } } });
    await recordAudit(tx, userId, {
      action: "shift-reassignment", resourceType: "ShiftStop", resourceId: newStop.id, hubId: destination.hubId,
    });

    const sourceDetail = await buildShiftDetail(tx, hubId, sourceShiftId);
    const destinationDetail = await buildShiftDetail(tx, hubId, destinationShiftId);
    return {
      transferredStopId: newStop.id,
      source: sourceDetail,
      destination: destinationDetail,
    };
  });
}

export async function removeShiftStop(hubId: string, shiftId: string, stopId: string, value: unknown) {
  rejectNulId(shiftId);
  rejectNulId(stopId);
  const body = objectBody(value);
  rejectUnknown(body, ["version"]);
  const version = requirePositiveVersion(body.version);

  return getPrisma().$transaction(async (tx) => {
    const preShift = await tx.shift.findFirst({ where: { id: shiftId, hubId }, select: { id: true } });
    const preStop = await tx.shiftStop.findFirst({ where: { id: stopId, shiftId }, select: { id: true, orderId: true } });
    if (!preShift || !preStop) throw new ShiftError(404, "NOT_FOUND");

    await lockOrders(tx, [preStop.orderId]);
    await lockShifts(tx, [shiftId]);

    const current = await tx.shift.findFirstOrThrow({
      where: { id: shiftId, hubId },
      include: { stops: { where: { releasedAt: null }, orderBy: { sequence: "asc" } } },
    });
    if (current.state === "COMPLETED") throw new ShiftError(409, "SHIFT_READ_ONLY", [{ field: "state", message: "Completed shifts are read-only" }]);
    if (current.state !== "PUBLISHED" || current.version !== version) {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "version", message: "Shift changed concurrently; reload before retrying" }]);
    }

    const stop = await tx.shiftStop.findFirst({
      where: { id: stopId, shiftId, releasedAt: null },
      include: {
        attempts: { select: { id: true }, take: 1 },
        order: {
          include: {
            stops: {
              where: { attempts: { some: { state: { in: [...ACTIVE_ATTEMPT_STATES] } } } },
              select: { id: true },
              take: 1,
            },
          },
        },
      },
    });
    if (!stop) {
      throw new ShiftError(409, "SHIFT_CONFLICT", [{ field: "stopId", message: "Stop is no longer active on this shift" }]);
    }
    if (stop.attempts.length > 0 || stop.order.stops.length > 0) {
      throw new ShiftError(409, "ACTIVE_ATTEMPT_LOCK", [{ field: "stopId", message: "Stop with an active or recorded delivery attempt cannot be removed" }]);
    }

    await tx.shiftStop.update({
      where: { id: stop.id },
      data: { releasedAt: new Date(), version: { increment: 1 } },
    });

    const remainingIds = current.stops.filter((s) => s.id !== stop.id).map((s) => s.id);
    await resequenceLiveStops(tx, shiftId, remainingIds);

    await tx.shift.update({
      where: { id: shiftId },
      data: { version: { increment: 1 } },
    });

    return buildShiftDetail(tx, hubId, shiftId);
  });
}

export async function getRiderPublishedShift(riderId: string, hubId: string, shiftId?: string) {
  if (shiftId && hasNul(shiftId)) return toRiderShiftResponse(null, []);

  const publishedShifts = await getPrisma().shift.findMany({
    where: {
      hubId,
      riderId,
      state: "PUBLISHED",
    },
    orderBy: [{ startsAt: "asc" }, { publishedAt: "asc" }],
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      capacityKg: true,
      version: true,
      _count: {
        select: {
          stops: { where: { releasedAt: null } },
        },
      },
    },
  });

  if (publishedShifts.length === 0) return toRiderShiftResponse(null, []);
  if (shiftId && !publishedShifts.some((item) => item.id === shiftId)) {
    return toRiderShiftResponse(null, []);
  }

  const targetShiftId = shiftId ?? publishedShifts[0].id;
  const shift = await getPrisma().shift.findFirst({
    where: {
      id: targetShiftId,
      hubId,
      riderId,
      state: "PUBLISHED",
    },
    include: {
      stops: {
        where: { releasedAt: null },
        orderBy: { sequence: "asc" },
        include: {
          order: true,
          attempts: {
            orderBy: [{ startedAt: "desc" }, { id: "desc" }],
            include: { proof: { select: { mediaType: true } } },
          },
        },
      },
    },
  });

  if (!shift) return toRiderShiftResponse(null, []);
  return toRiderShiftResponse(
    shift,
    shift.stops.map((stop) => {
      const activeAttempt = stop.attempts.find((att) => att.state === "STARTED" || att.state === "ARRIVED") ?? null;
      const hasBlockingOutcome = stop.attempts.some((att) => att.state === "FAILED" || att.state === "SUCCESSFUL");
      return {
        ...stop,
        eligible: stop.order.status === "NEW" && !hasBlockingOutcome,
        activeAttempt,
      };
    }),
    publishedShifts.map((item) => ({
      id: item.id,
      startsAt: toIsoInstant(item.startsAt),
      endsAt: toIsoInstant(item.endsAt),
      capacityKg: formatDecimalString(item.capacityKg),
      version: item.version,
      stopCount: item._count.stops,
    })),
  );
}

export async function getRiderStop(riderId: string, hubId: string, stopId: string) {
  if (!stopId || hasNul(stopId)) throw new ShiftError(403, "FORBIDDEN");
  const stop = await getPrisma().shiftStop.findFirst({
    where: {
      id: stopId,
      releasedAt: null,
      shift: {
        hubId,
        riderId,
        state: "PUBLISHED",
      },
    },
    include: {
      order: true,
      attempts: {
        orderBy: [{ startedAt: "desc" }, { id: "desc" }],
        include: { proof: { select: { mediaType: true } } },
      },
    },
  });
  if (!stop) throw new ShiftError(403, "FORBIDDEN");
  const activeAttempt = stop.attempts.find((att) => att.state === "STARTED" || att.state === "ARRIVED") ?? null;
  const hasBlockingOutcome = stop.attempts.some((att) => att.state === "FAILED" || att.state === "SUCCESSFUL");
  return {
    stop: toRiderStopDto({
      ...stop,
      eligible: stop.order.status === "NEW" && !hasBlockingOutcome,
      activeAttempt,
    }),
  };
}

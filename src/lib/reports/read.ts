import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { HubActor } from "@/lib/auth/require-hub-role";
import { getPrisma } from "@/lib/db";
import type { ReportWindow } from "./filters";
import { summarizeReport, type ReportAttempt } from "./metrics";

const attemptEvents = {
  state: true, startedAt: true, finishedAt: true,
} satisfies Prisma.DeliveryAttemptSelect;

const attemptDetails = {
  ...attemptEvents,
  id: true, orderId: true, shiftId: true, riderId: true, failureReason: true,
  rider: { select: { name: true } },
  resolution: { select: { decision: true, decidedAt: true } },
} satisfies Prisma.DeliveryAttemptSelect;

export function readShiftRiderReport(actor: HubActor, window: ReportWindow | null) {
  const { userId, hubId } = actor;
  return getPrisma().$transaction(async tx => {
    const observedAt = new Date();
    const user = await tx.user.findFirst({
      where: { id: userId, hubId, role: "DISPATCHER", isActive: true },
      select: { hub: { select: { name: true } } },
    });
    if (!user?.hub) return { status: "forbidden" } as const;

    const shiftScope = { hubId, state: { not: "DRAFT" } } satisfies Prisma.ShiftWhereInput;
    const shifts = await tx.shift.findMany({
      where: shiftScope,
      select: { id: true, startsAt: true, endsAt: true, rider: { select: { name: true } } },
      orderBy: [{ startsAt: "desc" }, { id: "asc" }],
    });
    const riders = await tx.user.findMany({
      where: { hubId, role: "RIDER" },
      select: { id: true, name: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    });
    const options = { hub: user.hub.name, shifts, riders };
    if (!window) return { status: "ok", options, report: null } as const;

    const { start, end, shiftId, riderId } = window;
    if ((shiftId && !shifts.some(shift => shift.id === shiftId)) ||
      (riderId && !riders.some(rider => rider.id === riderId))) {
      return { status: "forbidden" } as const;
    }

    const within = { gte: start, lt: end };
    const hubAttempts = {
      hubId, stop: { shift: shiftScope, order: { hubId } },
    } satisfies Prisma.DeliveryAttemptWhereInput;
    const scopedAttempts = await tx.deliveryAttempt.findMany({
      where: {
        ...hubAttempts, shiftId, riderId,
        OR: [{ startedAt: within }, { finishedAt: within }],
      },
      select: attemptDetails,
    });
    const orderIds = [...new Set(scopedAttempts.filter(attempt =>
      attempt.startedAt >= start && attempt.startedAt < end).map(attempt => attempt.orderId))];

    const orderHistory: ReportAttempt[] = [];
    // Reconstruct prior starts and later retries for the selected orders inside the same hub.
    for (let offset = 0; offset < orderIds.length; offset += 1000) {
      const batch = await tx.deliveryAttempt.findMany({
        where: {
          ...hubAttempts,
          orderId: { in: orderIds.slice(offset, offset + 1000) },
          OR: [
            { startedAt: { lt: end } },
            { finishedAt: { lt: end } },
            { resolution: { decision: "TERMINAL_CLOSE", decidedAt: { lt: end } } },
          ],
        },
        select: attemptDetails,
      });
      orderHistory.push(...batch.map(({ rider, ...attempt }) => ({ ...attempt, riderName: rider.name })));
    }

    const reportingShifts = await tx.shift.findMany({
      where: {
        ...shiftScope, id: shiftId, riderId,
        startsAt: { lt: end }, endsAt: { gt: start },
        OR: [{ publishedAt: { lt: end } }, { publishedAt: null }],
      },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      select: {
        id: true, startsAt: true, endsAt: true, rider: { select: { name: true } },
        stops: {
          where: { order: { hubId } },
          select: {
            id: true, orderId: true, releasedAt: true,
            order: { select: { createdAt: true } },
            redispatch: {
              select: { decidedAt: true, attempt: { select: { hubId: true, orderId: true } } },
            },
            attempts: { where: { hubId }, select: attemptEvents },
          },
        },
      },
    });

    return {
      status: "ok",
      options,
      report: summarizeReport({
        window,
        observedAt,
        scopedAttempts: scopedAttempts.map(({ rider, ...attempt }) => ({ ...attempt, riderName: rider.name })),
        orderHistory,
        shifts: reportingShifts.map(({ rider, stops, ...shift }) => ({
          ...shift,
          riderName: rider.name,
          stops: stops.map(({ order, orderId, redispatch, ...stop }) => ({
            ...stop,
            orderCreatedAt: order.createdAt,
            assignedAt: redispatch?.attempt.hubId === hubId && redispatch.attempt.orderId === orderId
              ? redispatch.decidedAt : null,
          })),
        })),
      }),
    } as const;
  }, { isolationLevel: "RepeatableRead" });
}
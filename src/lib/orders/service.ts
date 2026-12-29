import "server-only";
import { getPrisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { OrderError, editableFields, hasNul, localInput, objectBody, parseListQuery, rejectUnknown, requireVersion, validateOrder } from "./validation";
import { analyzeOrdersCsv, parseOrdersCsv } from "./csv";

function duplicate(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

export async function createOrder(hubId: string, body: unknown) {
  const data = validateOrder(body);
  try { return await getPrisma().order.create({ data: { ...data, hubId } }); }
  catch (error) {
    if (duplicate(error)) throw new OrderError(409, "DUPLICATE_ORDER_CODE", [{ field: "order_code", message: `Code ${data.order_code} already exists in this hub` }]);
    throw error;
  }
}

export async function listOrders(hubId: string, params: URLSearchParams) {
  const query = parseListQuery(params);
  const literal = query.q.replace(/[\\%_]/g, "\\$&");
  const where: Prisma.OrderWhereInput = {
    hubId, status: query.status,
    window_start: { gte: query.from, lt: query.until },
    ...(literal ? { OR: ["order_code", "recipient_name", "recipient_phone"].map((field) => ({ [field]: { contains: literal, mode: "insensitive" } })) } : {}),
  };
  return getPrisma().$transaction(async (tx) => {
    const total = await tx.order.count({ where });
    const page = query.page > Math.max(1, Math.ceil(total / 20)) ? 1 : query.page;
    const orders = await tx.order.findMany({ where, orderBy: [{ window_start: "asc" }, { order_code: "asc" }], skip: (page - 1) * 20, take: 20 });
    return { orders, total, page, pageSize: 20 };
  }, { isolationLevel: "RepeatableRead" });
}

function rejectNulId(id: string) {
  if (hasNul(id)) throw new OrderError(404, "NOT_FOUND");
}

export async function getOrder(hubId: string, id: string) {
  rejectNulId(id);
  const order = await getPrisma().order.findFirst({ where: { id, hubId } });
  if (!order) throw new OrderError(404, "NOT_FOUND");
  const attempted = await getPrisma().deliveryAttempt.findFirst({where:{orderId:id,hubId},select:{id:true}});
  return { ...order, hasAttemptHistory: Boolean(attempted) };
}

async function lockForIntake(tx: Prisma.TransactionClient, id: string, hubId: string) {
  const rows = await tx.$queryRaw<{id:string}[]>`SELECT id FROM "Order" WHERE id=${id} AND "hubId"=${hubId} FOR UPDATE`;
  if (!rows.length) throw new OrderError(404, "NOT_FOUND");
  if (await tx.deliveryAttempt.findFirst({where:{orderId:id},select:{id:true}})) throw new OrderError(409, "ORDER_CONFLICT");
}

export async function editOrder(hubId: string, id: string, value: unknown) {
  const body = objectBody(value);
  rejectUnknown(body, [...editableFields, "version"]);
  const { version: rawVersion, ...changes } = body;
  const version = requireVersion(rawVersion);
  rejectNulId(id);
  return getPrisma().$transaction(async (tx) => {
    await lockForIntake(tx,id,hubId);
    const saved = await tx.order.findFirst({ where: { id, hubId } });
    if (!saved) throw new OrderError(404, "NOT_FOUND");
    const current = Object.fromEntries(editableFields.map((field) => [field, saved[field as keyof typeof saved]]));
    const data = validateOrder({ ...current, order_code: saved.order_code, weight_kg: saved.weight_kg.toString(), window_start: localInput(saved.window_start), window_end: localInput(saved.window_end), ...changes });
    if (!saved.weight_kg.equals(data.weight_kg)) {
      // Share the shift lock with redispatch. Read the load after acquiring it so a
      // concurrent change that just committed is visible under Read Committed.
      const [shift] = await tx.$queryRaw<{ id: string; capacityKg: Prisma.Decimal }[]>`
        SELECT h.id, h."capacityKg" FROM "Shift" h JOIN "ShiftStop" s ON s."shiftId" = h.id
        WHERE s."orderId" = ${id} AND s."releasedAt" IS NULL AND h."hubId" = ${hubId} FOR UPDATE OF h`;
      if (shift) {
        const others = await tx.order.aggregate({
          where: { id: { not: id }, stops: { some: { shiftId: shift.id, releasedAt: null } } },
          _sum: { weight_kg: true },
        });
        if (shift.capacityKg.minus(others._sum.weight_kg ?? 0).lt(data.weight_kg)) {
          throw new OrderError(400, "VALIDATION_ERROR", [{ field: "weight_kg", message: "Weight exceeds the remaining shift capacity" }]);
        }
        await tx.shift.update({ where: { id: shift.id }, data: { version: { increment: 1 } } });
      }
    }
    const result = await tx.order.updateMany({
      where: { id, hubId, version, status: "NEW" },
      data: { ...data, version: { increment: 1 } },
    });
    if (result.count !== 1) throw new OrderError(409, "ORDER_CONFLICT");
    return tx.order.findFirstOrThrow({ where: { id, hubId } });
  });
}

export async function cancelOrder(hubId: string, id: string, value: unknown) {
  const body = objectBody(value);
  rejectUnknown(body, ["reason", "version"]);
  const version = requireVersion(body.version);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (hasNul(reason) || [...reason].length < 5 || [...reason].length > 300) throw new OrderError(400, "VALIDATION_ERROR", [{ field: "reason", message: "Use 5–300 characters without NUL" }]);
  rejectNulId(id);
  return getPrisma().$transaction(async (tx) => {
    await lockForIntake(tx,id,hubId);
    const result = await tx.order.updateMany({ where: { id, hubId, version, status: "NEW" }, data: { status: "CANCELLED", cancellation_reason: reason, version: { increment: 1 } } });
    if (result.count !== 1) throw new OrderError(409, "ORDER_CONFLICT");
    return tx.order.findFirstOrThrow({ where: { id, hubId } });
  });
}

type CodeOccurrence = { row: number; normalizedCode: string; orderCode: string };

async function existingCodeErrors(hubId: string, occurrences: CodeOccurrence[]) {
  if (!occurrences.length) return [];
  const saved = await getPrisma().order.findMany({
    where: { hubId, normalized_code: { in: [...new Set(occurrences.map(({ normalizedCode }) => normalizedCode))] } },
    select: { normalized_code: true },
  });
  const codes = new Set(saved.map((order) => order.normalized_code));
  return occurrences.filter(({ normalizedCode }) => codes.has(normalizedCode))
    .map(({ row, orderCode }) => ({ row, field: "order_code", message: `Code ${orderCode} already exists in this hub` }));
}

export async function previewOrdersCsv(hubId: string, bytes: Uint8Array, filename: string) {
  const analysis = analyzeOrdersCsv(bytes, filename);
  const errors = [...analysis.errors, ...await existingCodeErrors(hubId, analysis.codeOccurrences)];
  if (errors.length) {
    const code = analysis.errors.some(({ field }) => field === "file") ? "INVALID_CSV"
      : analysis.errors.length ? "VALIDATION_ERROR" : "DUPLICATE_ORDER_CODE";
    throw new OrderError(code === "DUPLICATE_ORDER_CODE" ? 409 : 400, code, errors);
  }
  const orders = analysis.orders.map(({ row, data }) => ({
    ...data,
    row,
    window_start: localInput(data.window_start),
    window_end: localInput(data.window_end),
  }));
  return { orders, total: orders.length, valid: orders.length, saved: 0 };
}

export async function importOrders(hubId: string, bytes: Uint8Array, filename: string) {
  const rows = parseOrdersCsv(bytes, filename);
  const occurrences = rows.map(({ row, data }) => ({ row, normalizedCode: data.normalized_code, orderCode: data.order_code }));
  const errors = await existingCodeErrors(hubId, occurrences);
  if (errors.length) throw new OrderError(409, "DUPLICATE_ORDER_CODE", errors);
  try {
    await getPrisma().$transaction(async (tx) => {
      await tx.order.createMany({ data: rows.map(({ data }) => ({ ...data, hubId })) });
    });
  } catch (error) {
    if (duplicate(error)) throw new OrderError(409, "DUPLICATE_ORDER_CODE", await existingCodeErrors(hubId, occurrences));
    throw error;
  }
  return { imported: rows.length };
}

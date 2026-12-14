import "server-only";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { staffActions } from "@/lib/audit/record";
import { operatingHub } from "./hub";
import { AccountError } from "./policy";

const pageSize = 100;
const cursorShape = z.tuple([z.string(), z.string().min(1)]);
const cursorDecoder = new TextDecoder("utf-8", { fatal: true });

function readCursor(value: string | null) {
  if (value === null) return undefined;
  try {
    const decoded = Buffer.from(value, "base64url");
    if (decoded.toString("base64url") === value) {
      const [timestamp, id] = cursorShape.parse(JSON.parse(cursorDecoder.decode(decoded)));
      const occurredAt = new Date(timestamp);
      if (occurredAt.toISOString() === timestamp && !id.includes("\0")) return { occurredAt, id };
    }
  } catch {
    // Invalid encoding, JSON or timestamp.
  }
  throw new AccountError("cursor", "Invalid audit page. Clear the filters to start again.", 400, "INVALID_CURSOR");
}

function midnight(params: URLSearchParams, field: string) {
  const date = params.get(field);
  if (!date) return undefined;
  if (!z.iso.date().safeParse(date).success || date.startsWith("0000")) {
    throw new AccountError(field, "Enter a valid date.", 400, "INVALID_DATE");
  }
  return new Date(`${date}T00:00:00+07:00`);
}

export async function listAudit(params: URLSearchParams) {
  const cursor = readCursor(params.get("cursor"));
  const gte = midnight(params, "from");
  const end = midnight(params, "to");
  if (gte && end && gte > end) throw new AccountError("to", "End date must not precede start date.", 400, "INVALID_RANGE");
  const lt = end && new Date(end.getTime() + 86_400_000);
  const hub = await operatingHub();
  const rows = await getPrisma().auditEvent.findMany({
    where: {
      OR: [{ hubId: hub.id }, { hubId: null, resourceType: "User", action: { in: [...staffActions] } }],
      actorId: params.get("actorId")?.trim() || undefined,
      action: params.get("action")?.trim() || undefined,
      occurredAt: { gte, lt },
      AND: cursor ? [{ OR: [
        { occurredAt: { lt: cursor.occurredAt } },
        { occurredAt: cursor.occurredAt, id: { lt: cursor.id } },
      ] }] : undefined,
    },
    select: { id: true, actorId: true, occurredAt: true, action: true, resourceType: true, resourceId: true },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: pageSize + 1,
  });
  if (rows.length <= pageSize) return { rows, next: null };

  rows.pop();
  const last = rows[rows.length - 1];
  const next = new URLSearchParams();
  for (const key of ["actorId", "action", "from", "to"]) {
    const value = params.get(key);
    if (value !== null) next.set(key, value);
  }
  next.set("cursor", Buffer.from(JSON.stringify([last.occurredAt.toISOString(), last.id])).toString("base64url"));
  return { rows, next };
}

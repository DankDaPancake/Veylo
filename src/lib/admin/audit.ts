import "server-only";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { staffActions } from "@/lib/audit/record";
import { operatingHub } from "./hub";
import { AccountError } from "./policy";

function midnight(params: URLSearchParams, field: string) {
  const date = params.get(field);
  if (!date) return undefined;
  if (!z.iso.date().safeParse(date).success || date.startsWith("0000")) {
    throw new AccountError(field, "Enter a valid date.", 400, "INVALID_DATE");
  }
  return new Date(`${date}T00:00:00+07:00`);
}

export async function listAudit(params: URLSearchParams) {
  const gte = midnight(params, "from");
  const end = midnight(params, "to");
  if (gte && end && gte > end) throw new AccountError("to", "End date must not precede start date.", 400, "INVALID_RANGE");
  const lt = end && new Date(end.getTime() + 86_400_000);
  const hub = await operatingHub();
  return getPrisma().auditEvent.findMany({
    where: {
      OR: [{ hubId: hub.id }, { hubId: null, resourceType: "User", action: { in: [...staffActions] } }],
      actorId: params.get("actorId")?.trim() || undefined,
      action: params.get("action")?.trim() || undefined,
      occurredAt: { gte, lt },
    },
    select: { id: true, actorId: true, occurredAt: true, action: true, resourceType: true, resourceId: true },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
  });
}

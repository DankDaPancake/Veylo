import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { recordAudit } from "@/lib/audit/record";
import { lockAccounts } from "./accounts";
import { AccountError } from "./policy";

const settings = z.strictObject({
  name: z.string().trim().min(1).refine(value => !value.includes("\0")),
  serviceArea: z.string().trim().refine(value => !value.includes("\0")),
});
const fields = { code: true, name: true, serviceArea: true } as const;

export async function operatingHub(db: Prisma.TransactionClient = getPrisma(), lock = false) {
  const code = process.env.VEYLO_OPERATING_HUB_CODE?.trim();
  if (code) {
    if (lock) await db.$queryRaw`SELECT id FROM "Hub" WHERE code = ${code} FOR UPDATE`;
    const hub = await db.hub.findUnique({ where: { code }, select: { id: true, ...fields } });
    if (hub) return hub;
  }
  throw new AccountError("code", "Operating hub is not configured. Check VEYLO_OPERATING_HUB_CODE.", 503, "HUB_NOT_CONFIGURED");
}

export async function readHub() {
  const { code, name, serviceArea } = await operatingHub();
  return { code, name, serviceArea };
}

export async function saveHub(actorId: string, input: unknown) {
  const parsed = settings.safeParse(input);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0].path[0] ?? "body");
    throw new AccountError(field, field === "name" ? "Enter a hub name." : "Invalid hub settings.", 400, "INVALID_HUB");
  }
  const data = { name: parsed.data.name, serviceArea: parsed.data.serviceArea || null };
  return getPrisma().$transaction(async tx => {
    await lockAccounts(tx, actorId);
    const hub = await operatingHub(tx, true);
    if (hub.name !== data.name || hub.serviceArea !== data.serviceArea) {
      await tx.hub.update({ where: { id: hub.id }, data });
      await recordAudit(tx, actorId, { action: "hub-updated", resourceType: "Hub", resourceId: hub.id, hubId: hub.id });
    }
    return { code: hub.code, ...data };
  });
}

import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password.mjs";
import { AccountError, canAccess, checkChange, type AccountChange, type NewAccount } from "./policy";

const fields = { id: true, name: true, email: true, role: true, hubId: true, isActive: true } as const;
type Tx = Prisma.TransactionClient;

// D1–D2 use only the disposable local demo database until the audit slice is ready.
export function demoAccountsEnabled() {
  try {
    const url = new URL(process.env.DATABASE_URL ?? "");
    return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      url.pathname === "/veylo_demo" && !url.searchParams.has("host");
  } catch {
    return false;
  }
}

export async function listAccounts(actorId: string) {
  const db = getPrisma();
  const [accounts, hubs] = await db.$transaction([
    db.user.findMany({ select: fields, orderBy: [{ name: "asc" }, { id: "asc" }] }),
    db.hub.findMany({ select: { id: true, name: true, code: true }, orderBy: { code: "asc" } }),
  ]);
  return { accounts, hubs, actorId };
}
export type Directory = Awaited<ReturnType<typeof listAccounts>>;

async function lockAccounts(tx: Tx, actorId: string, targetId?: string) {
  // Use the same ordered User row locks as F03 assignment and publication.
  const ids = targetId ? [actorId, targetId] : [actorId];
  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
  const actor = await tx.user.findUnique({ where: { id: actorId }, select: fields });
  if (!canAccess(actor, "ADMIN")) throw new AccountError("account", "Access denied.", 403, "FORBIDDEN");
}

async function verifyHub(tx: Tx, hubId: string | null) {
  if (hubId && !await tx.hub.findUnique({ where: { id: hubId }, select: { id: true } })) {
    throw new AccountError("hubId", "Select an existing hub.");
  }
}

export async function createAccount(actorId: string, input: NewAccount) {
  const { password, ...user } = input;
  const digest = await hashPassword(password);
  try {
    return await getPrisma().$transaction(async tx => {
      await lockAccounts(tx, actorId);
      await verifyHub(tx, user.hubId);
      const created = await tx.user.create({ data: user, select: fields });
      await tx.account.create({
        data: { userId: created.id, accountId: created.id, providerId: "credential", password: digest },
      });
      return created;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AccountError("email", "This email is already in use.", 409, "DUPLICATE_EMAIL");
    }
    throw error;
  }
}

export async function changeAccount(actorId: string, change: AccountChange) {
  return getPrisma().$transaction(async tx => {
    const where = { id: change.id };
    await lockAccounts(tx, actorId, change.id);
    const target = await tx.user.findUnique({ where, select: fields });
    if (!target) throw new AccountError("account", "Account not found.", 404, "NOT_FOUND");
    const unfinished = target.role === "RIDER" && !!await tx.shift.findFirst({
      where: { riderId: target.id, state: { in: ["DRAFT", "PUBLISHED"] } }, select: { id: true },
    });
    checkChange(actorId, target, change, unfinished);
    if (change.action === "deactivate") {
      await tx.session.deleteMany({ where: { userId: target.id } });
      return tx.user.update({ where, data: { isActive: false }, select: fields });
    }
    await verifyHub(tx, change.hubId);
    return tx.user.update({ where, data: { role: change.role, hubId: change.hubId }, select: fields });
  });
}

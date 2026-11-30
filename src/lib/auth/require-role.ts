import "server-only";
import { getAuth } from "./server";
import { getPrisma } from "@/lib/db";

export type RoleAccess =
  | { ok: true; userId: string; hubId: string }
  | { ok: false; status: 401; code: "UNAUTHENTICATED" }
  | { ok: false; status: 403; code: "FORBIDDEN" };

async function requireRole(headers: Headers, expectedRole: "DISPATCHER" | "RIDER"): Promise<RoleAccess> {
  const session = await getAuth().api.getSession({ headers });
  if (!session) return { ok: false, status: 401, code: "UNAUTHENTICATED" };

  const user = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: { role: true, hubId: true },
  });
  if (!user || user.role !== expectedRole || !user.hubId) {
    return { ok: false, status: 403, code: "FORBIDDEN" };
  }
  return { ok: true, userId: session.user.id, hubId: user.hubId };
}

export async function requireDispatcher(headers: Headers): Promise<RoleAccess> {
  return requireRole(headers, "DISPATCHER");
}

export async function requireRider(headers: Headers): Promise<RoleAccess> {
  return requireRole(headers, "RIDER");
}

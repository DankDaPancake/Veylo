import "server-only";
import { getAuth } from "./server";
import { getPrisma } from "@/lib/db";
import { canAccess, type Role } from "@/lib/admin/policy";

export type HubActor = { userId: string; hubId: string };

export type HubAccess =
  | ({ ok: true } & HubActor)
  | { ok: false; status: 401; code: "UNAUTHENTICATED" }
  | { ok: false; status: 403; code: "FORBIDDEN" };

export async function requireStaffRole(headers: Headers, role: Role) {
  const session = await getAuth().api.getSession({ headers });
  if (!session) return { ok: false, status: 401, code: "UNAUTHENTICATED" } as const;

  const user = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: { role: true, hubId: true, isActive: true },
  });
  if (!user || !canAccess(user, role)) {
    return { ok: false, status: 403, code: "FORBIDDEN" } as const;
  }
  return { ok: true, userId: session.user.id, hubId: user.hubId } as const;
}

export async function requireHubRole(headers: Headers, role: "DISPATCHER" | "RIDER"): Promise<HubAccess> {
  const access = await requireStaffRole(headers, role);
  if (!access.ok) return access;
  if (!access.hubId) return { ok: false, status: 403, code: "FORBIDDEN" };
  return { ...access, hubId: access.hubId };
}

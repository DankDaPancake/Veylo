import "server-only";
import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { getAuth } from "@/lib/auth/server";
import { getPrisma } from "@/lib/db";
import { assertActiveDispatcher, assertActiveRider } from "./policy.ts";
import type { ActiveDispatcherActor, ActiveRiderActor, GuideActor } from "./types.ts";
import { GuideError } from "./validation.ts";

export async function resolveGuideActor(requestHeaders: Headers): Promise<GuideActor | null> {
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const user = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, role: true, hubId: true, isActive: true },
  });
  if (!user) return null;

  return {
    userId: user.id,
    name: user.name,
    role: user.role,
    hubId: user.hubId,
    isActive: user.isActive,
  };
}

export async function requireActiveRiderPage(path: string): Promise<ActiveRiderActor> {
  const actor = await resolveGuideActor(await headers());
  try {
    return assertActiveRider(actor);
  } catch (error) {
    if (error instanceof GuideError && error.status === 401) {
      redirect("/sign-in?next=" + encodeURIComponent(path));
    }
    forbidden();
  }
}

export async function requireActiveDispatcherPage(path: string): Promise<ActiveDispatcherActor> {
  const actor = await resolveGuideActor(await headers());
  try {
    return assertActiveDispatcher(actor);
  } catch (error) {
    if (error instanceof GuideError && error.status === 401) {
      redirect("/sign-in?next=" + encodeURIComponent(path));
    }
    forbidden();
  }
}

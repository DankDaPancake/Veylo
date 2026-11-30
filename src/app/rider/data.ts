import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { requireHubRole } from "@/lib/auth/require-hub-role";
import { readShift } from "@/lib/rider/service";
import { DeliveryError } from "@/lib/delivery/error";

export async function riderForPage(path: string) {
  const access = await requireHubRole(await headers(), "RIDER");
  if (!access.ok) {
    if (access.status === 401) redirect("/sign-in?next=" + encodeURIComponent(path));
    forbidden();
  }
  return access;
}

export async function shiftForPage(shiftId: string, stopId?: string) {
  const url = "/rider/shifts/" + encodeURIComponent(shiftId) + (stopId ? "/stops/" + encodeURIComponent(stopId) : "");
  const rider = await riderForPage(url);
  try {
    return await readShift(rider, shiftId, stopId);
  } catch (error) {
    if (error instanceof DeliveryError && error.status === 403) forbidden();
    throw error;
  }
}

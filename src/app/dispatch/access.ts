import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { requireHubRole } from "@/lib/auth/require-hub-role";

export async function dispatcher(path: string) {
  const access = await requireHubRole(await headers(), "DISPATCHER");
  if (!access.ok) {
    if (access.status === 401) redirect("/sign-in?next=" + encodeURIComponent(path));
    forbidden();
  }
  return access;
}

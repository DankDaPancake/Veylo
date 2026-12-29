import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { requireDispatcher } from "@/lib/auth/require-role";
import { ShiftsWorkspace } from "./workspace";

export default async function ShiftsPage() {
  const access = await requireDispatcher(await headers());
  if (!access.ok) {
    if (access.status === 401) redirect("/sign-in?next=/shifts");
    forbidden();
  }

  return <ShiftsWorkspace />;
}

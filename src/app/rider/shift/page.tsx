import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { requireRider } from "@/lib/auth/require-role";
import { RiderShiftView } from "./rider-shift-view";

export default async function RiderShiftPage() {
  const access = await requireRider(await headers());
  if (!access.ok) {
    if (access.status === 401) redirect("/sign-in?next=/rider/shift");
    forbidden();
  }

  return <RiderShiftView />;
}

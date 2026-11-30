import Link from "next/link";
import { AccountControl } from "../../account-control";

export default function RiderShiftForbidden() {
  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Access denied</h1>
      <p>Assigned shift views are available only to Riders with an assigned hub.</p>
      <Link href="/">Back to home</Link>
      <AccountControl />
    </main>
  );
}

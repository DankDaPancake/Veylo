import { headers } from "next/headers";
import Link from "next/link";
import { forbidden, redirect } from "next/navigation";
import { demoAccountsEnabled, listAccounts } from "@/lib/admin/accounts";
import { requireStaffRole } from "@/lib/auth/require-hub-role";
import { AccountControl } from "../../account-control";
import { StaffDirectory } from "./staff-directory";

export const metadata = { title: "Staff accounts · Veylo" };

export default async function AccountsPage() {
  const access = await requireStaffRole(await headers(), "ADMIN");
  if (!access.ok) {
    if (access.status === 401) redirect("/sign-in?next=/admin/accounts");
    forbidden();
  }
  if (!demoAccountsEnabled()) forbidden();
  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
      <header className="flex items-center justify-between border-b border-emerald-900/15 py-5">
        <Link href="/" className="text-xl font-bold tracking-tight text-emerald-900">Veylo</Link>
        <AccountControl />
      </header>
      <StaffDirectory directory={await listAccounts(access.userId)} />
    </main>
  );
}

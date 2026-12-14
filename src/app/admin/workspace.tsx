import Link from "next/link";
import { headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import { requireStaffRole } from "@/lib/auth/require-hub-role";
import { demoAccountsEnabled } from "@/lib/admin/accounts";
import { AccountError } from "@/lib/admin/policy";
import { AccountControl } from "../account-control";

export async function adminWorkspace(section: "accounts" | "hub" | "audit", load: (actorId: string) => Promise<React.ReactNode>) {
  const access = await requireStaffRole(await headers(), "ADMIN");
  if (!access.ok) {
    if (access.status === 401) redirect(`/sign-in?next=/admin/${section}`);
    forbidden();
  }
  if (!demoAccountsEnabled()) forbidden();
  const content = await load(access.userId).catch(error => {
    if (!(error instanceof AccountError)) throw error;
    return <p role="alert" className="text-red-800">{error.message}</p>;
  });
  return <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-emerald-900/15 py-5">
      <Link href="/" className="text-xl font-bold text-emerald-900">Veylo</Link>
      <nav aria-label="Administration" className="flex flex-wrap gap-4 text-sm text-emerald-900">
        <Link href="/admin/accounts" aria-current={section === "accounts" ? "page" : undefined}>Staff accounts</Link>
        <Link href="/admin/hub" aria-current={section === "hub" ? "page" : undefined}>Hub settings</Link>
        <Link href="/admin/audit" aria-current={section === "audit" ? "page" : undefined}>Audit log</Link>
      </nav>
      <AccountControl />
    </header>
    {section !== "accounts" && (
      <h1 className="mt-9 mb-5 text-3xl font-bold tracking-tight">{section === "hub" ? "Hub settings" : "Audit log"}</h1>
    )}
    {content}
  </main>;
}

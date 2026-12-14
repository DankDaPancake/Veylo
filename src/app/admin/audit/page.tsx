import Link from "next/link";
import { listAudit } from "@/lib/admin/audit";
import { AccountError } from "@/lib/admin/policy";
import { adminWorkspace } from "../workspace";

export const metadata = { title: "Audit log · Veylo" };
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "medium" });
const filters = { actorId: "Actor ID", action: "Action", from: "From (ICT)", to: "To (ICT)" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return adminWorkspace("audit", async () => {
    const query = await searchParams;
    const params = new URLSearchParams();
    for (const key of [...Object.keys(filters), "cursor"]) {
      const input = query[key];
      // Match URLSearchParams.get() on the audit API for repeated keys.
      const value = Array.isArray(input) ? input[0] : input;
      if (typeof value === "string") params.set(key, value);
    }
    const page = await listAudit(params).catch(error => {
      if (error instanceof AccountError && error.status === 400) return error.message;
      throw error;
    });
    return <>
      <p className="text-sm text-slate-600">Operating hub and unassigned staff events · Newest first · Times in ICT</p>
      <form key={params.toString()} action="/admin/audit" className="my-5 flex flex-wrap items-end gap-3">
        {Object.entries(filters).map(([key, label]) => <label key={key} className="min-w-36 flex-1 text-sm">{label}
          <input className="mt-1 block h-11 w-full rounded-lg border border-slate-300 bg-white px-2" name={key}
            type={key === "from" || key === "to" ? "date" : "text"} defaultValue={params.get(key) ?? ""} />
        </label>)}
        <button className="rounded-lg bg-emerald-800 px-5 py-3 text-sm text-white">Filter</button>
        <Link href="/admin/audit" className="py-3 text-sm text-emerald-800 underline">Clear filters</Link>
      </form>
      {typeof page === "string" ? <p role="alert" className="text-red-800">{page}</p> :
        !page.rows.length ? <p role="status">No matching events.</p> : <>
          <ol className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {page.rows.map(row => <li key={row.id} className="grid gap-2 p-4 text-sm break-all sm:grid-cols-2">
              <strong>{row.action}</strong><time dateTime={row.occurredAt.toISOString()}>{clock.format(row.occurredAt)}</time>
              <span>Actor ID: {row.actorId}</span><span>{row.resourceType}: {row.resourceId}</span>
            </li>)}
          </ol>
          {page.next && <Link href={`/admin/audit?${page.next}`} className="mt-4 inline-block text-sm text-emerald-800 underline">
            Older events
          </Link>}
        </>}
    </>;
  });
}

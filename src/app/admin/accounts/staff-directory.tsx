"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Directory } from "@/lib/admin/accounts";

type Account = Directory["accounts"][number];
type Action = { kind: "create" } | { kind: "edit" | "deactivate"; target: Account };
const roles = { ADMIN: "Administrator", DISPATCHER: "Dispatcher", RIDER: "Rider" };
const primary = "min-h-11 rounded-lg bg-emerald-800 px-4 font-semibold text-white hover:bg-emerald-900 disabled:opacity-60";
const secondary = "min-h-11 rounded-lg border border-slate-300 px-4 font-medium hover:bg-slate-50";
const fieldStyle = "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base";

export function StaffDirectory({ directory }: { directory: Directory }) {
  const { accounts, actorId, hubs } = directory;
  const router = useRouter();
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const visible = accounts.filter(account =>
    [account.name, account.email].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <>
      <div className="my-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-emerald-800">Administration · Local demo</p>
          <h1 className="text-3xl font-semibold tracking-tight">Staff accounts</h1>
        </div>
        <button className={primary} onClick={() => setAction({ kind: "create" })}>New account</button>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input type="search" aria-label="Search accounts" placeholder="Search by name or email"
          value={query} onChange={event => setQuery(event.target.value)}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 sm:max-w-xs" />
        <span className="text-sm text-slate-600">{visible.length} of {accounts.length} accounts</span>
      </div>
      <p role="status" className="mb-3 text-sm font-semibold text-emerald-800">{notice}</p>
      {!visible.length && <p>No matching accounts.</p>}
      <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
        {visible.map(account => (
          <li key={account.id} className="grid items-center gap-3 p-4 md:grid-cols-[2fr_1.25fr_5rem_12rem]">
            <div className="min-w-0 wrap-anywhere">
              <strong>{account.name}</strong>{actorId === account.id && <span className="text-sm text-slate-600"> (you)</span>}
              <p className="text-sm text-slate-600">{account.email}</p>
            </div>
            <div className="text-sm wrap-anywhere">
              <p className="font-semibold">{roles[account.role]}</p>
              <p className="text-slate-600">{hubs.find(hub => hub.id === account.hubId)?.name ?? "No hub"}</p>
            </div>
            <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${account.isActive
              ? "bg-emerald-50 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>
              {account.isActive ? "Active" : "Inactive"}
            </span>
            <div className="flex items-center gap-3 md:justify-end">
              <button className={secondary} onClick={() => setAction({ kind: "edit", target: account })}>Edit</button>
              {account.isActive && actorId !== account.id &&
                <button className="min-h-11 px-1 text-sm font-semibold text-red-800 hover:underline"
                  onClick={() => setAction({ kind: "deactivate", target: account })}>Deactivate</button>}
            </div>
          </li>
        ))}
      </ul>
      {action && <AccountDialog action={action} directory={directory} close={() => setAction(null)}
        saved={message => {
          setAction(null);
          setNotice(message);
          setQuery("");
          router.refresh();
        }} />}
    </>
  );
}

function AccountDialog({ action, directory, close, saved }: {
  action: Action; directory: Directory; close: () => void; saved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const target = action.kind === "create" ? null : action.target;
  const deactivate = action.kind === "deactivate";
  const [role, setRole] = useState<Account["role"]>(target?.role ?? "DISPATCHER");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function issue(field: string) {
    return error?.field === field && <p role="alert" className="mt-1 text-sm text-red-800">{error.message}</p>;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const assignment = { role, hubId: data.get("hubId") || null };
    const payload = action.kind === "create"
      ? { ...assignment, name: data.get("name"), email: data.get("email"), password: data.get("password") }
      : deactivate ? { id: action.target.id, action: "deactivate", confirm: true }
        : { id: action.target.id, action: "edit", ...assignment };
    setPending(true);
    setError(null);
    const password = form.querySelector<HTMLInputElement>('input[type="password"]');
    if (password) password.value = "";
    try {
      const response = await fetch("/api/admin/accounts", {
        method: target ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (response.status === 401 || response.status === 403) {
        window.location.reload();
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        setError({ field: result.field ?? "account", message: result.message ?? "Could not save this account." });
        return;
      }
      saved(deactivate ? "Account deactivated. All sessions ended." : target ? "Account updated." : "Account created.");
    } catch {
      setError({ field: "account", message: "Could not confirm the change. Reload the list before retrying." });
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="dialog-heading" onCancel={event => {
      event.preventDefault();
      if (!pending) close();
    }} className="m-auto w-[min(28rem,92vw)] rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-950/40">
      <h2 id="dialog-heading" className="text-xl font-bold">{deactivate ? "Deactivate account?" : target ? "Edit account" : "New account"}</h2>
      {target && <p className="mt-2 wrap-anywhere text-sm text-slate-600">{target.name} · {target.email}</p>}
      <form className="mt-5 grid gap-4 text-sm font-medium" onSubmit={submit}>
        {deactivate ? <p>This person will be signed out on all devices and will no longer be able to sign in.</p> : <>
          {!target && <>
            <div><label>Name<input name="name" autoComplete="off" required className={fieldStyle} /></label>{issue("name")}</div>
            <div><label>Email<input name="email" type="email" autoComplete="off" required className={fieldStyle} /></label>{issue("email")}</div>
            <div><label>Initial password<input name="password" type="password" autoComplete="new-password" required
              minLength={8} maxLength={128} className={fieldStyle} /></label>{issue("password")}</div>
          </>}
          <div><label>Role<select name="role" className={fieldStyle} value={role} disabled={target?.id === directory.actorId}
            onChange={event => setRole(event.target.value as Account["role"])}>
            {Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>{issue("role")}</div>
          <div><label>Hub<select name="hubId" className={fieldStyle} defaultValue={target?.hubId ?? ""} required={role !== "ADMIN"}>
            <option value="">{role === "ADMIN" ? "No hub" : "Select a hub"}</option>
            {directory.hubs.map(hub => <option key={hub.id} value={hub.id}>{hub.name} ({hub.code})</option>)}
          </select></label>{issue("hubId")}</div>
        </>}
        {error && !["name", "email", "password", "role", "hubId"].includes(error.field) &&
          <p role="alert" className="text-red-800">{error.message}</p>}
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" className={secondary} onClick={close} disabled={pending}>Cancel</button>
          <button className={deactivate ? "min-h-11 rounded-lg bg-red-800 px-4 font-semibold text-white" : primary} disabled={pending}>
            {pending ? "Saving…" : deactivate ? "Confirm deactivation" : target ? "Save changes" : "Create account"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

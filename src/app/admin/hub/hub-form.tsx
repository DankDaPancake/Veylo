"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { readHub } from "@/lib/admin/hub";

const input = "mt-1 block w-full rounded-lg border border-slate-300 p-3 focus:outline-emerald-700";

export function HubForm({ hub }: { hub: Awaited<ReturnType<typeof readHub>> }) {
  const router = useRouter();
  const [name, setName] = useState(hub.name);
  const [area, setArea] = useState(hub.serviceArea ?? "");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<{ field?: string; message: string }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError(undefined);
    setSaved(false);
    let reloading = false;
    try {
      const response = await fetch("/api/admin/hub", { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, serviceArea: area }) });
      if (response.status === 401 || response.status === 403) {
        window.location.reload();
        reloading = true;
        return;
      }
      const result = await response.json();
      if (!response.ok) {
        setError({ field: result.field, message: result.message ?? "Unable to save settings. Check your access and try again." });
        return;
      }
      setName(result.name);
      setArea(result.serviceArea ?? "");
      setSaved(true);
      router.refresh();
    } catch {
      setError({ message: "Could not confirm the save. Reload to check the current settings." });
    } finally {
      if (!reloading) {
        submitting.current = false;
        setPending(false);
      }
    }
  }
  return <form onSubmit={submit} onChange={() => { setSaved(false); setError(undefined); }}
    className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
    <fieldset disabled={pending} className="space-y-5">
      <legend className="mb-5 text-sm text-slate-600">Operating hub · <strong>{hub.code}</strong></legend>
      <label className="block">Hub name<input className={input} required value={name} onChange={e => setName(e.target.value)} aria-invalid={error?.field === "name"} /></label>
      <div>
        <label htmlFor="service-area">Service area</label>
        <textarea id="service-area" className={input} rows={3} value={area} onChange={e => setArea(e.target.value)} aria-invalid={error?.field === "serviceArea"} />
      </div>
      <p className="text-sm text-slate-600">Leave blank to clear the hub area. Individual Rider areas stay unchanged.</p>
      {error && <p role="alert" className="text-red-800">{error.message}</p>}
      <button className="rounded-lg bg-emerald-800 px-5 py-3 text-white disabled:opacity-60">{pending ? "Saving…" : "Save settings"}</button>
      {saved && <p role="status" className="text-emerald-800">Settings saved.</p>}
    </fieldset>
  </form>;
}

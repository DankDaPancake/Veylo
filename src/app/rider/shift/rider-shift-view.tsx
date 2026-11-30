"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AccountControl } from "../../account-control";

type RiderStop = {
  id: string;
  sequence: number;
  version: number;
  order: {
    id: string;
    orderCode: string;
    recipientName: string;
    recipientPhone: string;
    deliveryAddress: string;
    deliveryWindowStartsAt: string;
    deliveryWindowEndsAt: string;
    weightKg: string;
    priority: string;
    note: string | null;
  };
  activeAttempt: { id: string; state: string } | null;
};

type RiderShiftPayload = {
  shift: {
    id: string;
    state: string;
    startsAt: string;
    endsAt: string;
    capacityKg: string;
    version: number;
  } | null;
  stops: RiderStop[];
};

export function RiderShiftView() {
  const [data, setData] = useState<RiderShiftPayload>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unauthenticated, setUnauthenticated] = useState(false);

  const loadShift = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch("/api/rider/shift", { cache: "no-store", signal });
      if (!response.ok) {
        if (!signal?.aborted) {
          setData(undefined);
          setUnauthenticated(response.status === 401);
          setError(response.status === 401 ? "Sign in required." : "Unable to load assigned shift.");
        }
        return;
      }
      const payload = (await response.json()) as RiderShiftPayload;
      if (!signal?.aborted) {
        setError("");
        setUnauthenticated(false);
        setData(payload);
      }
    } catch {
      if (!signal?.aborted) {
        setData(undefined);
        setUnauthenticated(false);
        setError("Network error while loading shift.");
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    queueMicrotask(() => {
      if (!abort.signal.aborted) void loadShift(abort.signal);
    });
    return () => abort.abort();
  }, [loadShift]);

  return (
    <main className="mx-auto max-w-md min-h-screen bg-slate-50 px-4 py-6 space-y-4">
      <header className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Veylo Rider</p>
          <h1 className="text-xl font-bold text-slate-900">Assigned shift</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/" className="underline">Home</Link>
          <AccountControl />
        </div>
      </header>

      <div className="flex items-center justify-between">
        <button
          type="button"
          className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
          onClick={() => { setLoading(true); setError(""); void loadShift(); }}
          disabled={loading}
        >
          {loading ? "Loading…" : "Reload shift"}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 space-y-2">
          <p>{error}</p>
          {unauthenticated && (
            <Link href="/sign-in?next=/rider/shift" className="inline-block rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900">
              Sign in
            </Link>
          )}
        </div>
      )}

      {!loading && !error && !data?.shift && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700" data-screen-id="S14-03">
          No published shift is currently assigned to your account.
        </section>
      )}

      {!loading && !error && data?.shift && (
        <section className="space-y-3" data-screen-id="S14-01">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
            <div className="font-bold text-emerald-950">Shift {data.shift.id} (v{data.shift.version})</div>
            <div className="text-emerald-900">Capacity: {data.shift.capacityKg} kg · {data.stops.length} stop(s)</div>
          </div>

          <ol className="space-y-3" aria-label="Assigned stops">
            {data.stops.map((stop) => (
              <li key={stop.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">#{stop.sequence} · {stop.order.orderCode}</span>
                  <span className="text-xs font-semibold rounded-full bg-slate-100 px-2 py-0.5">{stop.order.priority}</span>
                </div>
                <p className="text-sm text-slate-700">{stop.order.recipientName} · {stop.order.recipientPhone}</p>
                <p className="text-sm text-slate-600">{stop.order.deliveryAddress}</p>
                <p className="text-xs text-slate-500">Weight: {stop.order.weightKg} kg</p>
                {stop.activeAttempt && (
                  <p className="text-xs font-semibold text-emerald-800">Active attempt: {stop.activeAttempt.state}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

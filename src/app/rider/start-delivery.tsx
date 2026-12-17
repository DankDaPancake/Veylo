"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clock, day } from "./format";
import s from "@/app/delivery.module.css";

type Attempt = { id: string; startedAt: string; arrivedAt: string | null; state: string };
type Props = {
  shiftId: string; stopId: string; shiftVersion: number; stopVersion: number;
  eligible: boolean; activeAttempt: Attempt | null;
};

export function StartDelivery({ shiftId, stopId, shiftVersion, stopVersion, eligible, activeAttempt }: Props) {
  const router = useRouter();
  const operation = useRef<string | null>(null);
  const inflight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [refreshing, startTransition] = useTransition();

  async function start() {
    if (inflight.current || refreshing) return;
    if (!navigator.onLine) {
      setError(operation.current
        ? "Start could not be confirmed. Reconnect and retry to check the same attempt."
        : "You’re offline. Start was not sent. Reconnect and try again.");
      return;
    }
    inflight.current = true;
    setBusy(true);
    setError("");
    try {
      operation.current ??= crypto.randomUUID();
      const response = await fetch(`/api/rider/shifts/${shiftId}/stops/${stopId}/start`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15_000),
        body: JSON.stringify({ stopId, expectedShiftVersion: shiftVersion, expectedStopVersion: stopVersion, clientRequestId: operation.current }),
      });
      if (response.status === 401 || response.status === 403) {
        window.location.reload();
        return;
      }
      if (response.status === 409) {
        setError("This assignment changed. Check the refreshed stop before starting.");
        operation.current = null;
        startTransition(() => router.refresh());
        return;
      }
      if (!response.ok) throw new Error("Start unavailable");
      const { attempt }: { attempt: Attempt } = await response.json();
      if (attempt.state !== "STARTED" && attempt.state !== "ARRIVED") {
        operation.current = null;
        setError(`The previous attempt has ended (${attempt.state.toLowerCase()}).`);
      }
      startTransition(() => router.refresh());
    } catch {
      setError("Start could not be confirmed. Retry to recover the same delivery attempt.");
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  }

  if (activeAttempt) return <section className={s.started} role="status">
    <p className={s.label}>Delivery attempt</p><h2>{activeAttempt.state === "ARRIVED" ? "Arrived" : "Delivery started"}</h2>
    <p>Started {day(activeAttempt.startedAt)} · {clock(activeAttempt.startedAt)}</p>
    {activeAttempt.arrivedAt && <p>Arrived {day(activeAttempt.arrivedAt)} · {clock(activeAttempt.arrivedAt)}</p>}
    <small>Attempt {activeAttempt.id}</small>
  </section>;
  return <div className={s.action}>{error && <p role="alert">{error}</p>}
    {eligible ? <button type="button" disabled={busy || refreshing} onClick={start}>{busy || refreshing ? "Starting…" : "Start delivery"}</button>
      : <p>This stop is unavailable for Start.</p>}
  </div>;
}

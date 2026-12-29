"use client";

import { maxFailedAttempts } from "@/lib/delivery/rules";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import s from "@/app/delivery.module.css";

export function ResolutionForm({
  attemptId,
  destinations,
  failures,
}: {
  attemptId: string;
  failures: number;
  destinations: { id: string; label: string; version: number }[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"" | "REDISPATCH" | "TERMINAL_CLOSE">("");
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, transition] = useTransition();
  const [error, setError] = useState("");
  const destination = destinations.find((item) => item.id === target);
  async function save() {
    if (!navigator.onLine) {
      setError("Offline. Reconnect to confirm the decision.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/dispatch/resolutions/" + encodeURIComponent(attemptId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          decision: mode,
          confirmed: true,
          reason: reason.trim(),
          destinationId: target,
          expectedVersion: destination?.version,
        }),
      });
      if (res.status === 401 || res.status === 403) {
        window.location.reload();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.code);
        if (res.status === 409) {
          setConfirming(false);
          transition(() => router.refresh());
        }
        return;
      }
      transition(() => router.refresh());
    } catch {
      setError("The decision is unconfirmed. Reconnect and retry or reload the history.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset disabled={busy || pending} className={s.controls}>
      <legend>Resolve failure</legend>
      {!mode && (
        <>
          <button
            disabled={failures >= maxFailedAttempts || !destinations.length}
            onClick={() => {
              setMode("REDISPATCH");
              setError("");
            }}
          >
            Redispatch
          </button>
          {(failures >= maxFailedAttempts || !destinations.length) && (
            <p>
              {failures >= maxFailedAttempts
                ? "Three failed attempts. Confirm closure with a reason."
                : "No eligible destination shift."}
            </p>
          )}
          <button
            onClick={() => {
              setMode("TERMINAL_CLOSE");
              setError("");
            }}
          >
            Close order
          </button>
        </>
      )}
      {mode && !confirming && (
        <>
          {mode === "REDISPATCH" ? (
            <label>
              Destination shift and Rider
              <select value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">Choose a destination</option>
                {destinations.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label>
              Closure reason
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          <button
            disabled={mode === "REDISPATCH" ? !destination : !reason.trim()}
            onClick={() => setConfirming(true)}
          >
            Review decision
          </button>
        </>
      )}
      {confirming && (
        <>
          <p>
            {mode === "REDISPATCH"
              ? "Redispatch to " + destination?.label + "?"
              : "Close this order? Reason: " + reason}
          </p>
          <button className={s.primary} onClick={save}>
            Confirm decision
          </button>
        </>
      )}
      {mode && (
        <button
          onClick={() => {
            setMode("");
            setConfirming(false);
            setError("");
          }}
        >
          Cancel
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}

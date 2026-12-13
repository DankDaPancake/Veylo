"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { MAX_NOTE_LENGTH } from "@/lib/guides/validation";
import type { LocationRawNote } from "@/lib/guides/types";
import s from "@/app/delivery.module.css";

type Props = {
  initialAddress: string;
  returnTo: string;
};

function makeClientRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function NoteForm({ initialAddress, returnTo }: Props) {
  const [location, setLocation] = useState(initialAddress);
  const [rawText, setRawText] = useState("");
  const [clientRequestId, setClientRequestId] = useState<string>(() => makeClientRequestId());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [savedResult, setSavedResult] = useState<{ created: boolean; note: LocationRawNote } | null>(null);

  const trimmedLength = rawText.trim().length;
  const tooLong = trimmedLength > MAX_NOTE_LENGTH;

  async function submitNote() {
    setError("");
    setUnauthenticated(false);

    if (!location.trim()) {
      setError("Enter the building or stop location before saving.");
      return;
    }
    if (trimmedLength === 0) {
      setError("Enter a location observation before saving (1–500 characters after trimming).");
      return;
    }
    if (tooLong) {
      setError(`Location note must not exceed ${MAX_NOTE_LENGTH} characters after trimming (currently ${trimmedLength}).`);
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/rider/guides/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: location.trim(),
          rawText: rawText.trim(),
          clientRequestId,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        created?: boolean;
        note?: LocationRawNote;
        code?: string;
        errors?: Array<{ message?: string }>;
      };
      if (response.status === 401) {
        setUnauthenticated(true);
        setError("Your session expired. Sign in again and retry — your note text is preserved.");
        return;
      }
      if (!response.ok || !payload.note) {
        setError(payload.errors?.[0]?.message ?? "Could not save raw note. Your entered text is preserved for retry.");
        return;
      }
      setSavedResult({ created: Boolean(payload.created), note: payload.note });
    } catch {
      setError("Network error before confirmation. Your note text is preserved — tap Retry to send safely.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submitNote();
  }

  function handleWriteAnother() {
    setSavedResult(null);
    setRawText("");
    setError("");
    setClientRequestId(makeClientRequestId());
  }

  return (
    <div data-screen-id={savedResult ? "S16-02" : "S16-01"}>
      <section className={s.started} role="note" aria-label="Privacy reminder">
        <p className={s.label}>Privacy warning</p>
        <p>
          Share only reusable building access tips (entrance, parking, reception). Do not enter recipient names, phone
          numbers, order codes, or private door access codes.
        </p>
      </section>

      <form className={`${s.card} ${s.controls}`} onSubmit={handleSubmit}>
        <label>
          <span>Location</span>
          <input
            type="text"
            name="location"
            value={location}
            onChange={(event) => {
              setLocation(event.target.value);
              if (savedResult) {
                setSavedResult(null);
                setClientRequestId(makeClientRequestId());
              }
            }}
            placeholder="e.g. Atrium A"
            maxLength={200}
            disabled={submitting}
          />
        </label>

        <label>
          <span>Field observation (1–500 characters)</span>
          <textarea
            name="rawText"
            rows={4}
            value={rawText}
            onChange={(event) => {
              setRawText(event.target.value);
              if (savedResult) {
                setSavedResult(null);
                setClientRequestId(makeClientRequestId());
              }
            }}
            placeholder="e.g. Vào cổng phía đông. Gửi xe ở bãi dành cho khách."
            disabled={submitting}
          />
        </label>

        <small aria-live="polite">
          Trimmed length: {trimmedLength} / {MAX_NOTE_LENGTH} characters
        </small>

        {error && (
          <div role="alert">
            <p>{error}</p>
            {unauthenticated && (
              <Link className={s.back} href="/sign-in?next=%2Frider%2Fguides%2Fnotes">
                Sign in
              </Link>
            )}
          </div>
        )}

        <button type="submit" className="primary" disabled={submitting}>
          {submitting ? "Saving…" : error ? "Retry save note" : "Save note"}
        </button>
      </form>

      {savedResult && (
        <section className={s.card} role="status">
          <p className={s.label}>
            {savedResult.created ? "Raw note saved" : "Submission confirmed (idempotent replay)"}
          </p>
          <h2>{savedResult.note.location}</h2>
          <p className="mt-1 whitespace-pre-wrap">{savedResult.note.rawText}</p>
          <p className="mt-2 text-sm text-slate-600">
            Saved privately as {savedResult.note.id} for Dispatcher review. Riders see it only after explicit Dispatcher
            approval.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold"
              onClick={handleWriteAnother}
            >
              Write another note
            </button>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-4">
        <Link className={s.back} href={returnTo}>
          ← Back
        </Link>
        <Link className={s.back} href="/rider/guides">
          Hub location guides
        </Link>
      </div>
    </div>
  );
}

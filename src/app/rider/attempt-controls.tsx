"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  beforeArrival,
  failureIssue,
  failureReasons,
  maxPhotoBytes,
  type FailureReason,
} from "@/lib/delivery/rules";
import s from "@/app/delivery.module.css";

export function AttemptControls({ id, arrived }: { id: string; arrived: boolean }) {
  const router = useRouter();
  const [panel, setPanel] = useState<"success" | "failure" | "abort" | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, transition] = useTransition();
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  function selectPhoto(next?: File) {
    setPreview("");
    setFile(null);
    if (!next) return;
    if (next.size > maxPhotoBytes || !["image/jpeg", "image/png"].includes(next.type)) {
      setMessage("Choose a JPEG or PNG up to 5 MB.");
      return;
    }
    setMessage("");
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }
  async function submit(action: "arrive" | "success" | "failure" | "abort") {
    if (busy || refreshing) return;
    const issue = action === "failure" ? failureIssue(arrived, reason, comment) : null;
    if (issue) {
      setMessage(issue);
      return;
    }
    if (!navigator.onLine) {
      setMessage("Offline. Reconnect to submit or check your previous action.");
      return;
    }
    const body = new FormData();
    body.set("action", action);
    if (action === "success") {
      if (!file) {
        setMessage("Select a delivery photo.");
        return;
      }
      body.set("photo", file);
    }
    if (action === "failure") {
      body.set("reason", reason);
      body.set("comment", comment.trim());
    }
    if (action === "abort") body.set("confirmed", "true");
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/rider/attempts/" + encodeURIComponent(id), {
        method: "POST",
        body,
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 401 || res.status === 403) {
        window.location.reload();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.code || "Unable to save.");
        if (res.status === 409) transition(() => router.refresh());
        return;
      }
      setPanel(null);
      setFile(null);
      setPreview("");
      transition(() => router.refresh());
    } catch {
      setMessage("The result is unconfirmed. Reconnect and retry the same action.");
    } finally {
      setBusy(false);
    }
  }
  function open(next: typeof panel) {
    setPanel(next);
    setMessage("");
  }
  return (
    <fieldset className={s.controls} disabled={busy || refreshing}>
      <legend>Record delivery</legend>
      {!panel && (
        <>
          {arrived ? (
            <button className={s.primary} onClick={() => open("success")}>
              Record success
            </button>
          ) : (
            <button className={s.primary} onClick={() => submit("arrive")}>
              Mark arrived
            </button>
          )}
          <button onClick={() => open("failure")}>Report failure</button>
          <button onClick={() => open("abort")}>Abort attempt</button>
        </>
      )}
      {panel === "success" && (
        <>
          <label>
            Delivery photo (JPEG or PNG, up to 5 MB)
            <input
              type="file"
              accept="image/jpeg,image/png"
              onChange={(e) => selectPhoto(e.target.files?.[0])}
            />
          </label>
          {preview && (
            <Image
              unoptimized
              width={180}
              height={120}
              className={s.proof}
              src={preview}
              alt="Delivery photo preview"
            />
          )}
          <button className={s.primary} onClick={() => submit("success")}>
            Confirm successful delivery
          </button>
        </>
      )}
      {panel === "failure" && (
        <>
          <label>
            Failure reason
            <select
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setMessage("");
              }}
            >
              <option value="">Choose a reason</option>
              {Object.entries(failureReasons)
                .filter(([key]) => arrived || beforeArrival(key as FailureReason))
                .map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Comment{!arrived || reason === "OTHER" ? " (required)" : " (optional)"}
            <textarea
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setMessage("");
              }}
            />
          </label>
          <button className={s.primary} onClick={() => submit("failure")}>
            Confirm failed delivery
          </button>
        </>
      )}
      {panel === "abort" && (
        <>
          <p>Abort this attempt and keep its history?</p>
          <button onClick={() => submit("abort")}>Confirm abort</button>
        </>
      )}
      {panel && <button onClick={() => open(null)}>Back</button>}
      {message && <p role="alert">{message}</p>}
    </fieldset>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { DispatcherGuideQueuePayload } from "@/lib/guides/service";
import type {
  GuideDraft,
  GuidePreparationRecord,
  GuideSimulatedOutcome,
  LocationRawNote,
  PublishedLocationGuide,
} from "@/lib/guides/types";
import s from "./guides.module.css";

type Props = {
  initialData: DispatcherGuideQueuePayload;
};

type ConfirmMode = "none" | "approve" | "reject";

function parseUncertaintyText(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function formatDateTime(iso: string): string {
  return iso.replace("T", " ").slice(0, 19) + " UTC";
}

function outcomeBadgeClass(outcome: string): string {
  if (outcome === "success" || outcome === "APPROVED" || outcome === "approved") return s.badge;
  if (outcome === "missing-fact" || outcome === "UNAPPROVED") return `${s.badge} ${s.badgeWarn}`;
  return `${s.badge} ${s.badgeDanger}`;
}

export function ReviewWorkspace({ initialData }: Props) {
  const [data, setData] = useState<DispatcherGuideQueuePayload>(initialData);
  const [selectedNoteId, setSelectedNoteId] = useState<string>(() => initialData.notes[0]?.id ?? "");
  const [selectedDraftId, setSelectedDraftId] = useState<string>(() => initialData.drafts[0]?.id ?? "");
  const [manualModeNoteId, setManualModeNoteId] = useState<string>("");
  const [simulateOutcome, setSimulateOutcome] = useState<"" | GuideSimulatedOutcome>("");

  const activeDraft: GuideDraft | undefined = data.drafts.find((item) => item.id === selectedDraftId);
  const activeNote: LocationRawNote | undefined =
    data.notes.find((item) => item.id === (manualModeNoteId || activeDraft?.noteId || selectedNoteId)) ?? data.notes[0];

  const [titleInput, setTitleInput] = useState<string>(activeDraft?.title ?? "");
  const [guidanceInput, setGuidanceInput] = useState<string>(activeDraft?.guidance ?? "");
  const [uncertaintyInput, setUncertaintyInput] = useState<string>(
    activeDraft ? activeDraft.uncertainty.join(", ") : "",
  );

  const [confirmMode, setConfirmMode] = useState<ConfirmMode>("none");
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [conflictActive, setConflictActive] = useState(false);

  const currentPublishedForNote: PublishedLocationGuide | undefined = activeNote
    ? data.publishedGuides.find((item) => item.addressKey === activeNote.addressKey && item.isCurrent)
    : undefined;

  const latestPrepForNote: GuidePreparationRecord | undefined = activeNote
    ? data.preparations.find((item) => item.noteId === activeNote.id)
    : undefined;

  const hasUnsavedChanges = Boolean(
    activeDraft &&
      (titleInput !== activeDraft.title ||
        guidanceInput !== activeDraft.guidance ||
        uncertaintyInput !== activeDraft.uncertainty.join(", ")),
  );

  function loadDraftIntoEditor(draft: GuideDraft) {
    setManualModeNoteId("");
    setSelectedNoteId(draft.noteId);
    setSelectedDraftId(draft.id);
    setTitleInput(draft.title);
    setGuidanceInput(draft.guidance);
    setUncertaintyInput(draft.uncertainty.join(", "));
    setConfirmMode("none");
    setRejectReason("");
    setConflictActive(false);
  }

  function openManualDraftForNote(note: LocationRawNote) {
    setSelectedNoteId(note.id);
    setSelectedDraftId("");
    setManualModeNoteId(note.id);
    setTitleInput(`${note.location} Access Guide`);
    setGuidanceInput(note.rawText);
    setUncertaintyInput("");
    setConfirmMode("none");
    setRejectReason("");
    setConflictActive(false);
    setErrorMessage("");
    setStatusMessage(`Manual drafting started from preserved raw note ${note.id}.`);
  }

  async function reloadQueue(preserveEditor: boolean) {
    const response = await fetch("/api/dispatch/guides", { cache: "no-store" });
    if (!response.ok) {
      setErrorMessage("Failed to reload Dispatcher review queue.");
      return null;
    }
    const fresh = (await response.json()) as DispatcherGuideQueuePayload;
    setData(fresh);
    if (!preserveEditor && selectedDraftId) {
      const updated = fresh.drafts.find((item) => item.id === selectedDraftId);
      if (updated) {
        loadDraftIntoEditor(updated);
      }
    }
    return fresh;
  }

  async function handlePrepareNote(note: LocationRawNote) {
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    try {
      const body = simulateOutcome ? { simulateOutcome } : {};
      const response = await fetch(`/api/dispatch/guides/notes/${encodeURIComponent(note.id)}/prepare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        preparation?: GuidePreparationRecord;
        draft?: GuideDraft | null;
        manualFallbackRequired?: boolean;
        errors?: Array<{ message?: string }>;
      };
      if (!response.ok || !payload.preparation) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Preparation request failed.");
        return;
      }
      await reloadQueue(true);
      setSelectedNoteId(note.id);
      if (payload.draft) {
        loadDraftIntoEditor(payload.draft);
        setStatusMessage(
          `Prepared ${payload.preparation.outcome} draft ${payload.draft.id} (rev ${payload.draft.revision}). Compare with source note before publishing.`,
        );
      } else {
        openManualDraftForNote(note);
        setStatusMessage(
          `Preparation returned "${payload.preparation.outcome}". Raw note ${note.id} is intact and ready for manual drafting.`,
        );
      }
    } catch {
      setErrorMessage("Network failure while preparing draft. Raw note remains preserved for manual drafting.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateManualDraft(event: FormEvent) {
    event.preventDefault();
    if (!activeNote) return;
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const response = await fetch(`/api/dispatch/guides/notes/${encodeURIComponent(activeNote.id)}/drafts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleInput,
          guidance: guidanceInput,
          uncertainty: parseUncertaintyText(uncertaintyInput),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        draft?: GuideDraft;
        errors?: Array<{ message?: string }>;
      };
      if (!response.ok || !payload.draft) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Could not save manual draft.");
        return;
      }
      await reloadQueue(true);
      loadDraftIntoEditor(payload.draft);
      setStatusMessage(`Manual draft ${payload.draft.id} saved for review.`);
    } catch {
      setErrorMessage("Network error saving manual draft.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdits(event: FormEvent) {
    event.preventDefault();
    if (!activeDraft) return;
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    try {
      const response = await fetch(`/api/dispatch/guides/drafts/${encodeURIComponent(activeDraft.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedRevision: activeDraft.revision,
          title: titleInput,
          guidance: guidanceInput,
          uncertainty: parseUncertaintyText(uncertaintyInput),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        draft?: GuideDraft;
        errors?: Array<{ message?: string }>;
      };
      if (response.status === 409) {
        // Preserve unsaved local edits in titleInput/guidanceInput/uncertaintyInput (S18-14 / S18-15).
        setConflictActive(true);
        setErrorMessage(
          payload.errors?.[0]?.message ??
            "Conflict detected: your local edits are preserved. Reload latest state and compare before retrying.",
        );
        return;
      }
      if (!response.ok || !payload.draft) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Could not update draft.");
        return;
      }
      await reloadQueue(true);
      loadDraftIntoEditor(payload.draft);
      setStatusMessage(`Saved draft edits (now revision ${payload.draft.revision}).`);
    } catch {
      setErrorMessage("Network error saving edits; local changes remain in the form.");
    } finally {
      setBusy(false);
    }
  }

  async function handleApprovePublish() {
    if (!activeDraft) return;
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    try {
      const expectedPublishedVersion = currentPublishedForNote ? currentPublishedForNote.version : 0;
      const response = await fetch(`/api/dispatch/guides/drafts/${encodeURIComponent(activeDraft.id)}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedDraftRevision: activeDraft.revision,
          expectedPublishedVersion,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        draft?: GuideDraft;
        publishedGuide?: PublishedLocationGuide;
        supersededGuide?: PublishedLocationGuide | null;
        errors?: Array<{ message?: string }>;
      };
      if (response.status === 409) {
        setConflictActive(true);
        setErrorMessage(
          payload.errors?.[0]?.message ??
            "Publication blocked by stale draft or guide version. Local edits are preserved; reload latest to compare.",
        );
        return;
      }
      if (!response.ok || !payload.draft || !payload.publishedGuide) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Could not approve and publish guide.");
        return;
      }
      await reloadQueue(true);
      loadDraftIntoEditor(payload.draft);
      setStatusMessage(
        `Published ${payload.publishedGuide.id} (v${payload.publishedGuide.version})` +
          (payload.supersededGuide ? `, superseding v${payload.supersededGuide.version}.` : ".") +
          " Audit event recorded.",
      );
    } catch {
      setErrorMessage("Network error during publication.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRejectDraft(event: FormEvent) {
    event.preventDefault();
    if (!activeDraft) return;
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    try {
      const response = await fetch(`/api/dispatch/guides/drafts/${encodeURIComponent(activeDraft.id)}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedDraftRevision: activeDraft.revision,
          reason: rejectReason,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        draft?: GuideDraft;
        errors?: Array<{ message?: string }>;
      };
      if (response.status === 409) {
        setConflictActive(true);
        setErrorMessage(
          payload.errors?.[0]?.message ??
            "Rejection blocked by concurrent review update. Reload latest state and compare.",
        );
        return;
      }
      if (!response.ok || !payload.draft) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Provide a valid rejection reason.");
        return;
      }
      await reloadQueue(true);
      loadDraftIntoEditor(payload.draft);
      setStatusMessage(
        `Draft ${payload.draft.id} rejected. Source raw note and existing published guide remain intact.`,
      );
    } catch {
      setErrorMessage("Network error rejecting draft.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.workspace}>
      <div>
        <Link className={s.back} href="/dispatch">
          ← Delivery monitoring
        </Link>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Dispatcher workspace · UC18</p>
        <h1 className="text-2xl font-bold text-slate-900">Location notes, guide review and publication</h1>
      </div>

      <section className={s.notice} role="note" data-screen-id="S18-06">
        <strong>Phase 1 Fixture Mode:</strong> Using <code>{data.adapter.name}</code> ({data.adapter.mode}) and
        fixture-backed storage aligned with <code>pa5-shared-data-contract-v0.1.json</code>. Persistence schema (
        <code>BOOYAH-47</code>), audit table (<code>BOOYAH-48</code>), and live AI inference (<code>BOOYAH-50</code>)
        connect at the 14 Dec hookup.
      </section>

      {statusMessage && (
        <section className={s.bannerSuccess} role="status">
          {statusMessage}
        </section>
      )}

      {errorMessage && (
        <section className={s.bannerError} role="alert">
          <p>{errorMessage}</p>
          {conflictActive && (
            <div className="mt-2">
              <button
                type="button"
                className={s.btn}
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void reloadQueue(false).finally(() => {
                    setBusy(false);
                    setConflictActive(false);
                    setErrorMessage("");
                    setStatusMessage("Reloaded latest server state for comparison.");
                  });
                }}
              >
                Reload latest &amp; compare
              </button>
            </div>
          )}
        </section>
      )}

      <div className={s.grid}>
        <section className={s.card} aria-labelledby="notes-queue-heading">
          <h2 id="notes-queue-heading">Saved raw notes ({data.notes.length})</h2>
          <label className={s.field}>
            <span>AI adapter fixture outcome</span>
            <select
              aria-label="AI adapter fixture outcome"
              value={simulateOutcome}
              onChange={(event) => setSimulateOutcome(event.target.value as "" | GuideSimulatedOutcome)}
            >
              <option value="">Contract default (per note)</option>
              <option value="success">Simulate success</option>
              <option value="missing-fact">Simulate missing-fact</option>
              <option value="timeout">Simulate timeout (manual fallback)</option>
            </select>
          </label>

          <ul className={s.noteList}>
            {data.notes.map((note) => {
              const noteDrafts = data.drafts.filter((draft) => draft.noteId === note.id);
              const notePreps = data.preparations.filter((prep) => prep.noteId === note.id);
              const latestPrep = notePreps[0];
              const isSelected = activeNote?.id === note.id;
              return (
                <li key={note.id} className={`${s.noteItem} ${isSelected ? s.noteItemSelected : ""}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{note.location}</strong>
                    <span className={s.meta}>{note.id}</span>
                  </div>
                  <p className="text-sm text-slate-800">{note.rawText}</p>
                  {latestPrep && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={outcomeBadgeClass(latestPrep.outcome)}>Prep: {latestPrep.outcome}</span>
                      {latestPrep.manualFallback && <span className={s.meta}>Manual fallback required</span>}
                    </div>
                  )}
                  <div className={s.rowActions}>
                    <button
                      type="button"
                      className={s.btnPrimary}
                      disabled={busy}
                      onClick={() => void handlePrepareNote(note)}
                    >
                      Prepare draft
                    </button>
                    <button
                      type="button"
                      className={s.btn}
                      disabled={busy}
                      onClick={() => openManualDraftForNote(note)}
                    >
                      Draft manually
                    </button>
                  </div>
                  {noteDrafts.length > 0 && (
                    <div className="space-y-1 border-t border-slate-200 pt-2">
                      <p className={s.meta}>Drafts for this note:</p>
                      <div className={s.rowActions}>
                        {noteDrafts.map((draft) => (
                          <button
                            key={draft.id}
                            type="button"
                            className={s.btn}
                            onClick={() => loadDraftIntoEditor(draft)}
                          >
                            {draft.id} ({draft.origin} · {draft.status} · rev {draft.revision})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className={s.card} aria-labelledby="review-console-heading">
          <h2 id="review-console-heading">Review &amp; publication console</h2>

          {!activeNote && <p>Select a raw note or draft from the queue to inspect and publish.</p>}

          {activeNote && (
            <>
              <div className={s.compare}>
                <div className={s.box}>
                  <p className={s.meta}>Verbatim raw note ({activeNote.id})</p>
                  <p className="mt-1 font-medium text-slate-900">{activeNote.rawText}</p>
                  <p className={`${s.meta} mt-2`}>
                    Author: {activeNote.authorId} · Key: <code>{activeNote.addressKey}</code>
                  </p>
                </div>

                <div className={s.box}>
                  <p className={s.meta}>Current published guide</p>
                  {currentPublishedForNote ? (
                    <>
                      <p className="mt-1 font-medium text-slate-900">
                        {currentPublishedForNote.id} (v{currentPublishedForNote.version})
                      </p>
                      <p className="mt-1 text-sm text-slate-800">{currentPublishedForNote.guidance}</p>
                    </>
                  ) : (
                    <p className="mt-1 text-sm text-slate-600">No published guide yet (version 0).</p>
                  )}
                </div>
              </div>

              {latestPrepForNote?.errorMessage && (
                <p className={`${s.notice} text-sm`}>{latestPrepForNote.errorMessage}</p>
              )}

              {manualModeNoteId && !activeDraft && (
                <form onSubmit={handleCreateManualDraft} data-screen-id="S18-07">
                  <h3>New manual draft</h3>
                  <label className={s.field}>
                    <span>Guide title</span>
                    <input
                      type="text"
                      value={titleInput}
                      onChange={(event) => setTitleInput(event.target.value)}
                      required
                    />
                  </label>
                  <label className={s.field}>
                    <span>Published guidance draft (grounded in source note)</span>
                    <textarea
                      rows={4}
                      value={guidanceInput}
                      onChange={(event) => setGuidanceInput(event.target.value)}
                      required
                    />
                  </label>
                  <label className={s.field}>
                    <span>Uncertainty flags (comma-separated, optional)</span>
                    <input
                      type="text"
                      value={uncertaintyInput}
                      onChange={(event) => setUncertaintyInput(event.target.value)}
                      placeholder="e.g. parking, reception"
                    />
                  </label>
                  <div className={`${s.rowActions} mt-3`}>
                    <button type="submit" className={s.btnPrimary} disabled={busy}>
                      Create manual draft
                    </button>
                  </div>
                </form>
              )}

              {activeDraft && (
                <div data-screen-id={activeDraft.status === "REJECTED" ? "S18-13" : "S18-02"}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={outcomeBadgeClass(activeDraft.status)}>
                      {activeDraft.status} · rev {activeDraft.revision}
                    </span>
                    <span className={s.meta}>
                      Origin: {activeDraft.origin} · Visibility: {activeDraft.visibility}
                    </span>
                  </div>

                  {activeDraft.facts.length > 0 && (
                    <div className={`${s.box} mt-3`}>
                      <p className={s.meta}>Extracted source facts</p>
                      <ul className="mt-1 list-disc pl-5 text-sm">
                        {activeDraft.facts.map((fact, idx) => (
                          <li key={`${fact.field}-${idx}`}>
                            <strong>{fact.field}:</strong> {fact.sourceExcerpt}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeDraft.uncertainty.length > 0 && (
                    <div className={`${s.notice} mt-3 text-sm`}>
                      <strong>Flagged missing/uncertain context:</strong> {activeDraft.uncertainty.join(", ")}
                    </div>
                  )}

                  <form onSubmit={handleSaveEdits}>
                    <label className={s.field}>
                      <span>Draft title</span>
                      <input
                        type="text"
                        value={titleInput}
                        onChange={(event) => setTitleInput(event.target.value)}
                        disabled={activeDraft.status !== "UNAPPROVED" || busy}
                        required
                      />
                    </label>
                    <label className={s.field}>
                      <span>Draft guidance</span>
                      <textarea
                        rows={4}
                        value={guidanceInput}
                        onChange={(event) => setGuidanceInput(event.target.value)}
                        disabled={activeDraft.status !== "UNAPPROVED" || busy}
                        required
                      />
                    </label>
                    <label className={s.field}>
                      <span>Uncertainty flags (comma-separated)</span>
                      <input
                        type="text"
                        value={uncertaintyInput}
                        onChange={(event) => setUncertaintyInput(event.target.value)}
                        disabled={activeDraft.status !== "UNAPPROVED" || busy}
                      />
                    </label>

                    {activeDraft.status === "UNAPPROVED" && (
                      <>
                        {hasUnsavedChanges && (
                          <p className={`${s.notice} mt-3 text-sm`} role="status">
                            Save draft edits before approving so the published guide matches your changes.
                          </p>
                        )}
                        <div className={`${s.rowActions} mt-3`}>
                          <button type="submit" className={s.btn} disabled={busy}>
                            Save edits
                          </button>
                          <button
                            type="button"
                            className={s.btnPrimary}
                            disabled={busy || hasUnsavedChanges}
                            onClick={() => setConfirmMode("approve")}
                          >
                            Approve &amp; publish…
                          </button>
                          <button
                            type="button"
                            className={s.btnDanger}
                            disabled={busy}
                            onClick={() => setConfirmMode("reject")}
                          >
                            Reject draft…
                          </button>
                        </div>
                      </>
                    )}
                  </form>

                  {confirmMode === "approve" && activeDraft.status === "UNAPPROVED" && !hasUnsavedChanges && (
                    <section className={`${s.box} mt-3`} data-screen-id="S18-10">
                      <h3>Confirm publication</h3>
                      <p className="text-sm text-slate-700">
                        Approving draft {activeDraft.id} (rev {activeDraft.revision}) will publish version v
                        {(currentPublishedForNote?.version ?? 0) + 1}
                        {currentPublishedForNote
                          ? ` and supersede v${currentPublishedForNote.version}.`
                          : " for same-hub Riders."}
                      </p>
                      <div className={`${s.rowActions} mt-2`}>
                        <button
                          type="button"
                          className={s.btnPrimary}
                          disabled={busy}
                          onClick={() => void handleApprovePublish()}
                        >
                          Confirm Approve &amp; Publish
                        </button>
                        <button
                          type="button"
                          className={s.btn}
                          disabled={busy}
                          onClick={() => setConfirmMode("none")}
                        >
                          Cancel
                        </button>
                      </div>
                    </section>
                  )}

                  {confirmMode === "reject" && activeDraft.status === "UNAPPROVED" && (
                    <form className={`${s.box} mt-3`} onSubmit={handleRejectDraft} data-screen-id="S18-11">
                      <h3>Reject draft with reason</h3>
                      <label className={s.field}>
                        <span>Rejection reason (required)</span>
                        <textarea
                          rows={2}
                          value={rejectReason}
                          onChange={(event) => setRejectReason(event.target.value)}
                          placeholder="e.g. Omitted visitor parking instruction present in raw note."
                          required
                        />
                      </label>
                      <div className={`${s.rowActions} mt-2`}>
                        <button type="submit" className={s.btnDanger} disabled={busy}>
                          Confirm Rejection
                        </button>
                        <button
                          type="button"
                          className={s.btn}
                          disabled={busy}
                          onClick={() => setConfirmMode("none")}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <section className={s.card} aria-labelledby="published-history-heading">
        <h2 id="published-history-heading">Published guides ({data.publishedGuides.length})</h2>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Location</th>
                <th>Version</th>
                <th>Status</th>
                <th>Provenance</th>
                <th>Guidance</th>
              </tr>
            </thead>
            <tbody>
              {data.publishedGuides.map((guide) => (
                <tr key={guide.id}>
                  <td><code>{guide.id}</code></td>
                  <td>{guide.location}</td>
                  <td>v{guide.version}</td>
                  <td>{guide.isCurrent ? "Current" : "Superseded"}</td>
                  <td>
                    Note: <code>{guide.sourceNoteId ?? "—"}</code>
                    {guide.sourceDraftId ? ` · Draft ${guide.sourceDraftId} r${guide.sourceDraftRevision}` : ""}
                  </td>
                  <td>{guide.guidance}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={s.card} aria-labelledby="decisions-audit-heading">
        <h2 id="decisions-audit-heading">
          Review decisions ({data.decisions.length}) &amp; Audit events ({data.auditEvents.length})
        </h2>
        <div className={s.compare}>
          <div className={s.box}>
            <h3>Review decisions</h3>
            <ul className="mt-1 space-y-2 text-sm">
              {data.decisions.map((decision) => (
                <li key={decision.id}>
                  <span className={outcomeBadgeClass(decision.outcome)}>{decision.outcome}</span>{" "}
                  <strong>{decision.draftId}</strong> (rev {decision.draftRevision}) by {decision.reviewerId} ·{" "}
                  {formatDateTime(decision.decidedAt)}
                  {decision.reason ? ` — "${decision.reason}"` : ""}
                </li>
              ))}
            </ul>
          </div>
          <div className={s.box}>
            <h3>Audit hook records (N18)</h3>
            <ul className="mt-1 space-y-2 text-sm">
              {data.auditEvents.map((event) => (
                <li key={event.id}>
                  <code>{event.action}</code> · resource <code>{event.resourceId}</code> · actor{" "}
                  <code>{event.actorId}</code> · {formatDateTime(event.occurredAt)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

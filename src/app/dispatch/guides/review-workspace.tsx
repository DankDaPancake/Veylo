"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  buildInitialManualDraftInputs,
  buildUpdateDraftPatchPayload,
  cloneEditableUncertaintyFlags,
  hasDraftEditorChanges,
  toNormalizedUncertaintyFlags,
  type EditableUncertaintyFlag,
} from "@/lib/guides/editor-helpers";
import type { DispatcherGuideQueuePayload } from "@/lib/guides/service";
import type {
  GuideDraft,
  GuidePreparationRecord,
  GuideSimulatedOutcome,
  GuideUncertaintyFlag,
  GuideUncertaintyKind,
  LocationRawNote,
  PublishedLocationGuide,
} from "@/lib/guides/types";
import { findPrivateGuideDetails, type PrivateDetailFinding } from "@/lib/guides/validation";
import s from "./guides.module.css";

type Props = {
  initialData: DispatcherGuideQueuePayload;
};

type ConfirmMode = "none" | "approve" | "reject";

type ConflictComparison = {
  latestDraft: GuideDraft | null;
  latestPublished: PublishedLocationGuide | null;
};

function formatDateTime(iso: string): string {
  return iso.replace("T", " ").slice(0, 19) + " UTC";
}

function outcomeBadgeClass(outcome: string): string {
  if (outcome === "success" || outcome === "APPROVED" || outcome === "approved") return s.badge;
  if (outcome === "missing-fact" || outcome === "UNAPPROVED") return `${s.badge} ${s.badgeWarn}`;
  return `${s.badge} ${s.badgeDanger}`;
}

function makePrepRequestId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `prep-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function renderUncertaintyFlagList(flags: readonly GuideUncertaintyFlag[]) {
  if (!flags.length) return null;
  return (
    <ul className="mt-1 space-y-1 text-sm">
      {flags.map((flag, idx) => (
        <li key={`${flag.field}-${flag.kind}-${idx}`}>
          <span className={outcomeBadgeClass(flag.kind === "missing" ? "missing-fact" : "ambiguous")}>
            {flag.field} · {flag.kind}
          </span>
          {flag.sourceExcerpt ? ` — “${flag.sourceExcerpt}”` : " — omitted in source note"}
        </li>
      ))}
    </ul>
  );
}

function renderPrivateDetailsAlert(warnings: readonly PrivateDetailFinding[]) {
  if (!warnings.length) return null;
  return (
    <div className={`${s.bannerError} mt-3 text-sm`} role="alert">
      <strong>Private details detected:</strong>
      <ul className="mt-1 list-disc pl-5">
        {warnings.map((warning, idx) => (
          <li key={`${warning.field}-${warning.category}-${idx}`}>
            <span className="font-semibold">{warning.field}:</span> {warning.message}
          </li>
        ))}
      </ul>
    </div>
  );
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
  const [uncertaintyFlagsInput, setUncertaintyFlagsInput] = useState<EditableUncertaintyFlag[]>(() =>
    cloneEditableUncertaintyFlags(activeDraft?.uncertaintyFlags ?? []),
  );

  const [confirmMode, setConfirmMode] = useState<ConfirmMode>("none");
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [preparingNoteId, setPreparingNoteId] = useState<string | null>(null);
  const prepareAbortRef = useRef<AbortController | null>(null);
  const prepareTokenRef = useRef<number>(0);
  const queueRefreshTokenRef = useRef<number>(0);
  const queueRefreshAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      prepareTokenRef.current += 1;
      prepareAbortRef.current?.abort();
      prepareAbortRef.current = null;
      queueRefreshTokenRef.current += 1;
      queueRefreshAbortRef.current?.abort();
      queueRefreshAbortRef.current = null;
    };
  }, []);

  function cancelInFlightPreparation(reason: "manual-fallback" | "user-cancel" | "context-switch"): boolean {
    const activeNoteId = preparingNoteId;
    const activeController = prepareAbortRef.current;
    if (!activeNoteId && !activeController) {
      return false;
    }
    prepareTokenRef.current += 1;
    prepareAbortRef.current = null;
    activeController?.abort();
    setPreparingNoteId(null);
    if (reason === "user-cancel") {
      setErrorMessage("");
      setStatusMessage(
        activeNoteId
          ? `Cancelled AI preparation for note ${activeNoteId}. Raw note remains preserved for manual drafting.`
          : "Cancelled AI preparation. Raw note remains preserved for manual drafting.",
      );
    }
    return true;
  }

  function invalidatePreparationForEditing() {
    if (prepareAbortRef.current || preparingNoteId) {
      cancelInFlightPreparation("context-switch");
    }
  }
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [conflictActive, setConflictActive] = useState(false);
  const [conflictComparison, setConflictComparison] = useState<ConflictComparison | null>(null);

  const isFixtureMode = data.adapter.mode === "fixture";
  const isPrismaStorage = data.storageMode === "prisma";

  const currentPublishedForNote: PublishedLocationGuide | undefined = activeNote
    ? data.publishedGuides.find((item) => item.addressKey === activeNote.addressKey && item.isCurrent)
    : undefined;

  const latestPrepForNote: GuidePreparationRecord | undefined = activeNote
    ? data.preparations.find((item) => item.noteId === activeNote.id)
    : undefined;

  const hasUnsavedChanges = Boolean(
    activeDraft &&
      hasDraftEditorChanges(activeDraft, {
        title: titleInput,
        guidance: guidanceInput,
        uncertaintyFlags: uncertaintyFlagsInput,
      }),
  );

  const privateDetailWarnings = findPrivateGuideDetails({
    title: titleInput,
    guidance: guidanceInput,
    location: activeDraft?.location ?? activeNote?.location,
    addressKey: activeDraft?.addressKey ?? activeNote?.addressKey,
  });
  const activeDraftPrivateWarnings = activeDraft
    ? findPrivateGuideDetails({
        title: activeDraft.title,
        guidance: activeDraft.guidance,
        location: activeDraft.location,
        addressKey: activeDraft.addressKey,
      })
    : [];

  function loadDraftIntoEditor(draft: GuideDraft) {
    setManualModeNoteId("");
    setSelectedNoteId(draft.noteId);
    setSelectedDraftId(draft.id);
    setTitleInput(draft.title);
    setGuidanceInput(draft.guidance);
    setUncertaintyFlagsInput(cloneEditableUncertaintyFlags(draft.uncertaintyFlags));
    setConfirmMode("none");
    setRejectReason("");
    setConflictActive(false);
    setConflictComparison(null);
  }

  function handleSelectDraft(draft: GuideDraft) {
    const cancelledPrep = cancelInFlightPreparation("context-switch");
    loadDraftIntoEditor(draft);
    if (cancelledPrep) {
      setErrorMessage("");
      setStatusMessage(`Cancelled in-flight preparation and opened draft ${draft.id}.`);
    }
  }

  function openManualDraftForNote(note: LocationRawNote, keepInputs = false, cancelInFlight = true) {
    const cancelledPrep = cancelInFlight ? cancelInFlightPreparation("manual-fallback") : false;
    setSelectedNoteId(note.id);
    setSelectedDraftId("");
    setManualModeNoteId(note.id);
    if (!keepInputs) {
      const initial = buildInitialManualDraftInputs(note);
      setTitleInput(initial.title);
      setGuidanceInput(initial.guidance);
      setUncertaintyFlagsInput(cloneEditableUncertaintyFlags(initial.uncertaintyFlags));
    }
    setConfirmMode("none");
    setRejectReason("");
    setConflictActive(false);
    setConflictComparison(null);
    setErrorMessage("");
    setStatusMessage(
      cancelledPrep
        ? `Cancelled in-flight preparation and opened manual drafting for note ${note.id}. Raw note remains preserved.`
        : `Manual drafting started for note ${note.id}. Author reusable building guidance and omit private door codes or recipient details.`,
    );
  }

  function addUncertaintyFlagRow() {
    invalidatePreparationForEditing();
    setUncertaintyFlagsInput((prev) => [...prev, { field: "", kind: "missing", sourceExcerpt: "" }]);
  }

  function updateUncertaintyFlagRow(index: number, patch: Partial<EditableUncertaintyFlag>) {
    invalidatePreparationForEditing();
    setUncertaintyFlagsInput((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  }

  function removeUncertaintyFlagRow(index: number) {
    invalidatePreparationForEditing();
    setUncertaintyFlagsInput((prev) => prev.filter((_, idx) => idx !== index));
  }

  function renderUncertaintyFlagsEditor(disabled: boolean) {
    return (
      <div className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900">Structured uncertainty flags</span>
          {!disabled && (
            <button type="button" className={s.btn} onClick={addUncertaintyFlagRow}>
              + Add uncertainty flag
            </button>
          )}
        </div>
        {uncertaintyFlagsInput.length === 0 ? (
          <p className={`${s.meta} mt-1`}>No uncertainty flags.</p>
        ) : (
          <div className={s.flagList}>
            {uncertaintyFlagsInput.map((flag, idx) => (
              <div key={idx} className={s.flagRow}>
                <input
                  type="text"
                  list="guide-uncertainty-fields"
                  aria-label={`Uncertainty field ${idx + 1}`}
                  value={flag.field}
                  onChange={(event) => updateUncertaintyFlagRow(idx, { field: event.target.value })}
                  placeholder="Field (e.g. parking)"
                  maxLength={64}
                  disabled={disabled}
                  required
                />
                <select
                  aria-label={`Uncertainty kind ${idx + 1}`}
                  value={flag.kind}
                  onChange={(event) =>
                    updateUncertaintyFlagRow(idx, { kind: event.target.value as GuideUncertaintyKind })
                  }
                  disabled={disabled}
                >
                  <option value="missing">missing</option>
                  <option value="ambiguous">ambiguous</option>
                </select>
                <input
                  type="text"
                  aria-label={`Uncertainty source excerpt ${idx + 1}`}
                  value={flag.sourceExcerpt}
                  onChange={(event) => updateUncertaintyFlagRow(idx, { sourceExcerpt: event.target.value })}
                  placeholder="Source excerpt (optional; commas preserved)"
                  maxLength={500}
                  disabled={disabled}
                />
                {!disabled && (
                  <button
                    type="button"
                    className={s.btn}
                    onClick={() => removeUncertaintyFlagRow(idx)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  async function reloadQueue(
    preserveEditor: boolean,
    options?: { prepareToken?: number; signal?: AbortSignal; deferApply?: boolean },
  ): Promise<DispatcherGuideQueuePayload | null> {
    const isPrepareSuperseded = () =>
      Boolean(options?.signal?.aborted) ||
      (options?.prepareToken !== undefined && prepareTokenRef.current !== options.prepareToken);

    if (isPrepareSuperseded()) {
      return null;
    }

    const refreshToken = ++queueRefreshTokenRef.current;
    queueRefreshAbortRef.current?.abort();
    const controller = new AbortController();
    queueRefreshAbortRef.current = controller;

    const onParentAbort = () => controller.abort();
    options?.signal?.addEventListener("abort", onParentAbort, { once: true });

    const isStale = () =>
      queueRefreshTokenRef.current !== refreshToken ||
      controller.signal.aborted ||
      isPrepareSuperseded();

    try {
      const response = await fetch("/api/dispatch/guides", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (isStale()) {
        return null;
      }
      if (!response.ok) {
        setErrorMessage("Failed to reload Dispatcher review queue. Retry reload.");
        return null;
      }
      const fresh = (await response.json()) as DispatcherGuideQueuePayload;
      if (isStale()) {
        return null;
      }
      if (options?.deferApply) {
        return fresh;
      }
      setData(fresh);
      if (!preserveEditor && selectedDraftId) {
        const updated = fresh.drafts.find((item) => item.id === selectedDraftId);
        if (updated) {
          loadDraftIntoEditor(updated);
        }
      }
      return fresh;
    } catch (error) {
      if (isStale() || (error instanceof Error && error.name === "AbortError")) {
        return null;
      }
      setErrorMessage("Network error while reloading Dispatcher review queue. Retry reload.");
      return null;
    } finally {
      options?.signal?.removeEventListener("abort", onParentAbort);
      if (queueRefreshAbortRef.current === controller) {
        queueRefreshAbortRef.current = null;
      }
    }
  }

  async function refreshAfterDraftWrite(savedDraft: GuideDraft): Promise<GuideDraft | null> {
    const pendingRefresh = reloadQueue(true, { deferApply: true });
    const refreshToken = queueRefreshTokenRef.current;
    const fresh = await pendingRefresh;
    if (queueRefreshTokenRef.current !== refreshToken) {
      return null;
    }

    const latestDraft = fresh?.drafts.find((draft) => draft.id === savedDraft.id);
    if (fresh && latestDraft && latestDraft.revision >= savedDraft.revision) {
      setData(fresh);
      loadDraftIntoEditor(latestDraft);
      return latestDraft;
    }

    if (fresh && !latestDraft) {
      setData(fresh);
      setSelectedDraftId("");
      setSelectedNoteId(savedDraft.noteId);
      setManualModeNoteId("");
      setTitleInput("");
      setGuidanceInput("");
      setUncertaintyFlagsInput([]);
      setConfirmMode("none");
      setRejectReason("");
      setConflictActive(false);
      setConflictComparison(null);
      setErrorMessage(`Draft ${savedDraft.id} was saved but is no longer in the review queue.`);
      return null;
    }

    // A successful write is safe to display with its own revision even when the queue cannot catch up.
    setData((current) => ({
      ...current,
      drafts: current.drafts.some((draft) => draft.id === savedDraft.id)
        ? current.drafts.map((draft) => draft.id === savedDraft.id ? savedDraft : draft)
        : [savedDraft, ...current.drafts],
    }));
    loadDraftIntoEditor(savedDraft);
    const refreshProblem = fresh ? "the queue returned an older revision" : "the queue could not be refreshed";
    setErrorMessage(
      `Draft ${savedDraft.id} was saved at revision ${savedDraft.revision}, but ${refreshProblem}. Reload the page to refresh the queue.`,
    );
    return null;
  }

  async function handlePrepareNote(note: LocationRawNote) {
    cancelInFlightPreparation("manual-fallback");
    const token = ++prepareTokenRef.current;
    const controller = new AbortController();
    prepareAbortRef.current = controller;
    setPreparingNoteId(note.id);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    setConflictComparison(null);
    try {
      const body: Record<string, string> = { requestId: makePrepRequestId() };
      if (isFixtureMode && simulateOutcome) {
        body.simulateOutcome = simulateOutcome;
      }
      const response = await fetch(`/api/dispatch/guides/notes/${encodeURIComponent(note.id)}/prepare`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (prepareTokenRef.current !== token) {
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as {
        preparation?: GuidePreparationRecord;
        draft?: GuideDraft | null;
        manualFallbackRequired?: boolean;
        errors?: Array<{ message?: string }>;
      };
      if (prepareTokenRef.current !== token) {
        return;
      }
      if (!response.ok || !payload.preparation) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Preparation request failed.");
        return;
      }
      const fresh = await reloadQueue(true, { prepareToken: token, signal: controller.signal, deferApply: true });
      if (prepareTokenRef.current !== token || !fresh) {
        return;
      }
      if (payload.draft) {
        const draftId = payload.draft.id;
        const latestDraft = fresh.drafts.find((draft) => draft.id === draftId);
        if (!latestDraft) {
          setErrorMessage("The prepared draft is no longer in the review queue.");
          return;
        }
        setData(fresh);
        loadDraftIntoEditor(latestDraft);
        setStatusMessage(
          `Prepared ${payload.preparation.outcome} draft ${latestDraft.id} (rev ${latestDraft.revision}) via ${payload.preparation.adapterName}. Compare with source note before publishing.`,
        );
      } else {
        setData(fresh);
        openManualDraftForNote(note, false, false);
        setStatusMessage(
          `Preparation returned "${payload.preparation.outcome}"` +
            (payload.preparation.errorCode ? ` (${payload.preparation.errorCode})` : "") +
            `. Raw note ${note.id} is intact and ready for manual drafting.`,
        );
      }
    } catch (error) {
      if (
        prepareTokenRef.current !== token ||
        controller.signal.aborted ||
        (error instanceof Error && error.name === "AbortError")
      ) {
        return;
      }
      setErrorMessage("Network failure while preparing draft. Raw note remains preserved for manual drafting.");
    } finally {
      if (prepareTokenRef.current === token) {
        prepareAbortRef.current = null;
        setPreparingNoteId(null);
      }
    }
  }

  async function handleCreateManualDraft(event: FormEvent) {
    event.preventDefault();
    if (!activeNote) return;
    cancelInFlightPreparation("context-switch");
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const normalizedFlags = toNormalizedUncertaintyFlags(uncertaintyFlagsInput);
      const response = await fetch(`/api/dispatch/guides/notes/${encodeURIComponent(activeNote.id)}/drafts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: titleInput,
          guidance: guidanceInput,
          ...(normalizedFlags.length > 0 ? { uncertaintyFlags: normalizedFlags } : {}),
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
      const refreshedDraft = await refreshAfterDraftWrite(payload.draft);
      if (refreshedDraft) {
        setStatusMessage(`Manual draft ${refreshedDraft.id} saved for review.`);
      }
    } catch {
      setErrorMessage("Network error saving manual draft.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdits(event: FormEvent) {
    event.preventDefault();
    if (!activeDraft) return;
    cancelInFlightPreparation("context-switch");
    const patchBody = buildUpdateDraftPatchPayload(activeDraft, {
      title: titleInput,
      guidance: guidanceInput,
      uncertaintyFlags: uncertaintyFlagsInput,
    });
    if (
      patchBody.title === undefined &&
      patchBody.guidance === undefined &&
      patchBody.uncertaintyFlags === undefined
    ) {
      setStatusMessage("No draft changes to save.");
      return;
    }

    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    setConflictComparison(null);
    try {
      const response = await fetch(`/api/dispatch/guides/drafts/${encodeURIComponent(activeDraft.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patchBody),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        draft?: GuideDraft;
        errors?: Array<{ message?: string }>;
      };
      if (response.status === 409) {
        setConflictActive(true);
        setErrorMessage(
          payload.errors?.[0]?.message ??
            "Conflict detected: your local edits are preserved. Reload latest state to compare before saving.",
        );
        return;
      }
      if (!response.ok || !payload.draft) {
        setErrorMessage(payload.errors?.[0]?.message ?? "Could not update draft.");
        return;
      }
      const refreshedDraft = await refreshAfterDraftWrite(payload.draft);
      if (refreshedDraft) {
        setStatusMessage(`Saved draft edits (now revision ${refreshedDraft.revision}).`);
      }
    } catch {
      setErrorMessage("Network error saving edits; local changes remain in the form.");
    } finally {
      setBusy(false);
    }
  }

  async function handleApprovePublish() {
    if (!activeDraft) return;
    cancelInFlightPreparation("context-switch");
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    setConflictComparison(null);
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
      if (response.status === 400) {
        setConfirmMode("none");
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
    cancelInFlightPreparation("context-switch");
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    setConflictActive(false);
    setConflictComparison(null);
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

  async function handleReloadLatestForComparison() {
    cancelInFlightPreparation("context-switch");
    setBusy(true);
    try {
      // Preserve unsaved local editor values while fetching the newest server state (Review #3).
      const fresh = await reloadQueue(true);
      if (!fresh) {
        setConflictActive(true);
        return;
      }
      const latestDraft = selectedDraftId
        ? fresh.drafts.find((item) => item.id === selectedDraftId) ?? null
        : null;
      const latestPublished = activeNote
        ? fresh.publishedGuides.find((item) => item.addressKey === activeNote.addressKey && item.isCurrent) ?? null
        : null;
      setConflictActive(false);
      setErrorMessage("");
      setConflictComparison({ latestDraft, latestPublished });
      setStatusMessage(
        "Loaded latest server revision for comparison while keeping your local edits in the editor below.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.workspace}>
      <datalist id="guide-uncertainty-fields">
        <option value="entrance" />
        <option value="parking" />
        <option value="access" />
        <option value="reception" />
        <option value="other" />
      </datalist>
      <div>
        <Link className={s.back} href="/dispatch">
          ← Delivery monitoring
        </Link>
        <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Dispatcher workspace · UC18</p>
        <h1 className="text-2xl font-bold text-slate-900">Location notes, guide review and publication</h1>
      </div>

      <section className={s.notice} role="note" data-screen-id={isFixtureMode ? "S18-06" : "S18-01"}>
        {isPrismaStorage ? (
          isFixtureMode ? (
            <>
              <strong>PostgreSQL + Fixture Normalizer Active (<code>VEYLO_F07_MODE=fixture</code>):</strong> Notes,
              preparations, drafts, guide versions, PA4 projections, and N18 <code>guide-publication</code> audit
              events persist in PostgreSQL, using <code>{data.adapter.name}</code> fixture normalization.
            </>
          ) : (
            <>
              <strong>Live F07 Adapter + PostgreSQL Storage Active:</strong> Using <code>{data.adapter.name}</code>{" "}
              (<code>BOOYAH-50</code>) with durable PostgreSQL storage (<code>BOOYAH-47</code>) and transactional N18{" "}
              <code>guide-publication</code> audit logging (<code>BOOYAH-48</code>). Manual drafting remains available on
              any AI timeout or error.
            </>
          )
        ) : isFixtureMode ? (
          <>
            <strong>Fixture Mode Active (<code>VEYLO_GUIDES_STORAGE=fixture</code>):</strong> Using{" "}
            <code>{data.adapter.name}</code> and in-memory fixture storage aligned with{" "}
            <code>pa5-shared-data-contract-v0.1.json</code>.
          </>
        ) : (
          <>
            <strong>Live F07 Adapter + Fixture Storage (<code>VEYLO_GUIDES_STORAGE=fixture</code>):</strong> Using{" "}
            <code>{data.adapter.name}</code> (<code>BOOYAH-50</code>) with in-memory fixture storage. Manual drafting
            remains available on any AI timeout or error.
          </>
        )}
      </section>

      {preparingNoteId && (
        <section
          className={s.notice}
          role="status"
          aria-live="polite"
          data-screen-id="S18-01"
          data-preparation-note-id={preparingNoteId}
        >
          Preparing AI draft for note <code>{preparingNoteId}</code>… You can cancel preparation or start{" "}
          <strong>Draft manually</strong> without waiting.
        </section>
      )}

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
                onClick={() => void handleReloadLatestForComparison()}
              >
                Reload latest &amp; compare
              </button>
            </div>
          )}
        </section>
      )}

      {conflictComparison && (
        <section className={s.card} aria-labelledby="conflict-compare-heading" data-screen-id="S18-14">
          <h2 id="conflict-compare-heading">Compare unsaved local edits with latest server state</h2>
          <div className={s.compare}>
            <div className={s.box}>
              <p className={s.meta}>Your unsaved local edits</p>
              <p className="mt-1 font-semibold">{titleInput}</p>
              <p className="mt-1 text-sm whitespace-pre-wrap">{guidanceInput}</p>
              <p className={`${s.meta} mt-2`}>Uncertainty flags:</p>
              {renderUncertaintyFlagList(toNormalizedUncertaintyFlags(uncertaintyFlagsInput)) ?? (
                <p className={s.meta}>None</p>
              )}
            </div>
            <div className={s.box}>
              <p className={s.meta}>
                Latest server state{" "}
                {conflictComparison.latestDraft
                  ? `(${conflictComparison.latestDraft.id} · ${conflictComparison.latestDraft.status} · rev ${conflictComparison.latestDraft.revision})`
                  : ""}
              </p>
              {conflictComparison.latestDraft ? (
                <>
                  <p className="mt-1 font-semibold">{conflictComparison.latestDraft.title}</p>
                  <p className="mt-1 text-sm whitespace-pre-wrap">{conflictComparison.latestDraft.guidance}</p>
                  <p className={`${s.meta} mt-2`}>Uncertainty flags:</p>
                  {renderUncertaintyFlagList(conflictComparison.latestDraft.uncertaintyFlags) ?? (
                    <p className={s.meta}>None</p>
                  )}
                </>
              ) : (
                <p className="mt-1 text-sm text-slate-600">Draft no longer found on server.</p>
              )}
              {conflictComparison.latestPublished && (
                <p className={`${s.meta} mt-2`}>
                  Current published: v{conflictComparison.latestPublished.version} —{" "}
                  {conflictComparison.latestPublished.guidance}
                </p>
              )}
            </div>
          </div>

          <div className={`${s.rowActions} mt-2`}>
            {conflictComparison.latestDraft?.status === "UNAPPROVED" && (
              <>
                <button
                  type="button"
                  className={s.btnPrimary}
                  disabled={busy}
                  onClick={() => {
                    invalidatePreparationForEditing();
                    setConflictComparison(null);
                    setStatusMessage(
                      `Keeping your local edits targeted at latest revision ${conflictComparison.latestDraft?.revision}. Save edits to apply them.`,
                    );
                  }}
                >
                  Keep my edits on rev {conflictComparison.latestDraft.revision}
                </button>
                <button
                  type="button"
                  className={s.btn}
                  disabled={busy}
                  onClick={() => handleSelectDraft(conflictComparison.latestDraft!)}
                >
                  Discard my edits &amp; load rev {conflictComparison.latestDraft.revision}
                </button>
              </>
            )}
            {conflictComparison.latestDraft && conflictComparison.latestDraft.status !== "UNAPPROVED" && (
              <>
                {activeNote && (
                  <button
                    type="button"
                    className={s.btnPrimary}
                    disabled={busy}
                    onClick={() => openManualDraftForNote(activeNote, true)}
                  >
                    Start new manual draft keeping my edits
                  </button>
                )}
                <button
                  type="button"
                  className={s.btn}
                  disabled={busy}
                  onClick={() => handleSelectDraft(conflictComparison.latestDraft!)}
                >
                  Discard local edits &amp; view recorded outcome
                </button>
              </>
            )}
          </div>
        </section>
      )}

      <div className={s.grid}>
        <section className={s.card} aria-labelledby="notes-queue-heading">
          <h2 id="notes-queue-heading">Saved raw notes ({data.notes.length})</h2>
          {isFixtureMode && (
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
          )}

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
                      {latestPrep.errorCode && <span className={s.meta}>Code: {latestPrep.errorCode}</span>}
                      {latestPrep.elapsedMs !== null && <span className={s.meta}>{latestPrep.elapsedMs} ms</span>}
                      {latestPrep.manualFallback && <span className={s.meta}>Manual fallback required</span>}
                    </div>
                  )}
                  <div className={s.rowActions}>
                    <button
                      type="button"
                      className={s.btnPrimary}
                      disabled={busy || preparingNoteId !== null}
                      onClick={() => void handlePrepareNote(note)}
                    >
                      {preparingNoteId === note.id ? "Preparing..." : "Prepare draft"}
                    </button>
                    {preparingNoteId === note.id && (
                      <button
                        type="button"
                        className={s.btn}
                        disabled={busy}
                        onClick={() => cancelInFlightPreparation("user-cancel")}
                      >
                        Cancel preparation
                      </button>
                    )}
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
                            onClick={() => handleSelectDraft(draft)}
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
                <p className={`${s.notice} text-sm`}>
                  {latestPrepForNote.errorMessage}
                  {latestPrepForNote.errorCode ? ` [${latestPrepForNote.errorCode}]` : ""}
                </p>
              )}

              {manualModeNoteId && !activeDraft && (
                <form onSubmit={handleCreateManualDraft} data-screen-id="S18-07">
                  <h3>New manual draft</h3>
                  <label className={s.field}>
                    <span>Guide title</span>
                    <input
                      type="text"
                      value={titleInput}
                      onChange={(event) => {
                        invalidatePreparationForEditing();
                        setTitleInput(event.target.value);
                      }}
                      required
                    />
                  </label>
                  <label className={s.field}>
                    <span>Published guidance draft (grounded in source note)</span>
                    <textarea
                      rows={4}
                      value={guidanceInput}
                      onChange={(event) => {
                        invalidatePreparationForEditing();
                        setGuidanceInput(event.target.value);
                      }}
                      placeholder="Summarize only reusable entrance, parking, or reception guidance (omit door codes and recipient info)."
                      required
                    />
                  </label>
                  {renderUncertaintyFlagsEditor(busy)}
                  {renderPrivateDetailsAlert(privateDetailWarnings)}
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

                  {activeDraft.uncertaintyFlags.length > 0 && (
                    <div className={`${s.notice} mt-3 text-sm`}>
                      <strong>Flagged missing/ambiguous context:</strong>
                      {renderUncertaintyFlagList(activeDraft.uncertaintyFlags)}
                    </div>
                  )}

                  <form onSubmit={handleSaveEdits}>
                    <label className={s.field}>
                      <span>Draft title</span>
                      <input
                        type="text"
                        value={titleInput}
                        onChange={(event) => {
                          invalidatePreparationForEditing();
                          setTitleInput(event.target.value);
                        }}
                        disabled={activeDraft.status !== "UNAPPROVED" || busy}
                        required
                      />
                    </label>
                    <label className={s.field}>
                      <span>Draft guidance</span>
                      <textarea
                        rows={4}
                        value={guidanceInput}
                        onChange={(event) => {
                          invalidatePreparationForEditing();
                          setGuidanceInput(event.target.value);
                        }}
                        disabled={activeDraft.status !== "UNAPPROVED" || busy}
                        required
                      />
                    </label>
                    {renderUncertaintyFlagsEditor(activeDraft.status !== "UNAPPROVED" || busy)}

                    {renderPrivateDetailsAlert(privateDetailWarnings)}

                    {activeDraft.status === "UNAPPROVED" && (
                      <>
                        {hasUnsavedChanges && (
                          <p className={`${s.notice} mt-3 text-sm`} role="status">
                            Save draft edits before approving so the published guide matches your changes.
                          </p>
                        )}
                        <div className={`${s.rowActions} mt-3`}>
                          <button type="submit" className={s.btn} disabled={busy || !hasUnsavedChanges}>
                            Save edits
                          </button>
                          <button
                            type="button"
                            className={s.btnPrimary}
                            disabled={busy || hasUnsavedChanges || activeDraftPrivateWarnings.length > 0}
                            onClick={() => setConfirmMode("approve")}
                          >
                            Approve &amp; publish…
                          </button>
                          <button
                            type="button"
                            className={s.btnDanger}
                            disabled={busy}
                            onClick={() => {
                              invalidatePreparationForEditing();
                              setConfirmMode("reject");
                            }}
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
                          onChange={(event) => {
                            invalidatePreparationForEditing();
                            setRejectReason(event.target.value);
                          }}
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

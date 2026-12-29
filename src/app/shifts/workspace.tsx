"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import styles from "./workspace.module.css";
import { AccountControl } from "../account-control";
import { RouteMap } from "./route-map";
import { checkCapacity, reorderStopIds } from "@/lib/shifts/validation";
import { localInput, parseLocalDateTime } from "@/lib/orders/validation";

function toHoChiMinhInput(isoString: string) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return Number.isFinite(date.getTime()) ? localInput(date) : "";
}

function validateIntervalInputs(startsAt: string, endsAt: string) {
  const start = parseLocalDateTime(startsAt);
  const end = parseLocalDateTime(endsAt);
  if (!start || !end) {
    return { valid: false, message: "Enter valid YYYY-MM-DD HH:mm start and end times (Asia/Ho_Chi_Minh)." };
  }
  if (end <= start) {
    return { valid: false, message: "End time must be strictly after start time." };
  }
  return { valid: true, message: "" };
}

type Coordinates = { latitude: number; longitude: number } | null;

type OrderSummary = {
  id: string;
  orderCode: string;
  recipientName: string;
  deliveryAddress: string;
  deliveryWindowStartsAt: string;
  deliveryWindowEndsAt: string;
  weightKg: string;
  priority: string;
  coordinates: Coordinates;
  status: string;
  version: number;
};

type RiderOption = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  capacityKg: string | null;
  serviceArea: string | null;
  hasOverlap: boolean;
  eligibleForWindow?: boolean;
};

type ReplacementRider = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  capacityKg: string | null;
  serviceArea: string | null;
  hasOverlap: boolean;
  fitsCurrentLoad: boolean;
  eligible: boolean;
};

type TransferDestination = {
  id: string;
  version: number;
  riderId: string;
  riderName: string;
  startsAt: string;
  endsAt: string;
  capacityKg: string;
  totalWeightKg: string;
  stopCount: number;
};

type ShiftStopDetail = {
  id: string;
  shiftId: string;
  orderId: string;
  sequence: number;
  version: number;
  hasAnyAttempt: boolean;
  activeAttempt: { id: string; state: string; startedAt: string } | null;
  order: OrderSummary;
};

type ShiftDetailPayload = {
  shift: {
    id: string;
    hubId: string;
    riderId: string;
    rider: {
      id: string;
      name: string;
      email: string;
      isActive: boolean;
      capacityKg: string | null;
      serviceArea: string | null;
    };
    state: "DRAFT" | "PUBLISHED" | "COMPLETED";
    startsAt: string;
    endsAt: string;
    capacityKg: string;
    totalWeightKg: string;
    version: number;
    publishedAt: string | null;
    hasActiveAttempt: boolean;
  };
  stops: ShiftStopDetail[];
  replacementRiders: ReplacementRider[];
  transferDestinations: TransferDestination[];
};

type ShiftListItem = {
  id: string;
  riderId: string;
  rider: { id: string; name: string; capacityKg: string | null; serviceArea: string | null };
  state: "DRAFT" | "PUBLISHED" | "COMPLETED";
  startsAt: string;
  endsAt: string;
  capacityKg: string;
  totalWeightKg: string;
  stopCount: number;
  activeAttemptCount: number;
  version: number;
};

type PlanningContext = {
  window: { startsAt: string; endsAt: string } | null;
  eligibleOrders: OrderSummary[];
  riders: RiderOption[];
};

type Mode = "list" | "plan" | "adjust";

type PendingConfirmation =
  | { kind: "replace-rider"; riderId: string; riderName: string }
  | { kind: "transfer-stop"; stopId: string; orderCode: string; destinationShiftId: string; destinationVersion: number; destinationLabel: string }
  | { kind: "remove-stop"; stopId: string; orderCode: string };

class RequestError extends Error {
  constructor(public status: number, public body: Record<string, unknown>) {
    const errors = Array.isArray(body.errors) ? body.errors : [];
    const firstMsg = errors[0] && typeof errors[0].message === "string" ? errors[0].message : undefined;
    super(
      firstMsg ??
        ({
          401: "Sign in to continue.",
          403: "You do not have permission to plan shifts.",
          404: "The requested shift was not found.",
          409: "This shift or stop changed concurrently. Reload latest state before retrying.",
        }[status] ?? "The shift request failed."),
    );
  }
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api/shifts" + path, { cache: "no-store", ...init });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new RequestError(response.status, body ?? {});
  return body as T;
}

const postJson = (data: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

const patchJson = (data: unknown): RequestInit => ({
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});

export function ShiftsWorkspace({ mapUnavailableForTest = false }: { mapUnavailableForTest?: boolean }) {
  const [mode, setMode] = useState<Mode>("list");
  const [shifts, setShifts] = useState<ShiftListItem[]>();
  const [context, setContext] = useState<PlanningContext>();
  const [activeShift, setActiveShift] = useState<ShiftDetailPayload>();
  const [startsAt, setStartsAt] = useState("2026-12-01 07:00");
  const [endsAt, setEndsAt] = useState("2026-12-01 11:00");
  const [selectedRiderId, setSelectedRiderId] = useState("");
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [replacementRiderId, setReplacementRiderId] = useState("");
  const [transferTargets, setTransferTargets] = useState<Record<string, string>>({});
  const [confirmAction, setConfirmAction] = useState<PendingConfirmation>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<RequestError | Error>();
  const contextAbortRef = useRef<AbortController | null>(null);

  const loadList = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiRequest<{ shifts: ShiftListItem[] }>("", { signal });
      if (!signal?.aborted) {
        setError(undefined);
        setShifts(data.shifts);
      }
    } catch (caught) {
      if (!signal?.aborted) {
        setError(caught instanceof Error ? caught : new Error("Unable to load shifts."));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    queueMicrotask(() => {
      if (!abort.signal.aborted) void loadList(abort.signal);
    });
    return () => {
      abort.abort();
      contextAbortRef.current?.abort();
    };
  }, [loadList]);

  async function loadPlanningContext(
    nextStart = startsAt,
    nextEnd = endsAt,
    excludeShiftId?: string,
    draftOwnedOrderIds?: string[],
  ) {
    contextAbortRef.current?.abort();
    const check = validateIntervalInputs(nextStart, nextEnd);
    if (!check.valid) {
      contextAbortRef.current = null;
      setContext((prev) => (prev ? { ...prev, window: null } : undefined));
      return;
    }
    const abort = new AbortController();
    contextAbortRef.current = abort;
    setError(undefined);
    try {
      const query = new URLSearchParams({ startsAt: nextStart.trim(), endsAt: nextEnd.trim() });
      if (excludeShiftId) query.set("excludeShiftId", excludeShiftId);
      const data = await apiRequest<PlanningContext>(`/planning-context?${query.toString()}`, {
        signal: abort.signal,
      });
      if (!abort.signal.aborted) {
        setContext(data);
        const owned = draftOwnedOrderIds ?? (activeShift?.shift.state === "DRAFT" ? activeShift.stops.map((s) => s.orderId) : []);
        const availableIds = new Set([...owned, ...data.eligibleOrders.map((o) => o.id)]);
        setSelectedOrderIds((prev) => prev.filter((id) => availableIds.has(id)));
      }
    } catch (caught) {
      if (!abort.signal.aborted) {
        setError(caught instanceof Error ? caught : new Error("Unable to load planning context."));
      }
    }
  }

  async function openNewShift() {
    setNotice("");
    setError(undefined);
    setActiveShift(undefined);
    setSelectedRiderId("");
    setSelectedOrderIds([]);
    setConfirmAction(undefined);
    setMode("plan");
    setLoading(true);
    await loadPlanningContext(startsAt, endsAt, undefined, []);
    setLoading(false);
  }

  async function openShiftDetail(shiftId: string) {
    setNotice("");
    setError(undefined);
    setConfirmAction(undefined);
    setLoading(true);
    try {
      const detail = await apiRequest<ShiftDetailPayload>("/" + encodeURIComponent(shiftId));
      setActiveShift(detail);
      if (detail.shift.state === "DRAFT") {
        const localStart = toHoChiMinhInput(detail.shift.startsAt);
        const localEnd = toHoChiMinhInput(detail.shift.endsAt);
        const ownedOrderIds = detail.stops.map((s) => s.orderId);
        setStartsAt(localStart);
        setEndsAt(localEnd);
        setSelectedRiderId(detail.shift.riderId);
        setSelectedOrderIds(ownedOrderIds);
        await loadPlanningContext(localStart, localEnd, detail.shift.id, ownedOrderIds);
        setMode("plan");
      } else {
        setReplacementRiderId("");
        setTransferTargets({});
        setMode("adjust");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error("Unable to open shift."));
    } finally {
      setLoading(false);
    }
  }

  function toggleOrderSelection(orderId: string) {
    setSelectedOrderIds((prev) => (prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]));
  }

  function handleReorder(index: number, direction: "up" | "down") {
    setSelectedOrderIds((prev) => reorderStopIds(prev, index, direction));
  }

  function handleStopKeyDown(event: KeyboardEvent<HTMLLIElement>, index: number) {
    if (event.altKey && event.key === "ArrowUp") {
      event.preventDefault();
      handleReorder(index, "up");
    } else if (event.altKey && event.key === "ArrowDown") {
      event.preventDefault();
      handleReorder(index, "down");
    }
  }

  const intervalState = validateIntervalInputs(startsAt, endsAt);
  const allPoolOrders: OrderSummary[] = [
    ...(activeShift?.shift.state === "DRAFT" ? activeShift.stops.map((s) => s.order) : []),
    ...(context?.eligibleOrders ?? []),
  ].filter((order, idx, arr) => arr.findIndex((other) => other.id === order.id) === idx);

  const selectedOrders = selectedOrderIds
    .map((id) => allPoolOrders.find((order) => order.id === id))
    .filter((order): order is OrderSummary => Boolean(order));

  const selectedRider = context?.riders.find((rider) => rider.id === selectedRiderId);
  const capacityStatus = checkCapacity(
    selectedOrders.map((o) => o.weightKg),
    selectedRider?.capacityKg ?? null,
  );
  const riderBlocked = !selectedRider || !selectedRider.isActive || selectedRider.hasOverlap || !capacityStatus.capacityKg;

  async function saveOrPublishPlan(publish: boolean) {
    if (!intervalState.valid) {
      setError(new Error(intervalState.message));
      return;
    }
    if (!selectedRiderId) {
      setError(new Error("Select an available rider before saving or publishing."));
      return;
    }
    if (publish && selectedOrders.length === 0) {
      setError(new Error("Select at least one order before publishing."));
      return;
    }
    if (publish && !capacityStatus.ok) {
      setError(new Error("Selected workload exceeds rider capacity. Reduce workload or choose another rider."));
      return;
    }

    const liveOrderIds = selectedOrders.map((o) => o.id);
    setSaving(true);
    setError(undefined);
    setNotice("");
    try {
      let detail: ShiftDetailPayload;
      if (activeShift?.shift.state === "DRAFT") {
        detail = await apiRequest<ShiftDetailPayload>(
          "/" + encodeURIComponent(activeShift.shift.id),
          patchJson({
            version: activeShift.shift.version,
            startsAt: startsAt.trim(),
            endsAt: endsAt.trim(),
            riderId: selectedRiderId,
            orderIds: liveOrderIds,
          }),
        );
        setActiveShift(detail);
        if (publish) {
          detail = await apiRequest<ShiftDetailPayload>(
            `/${encodeURIComponent(detail.shift.id)}/publish`,
            postJson({ version: detail.shift.version }),
          );
        }
      } else {
        detail = await apiRequest<ShiftDetailPayload>(
          "",
          postJson({
            startsAt: startsAt.trim(),
            endsAt: endsAt.trim(),
            riderId: selectedRiderId,
            orderIds: liveOrderIds,
            publish,
          }),
        );
      }

      setActiveShift(detail);
      if (detail.shift.state === "PUBLISHED") {
        setNotice(`Shift published for ${detail.shift.rider.name} with ${detail.stops.length} stop(s).`);
        setMode("adjust");
      } else {
        setNotice("Draft shift saved.");
      }
      await loadList();
    } catch (caught) {
      setError(caught instanceof Error ? caught : new Error("Unable to save shift."));
    } finally {
      setSaving(false);
    }
  }

  async function executeConfirmation() {
    if (!activeShift || !confirmAction) return;
    setSaving(true);
    setError(undefined);
    setNotice("");
    try {
      if (confirmAction.kind === "replace-rider") {
        const updated = await apiRequest<ShiftDetailPayload>(
          `/${encodeURIComponent(activeShift.shift.id)}/replace-rider`,
          postJson({ version: activeShift.shift.version, riderId: confirmAction.riderId }),
        );
        setActiveShift(updated);
        setNotice(`Assigned rider updated to ${updated.shift.rider.name}.`);
      } else if (confirmAction.kind === "transfer-stop") {
        const result = await apiRequest<{
          source: ShiftDetailPayload;
          destination: ShiftDetailPayload;
        }>(
          `/${encodeURIComponent(activeShift.shift.id)}/stops/${encodeURIComponent(confirmAction.stopId)}/transfer`,
          postJson({
            destinationShiftId: confirmAction.destinationShiftId,
            expectedSourceVersion: activeShift.shift.version,
            expectedDestinationVersion: confirmAction.destinationVersion,
          }),
        );
        setActiveShift(result.source);
        setNotice(
          `Moved ${confirmAction.orderCode} to ${confirmAction.destinationLabel}. Destination now has ${result.destination.stops.length} stop(s).`,
        );
      } else if (confirmAction.kind === "remove-stop") {
        const updated = await apiRequest<ShiftDetailPayload>(
          `/${encodeURIComponent(activeShift.shift.id)}/stops/${encodeURIComponent(confirmAction.stopId)}/remove`,
          postJson({ version: activeShift.shift.version }),
        );
        setActiveShift(updated);
        setNotice(`Removed ${confirmAction.orderCode} from shift. Order returned to eligible pool.`);
      }
      setConfirmAction(undefined);
      await loadList();
    } catch (caught) {
      setConfirmAction(undefined);
      setError(caught instanceof Error ? caught : new Error("Unable to apply shift update."));
    } finally {
      setSaving(false);
    }
  }

  const denied = error instanceof RequestError && (error.status === 401 || error.status === 403);
  const unavailable = error instanceof RequestError && error.status === 404;
  const staleConflict = error instanceof RequestError && error.status === 409;

  const badgeClass = (state: "DRAFT" | "PUBLISHED" | "COMPLETED") =>
    state === "PUBLISHED" ? styles.badgePublished : state === "COMPLETED" ? styles.badgeCompleted : styles.badgeDraft;

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar} aria-label="Workspace navigation">
        <Link href="/" className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">V</span>
          <span>Veylo<small>Dispatcher</small></span>
        </Link>
        <p className={styles.hub}><span aria-hidden="true" />Dispatch workspace</p>
        <nav aria-label="Current workspace">
          <div className={styles.navList}>
            <Link href="/orders" className={styles.navLink}>Orders</Link>
            <Link href="/shifts" aria-current="page" className={styles.active}>Shifts</Link>
          </div>
          <ul className={styles.unavailable} aria-label="Other workspaces">
            <li>Delivery attempts</li>
            <li>Location guides</li>
            <li>Reports</li>
          </ul>
        </nav>
        <div className={styles.account}>
          <strong>Hub Dispatcher</strong>
          <AccountControl />
        </div>
      </aside>

      <main className={styles.workspace}>
        <header className={styles.header}>
          <div>
            <p className={styles.breadcrumb}>Hub operations / Shifts</p>
            <h1>Shift planning &amp; assignment</h1>
            <p>Plan same-hub routes, verify rider capacity, and safely adjust published shifts.</p>
          </div>
          {!denied && (
            <div className={styles.actions}>
              {mode !== "list" && (
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => { setMode("list"); setConfirmAction(undefined); setError(undefined); void loadList(); }}
                >
                  Return to shifts
                </button>
              )}
              {mode === "list" && (
                <button
                  type="button"
                  className={`${styles.button} ${styles.primary}`}
                  onClick={() => void openNewShift()}
                >
                  New shift
                </button>
              )}
            </div>
          )}
        </header>

        {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-emerald-950">{notice}</p>}

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-red-950">
            <p className="font-semibold">{error.message}</p>
            {staleConflict && (activeShift || mode === "plan") && (
              <button
                type="button"
                className={`${styles.button} mt-2`}
                onClick={() =>
                  activeShift
                    ? void openShiftDetail(activeShift.shift.id)
                    : void loadPlanningContext(startsAt, endsAt)
                }
              >
                Reload latest state
              </button>
            )}
          </div>
        )}

        {denied && error instanceof RequestError && error.status === 401 && (
          <Link className={styles.button} href="/sign-in?next=/shifts">Sign in</Link>
        )}
        {denied && error instanceof RequestError && error.status === 403 && (
          <Link className={styles.button} href="/">Return to staff workspace</Link>
        )}
        {unavailable && (
          <button type="button" className={styles.button} onClick={() => { setMode("list"); void loadList(); }}>
            Back to shifts
          </button>
        )}

        {mode === "list" && !denied && !unavailable && (
          <section className={styles.table} data-screen-id="S09-01">
            {loading ? (
              <p className="p-5" role="status">Loading shifts…</p>
            ) : !shifts || shifts.length === 0 ? (
              <div className="p-6 space-y-3">
                <p>No shifts planned for this hub yet.</p>
                <button type="button" className={`${styles.button} ${styles.primary}`} onClick={() => void openNewShift()}>
                  Plan first shift
                </button>
              </div>
            ) : (
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="p-3">Shift</th>
                    <th className="p-3">Rider</th>
                    <th className="p-3">Window (ICT)</th>
                    <th className="p-3">Load / Cap</th>
                    <th className="p-3">Stops</th>
                    <th className="p-3">State</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {shifts.map((shift) => (
                    <tr key={shift.id} className="border-t border-slate-200/70">
                      <td className="p-3 font-mono text-xs">{shift.id}</td>
                      <td className="p-3">{shift.rider.name}</td>
                      <td className="p-3 text-sm">{toHoChiMinhInput(shift.startsAt)} → {toHoChiMinhInput(shift.endsAt)}</td>
                      <td className="p-3 text-sm">{shift.totalWeightKg} / {shift.capacityKg} kg</td>
                      <td className="p-3 text-sm">
                        {shift.stopCount}
                        {shift.activeAttemptCount > 0 && (
                          <span className={`${styles.badge} ${styles.badgeLocked} ml-2`}>
                            {shift.activeAttemptCount} active
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <span className={`${styles.badge} ${badgeClass(shift.state)}`}>{shift.state}</span>
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          className={styles.button}
                          onClick={() => void openShiftDetail(shift.id)}
                        >
                          {shift.state === "DRAFT" ? "Edit draft" : shift.state === "COMPLETED" ? "Inspect" : "Adjust"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {mode === "plan" && !denied && !unavailable && (
          <section
            className={styles.gridTwo}
            data-screen-id={!intervalState.valid ? "S09-08" : allPoolOrders.length === 0 ? "S09-04" : selectedOrders.length === 0 ? "S09-07" : "S09-02"}
          >
            <div className="space-y-4">
              <div className={styles.card}>
                <h2 className="text-lg font-bold mb-3">1. Shift window &amp; rider</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-semibold">
                    Starts at (ICT YYYY-MM-DD HH:mm)
                    <input
                      className={styles.input}
                      value={startsAt}
                      onChange={(e) => {
                        const next = e.target.value;
                        setStartsAt(next);
                        void loadPlanningContext(next, endsAt, activeShift?.shift.id);
                      }}
                      placeholder="2026-12-01 07:00"
                    />
                  </label>
                  <label className="text-sm font-semibold">
                    Ends at (ICT YYYY-MM-DD HH:mm)
                    <input
                      className={styles.input}
                      value={endsAt}
                      onChange={(e) => {
                        const next = e.target.value;
                        setEndsAt(next);
                        void loadPlanningContext(startsAt, next, activeShift?.shift.id);
                      }}
                      placeholder="2026-12-01 11:00"
                    />
                  </label>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() => void loadPlanningContext(startsAt, endsAt, activeShift?.shift.id)}
                  >
                    Check rider availability
                  </button>
                  {!intervalState.valid && (
                    <span className="text-sm font-medium text-red-700" role="alert">{intervalState.message}</span>
                  )}
                </div>

                <div className="mt-4">
                  <label className="text-sm font-semibold block">
                    Assigned Rider
                    <select
                      className={styles.input}
                      disabled={!intervalState.valid}
                      value={selectedRiderId}
                      onChange={(e) => setSelectedRiderId(e.target.value)}
                    >
                      <option value="">{intervalState.valid ? "Select an available rider…" : "Fix shift times to unlock riders"}</option>
                      {(context?.riders ?? []).map((rider) => (
                        <option key={rider.id} value={rider.id}>
                          {rider.name} · {rider.capacityKg ? `${rider.capacityKg} kg` : "No capacity"}
                          {rider.serviceArea ? ` · ${rider.serviceArea}` : ""}
                          {!rider.isActive ? " (INACTIVE)" : rider.hasOverlap ? " (OVERLAPPING SHIFT)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selectedRider && (!selectedRider.isActive || selectedRider.hasOverlap || !capacityStatus.capacityKg) && (
                    <p className="mt-2 text-sm text-red-700" role="alert">
                      {!selectedRider.isActive
                        ? "Selected rider is inactive. Choose an active rider."
                        : selectedRider.hasOverlap
                          ? "Selected rider already has an overlapping shift in this window."
                          : "Selected rider lacks a configured positive capacity."}
                    </p>
                  )}
                </div>
              </div>

              <div className={styles.card}>
                <h2 className="text-lg font-bold mb-3">2. Eligible unassigned orders ({allPoolOrders.length})</h2>
                {allPoolOrders.length === 0 ? (
                  <div className="space-y-3 text-sm text-slate-700">
                    <p>No eligible unassigned NEW orders are available in this hub.</p>
                    <button type="button" className={styles.button} onClick={() => setMode("list")}>
                      Return to shifts
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {allPoolOrders.map((order) => {
                      const checked = selectedOrderIds.includes(order.id);
                      return (
                        <li key={order.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white/80 p-3">
                          <label className="flex items-start gap-3 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOrderSelection(order.id)}
                              className="mt-1"
                            />
                            <div>
                              <div className="font-bold text-sm">
                                {order.orderCode} · {order.weightKg} kg · {order.priority}
                              </div>
                              <div className="text-xs text-slate-600">{order.deliveryAddress}</div>
                              {!order.coordinates && (
                                <div className="text-xs text-amber-800">Coordinates unavailable</div>
                              )}
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className={styles.card}>
                <h2 className="text-lg font-bold mb-2">3. Stop sequence &amp; capacity</h2>
                <div className="mb-3 rounded-xl border border-slate-200 bg-white/80 p-3 text-sm">
                  <div>
                    Selected load: <strong>{capacityStatus.totalKg} kg</strong> /{" "}
                    <strong>{capacityStatus.capacityKg ? `${capacityStatus.capacityKg} kg` : "—"}</strong>
                  </div>
                  {capacityStatus.excessKg && (
                    <p className="mt-1 font-semibold text-red-700" role="alert">
                      Over rider capacity by {capacityStatus.excessKg} kg. Reduce selected orders or select a higher-capacity rider.
                    </p>
                  )}
                </div>

                {selectedOrders.length === 0 ? (
                  <p className="text-sm text-slate-600 mb-3">Select at least one order to build the stop list.</p>
                ) : (
                  <ol className="space-y-2 mb-4" aria-label="Planned stop sequence">
                    {selectedOrders.map((order, index) => (
                      <li
                        key={order.id}
                        tabIndex={0}
                        onKeyDown={(e) => handleStopKeyDown(e, index)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <div>
                          <div className="font-bold text-sm">
                            #{index + 1} · {order.orderCode} ({order.weightKg} kg)
                          </div>
                          <div className="text-xs text-slate-600">{order.deliveryAddress}</div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className={styles.button}
                            disabled={index === 0}
                            aria-label={`Move ${order.orderCode} up`}
                            onClick={() => handleReorder(index, "up")}
                          >
                            Move up
                          </button>
                          <button
                            type="button"
                            className={styles.button}
                            disabled={index === selectedOrders.length - 1}
                            aria-label={`Move ${order.orderCode} down`}
                            onClick={() => handleReorder(index, "down")}
                          >
                            Move down
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className={styles.button}
                    disabled={saving || !intervalState.valid || riderBlocked}
                    onClick={() => void saveOrPublishPlan(false)}
                  >
                    Save draft
                  </button>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.primary}`}
                    disabled={saving || !intervalState.valid || riderBlocked || selectedOrders.length === 0 || !capacityStatus.ok}
                    onClick={() => void saveOrPublishPlan(true)}
                  >
                    Publish shift
                  </button>
                </div>
              </div>

              <div className={styles.card}>
                <h2 className="text-lg font-bold mb-2">4. Route overview</h2>
                <RouteMap
                  forceUnavailable={mapUnavailableForTest}
                  stops={selectedOrders.map((order) => ({
                    orderId: order.id,
                    orderCode: order.orderCode,
                    deliveryAddress: order.deliveryAddress,
                    coordinates: order.coordinates,
                  }))}
                />
              </div>
            </div>
          </section>
        )}

        {mode === "adjust" && activeShift && !denied && !unavailable && (
          <section
            className="space-y-4"
            data-screen-id={activeShift.shift.state === "COMPLETED" ? "S10-04" : "S10-01"}
          >
            <div className={styles.card}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className={`${styles.badge} ${badgeClass(activeShift.shift.state)}`}>{activeShift.shift.state}</span>
                  <h2 className="text-xl font-bold mt-1">
                    Shift {activeShift.shift.id} · Rider: {activeShift.shift.rider.name}
                  </h2>
                  <p className="text-sm text-slate-600">
                    Window: {toHoChiMinhInput(activeShift.shift.startsAt)} → {toHoChiMinhInput(activeShift.shift.endsAt)} ICT ·
                    Workload: {activeShift.shift.totalWeightKg} / {activeShift.shift.capacityKg} kg · Version v{activeShift.shift.version}
                  </p>
                </div>
                {activeShift.shift.state === "COMPLETED" && (
                  <p className="text-sm font-semibold text-slate-700" role="status">
                    Completed shift — read-only mode.
                  </p>
                )}
              </div>
            </div>

            {confirmAction && (
              <div
                className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 space-y-3"
                data-screen-id={
                  confirmAction.kind === "replace-rider"
                    ? "S10-10"
                    : confirmAction.kind === "transfer-stop"
                      ? "S10-02"
                      : "S10-08"
                }
              >
                <h3 className="font-bold text-amber-950">
                  {confirmAction.kind === "replace-rider" && `Confirm rider change to ${confirmAction.riderName}`}
                  {confirmAction.kind === "transfer-stop" && `Confirm moving ${confirmAction.orderCode} to ${confirmAction.destinationLabel}`}
                  {confirmAction.kind === "remove-stop" && `Confirm removing ${confirmAction.orderCode} from shift`}
                </h3>
                <div className="flex gap-3">
                  <button
                    type="button"
                    className={`${styles.button} ${styles.primary}`}
                    disabled={saving}
                    onClick={() => void executeConfirmation()}
                  >
                    Confirm change
                  </button>
                  <button
                    type="button"
                    className={styles.button}
                    disabled={saving}
                    onClick={() => setConfirmAction(undefined)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className={styles.gridTwo}>
              <div className={styles.card}>
                <h3 className="text-lg font-bold mb-3">Assigned stops ({activeShift.stops.length})</h3>
                <ol className="space-y-3">
                  {activeShift.stops.map((stop) => {
                    const locked = Boolean(stop.activeAttempt) || stop.hasAnyAttempt || activeShift.shift.state === "COMPLETED";
                    const selectedDestId = transferTargets[stop.id] ?? "";
                    const selectedDest = activeShift.transferDestinations.find((d) => d.id === selectedDestId);
                    return (
                      <li key={stop.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm">
                              #{stop.sequence} · {stop.order.orderCode} ({stop.order.weightKg} kg)
                            </div>
                            <div className="text-xs text-slate-600">{stop.order.deliveryAddress}</div>
                          </div>
                          {stop.activeAttempt && (
                            <span className={`${styles.badge} ${styles.badgeLocked}`}>
                              Locked: active attempt ({stop.activeAttempt.state})
                            </span>
                          )}
                        </div>

                        {activeShift.shift.state === "PUBLISHED" && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                            <select
                              aria-label={`Destination shift for ${stop.order.orderCode}`}
                              className="rounded-lg border border-slate-300 px-2 py-1 text-sm bg-white"
                              disabled={locked || activeShift.transferDestinations.length === 0}
                              value={selectedDestId}
                              onChange={(e) => setTransferTargets({ ...transferTargets, [stop.id]: e.target.value })}
                            >
                              <option value="">Move to another shift…</option>
                              {activeShift.transferDestinations.map((dest) => (
                                <option key={dest.id} value={dest.id}>
                                  {dest.riderName} ({dest.totalWeightKg}/{dest.capacityKg} kg)
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className={styles.button}
                              disabled={locked || !selectedDest}
                              onClick={() => {
                                if (!selectedDest) return;
                                setConfirmAction({
                                  kind: "transfer-stop",
                                  stopId: stop.id,
                                  orderCode: stop.order.orderCode,
                                  destinationShiftId: selectedDest.id,
                                  destinationVersion: selectedDest.version,
                                  destinationLabel: `${selectedDest.riderName} (${selectedDest.id})`,
                                });
                              }}
                            >
                              Move to shift
                            </button>
                            <button
                              type="button"
                              className={`${styles.button} ${styles.danger}`}
                              disabled={locked}
                              onClick={() =>
                                setConfirmAction({
                                  kind: "remove-stop",
                                  stopId: stop.id,
                                  orderCode: stop.order.orderCode,
                                })
                              }
                            >
                              Remove from shift
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="space-y-4">
                <div className={styles.card}>
                  <h3 className="text-lg font-bold mb-2">Replace shift rider</h3>
                  {activeShift.shift.hasActiveAttempt && (
                    <p className="mb-2 text-sm text-red-700" role="alert">
                      Rider replacement is blocked because one or more stops have an active delivery attempt.
                    </p>
                  )}
                  <label className="text-sm font-semibold block">
                    Replacement rider
                    <select
                      className={styles.input}
                      disabled={activeShift.shift.state === "COMPLETED" || activeShift.shift.hasActiveAttempt}
                      value={replacementRiderId}
                      onChange={(e) => setReplacementRiderId(e.target.value)}
                    >
                      <option value="">Select replacement rider…</option>
                      {activeShift.replacementRiders.map((rider) => (
                        <option key={rider.id} value={rider.id}>
                          {rider.name} · {rider.capacityKg ? `${rider.capacityKg} kg` : "No capacity"}
                          {!rider.isActive
                            ? " (INACTIVE)"
                            : rider.hasOverlap
                              ? " (OVERLAPPING)"
                              : !rider.fitsCurrentLoad
                                ? " (OVER CAPACITY)"
                                : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className={`${styles.button} ${styles.primary} mt-3`}
                    disabled={
                      activeShift.shift.state === "COMPLETED" ||
                      activeShift.shift.hasActiveAttempt ||
                      !replacementRiderId
                    }
                    onClick={() => {
                      const chosen = activeShift.replacementRiders.find((r) => r.id === replacementRiderId);
                      if (!chosen) return;
                      if (!chosen.eligible) {
                        setError(
                          new Error(
                            !chosen.isActive
                              ? "Replacement rider is inactive."
                              : chosen.hasOverlap
                                ? "Replacement rider has an overlapping shift."
                                : "Replacement rider capacity is insufficient for current shift workload.",
                          ),
                        );
                        return;
                      }
                      setConfirmAction({
                        kind: "replace-rider",
                        riderId: chosen.id,
                        riderName: chosen.name,
                      });
                    }}
                  >
                    Preview rider change
                  </button>
                </div>

                <div className={styles.card}>
                  <h3 className="text-lg font-bold mb-2">Route overview</h3>
                  <RouteMap
                    forceUnavailable={mapUnavailableForTest}
                    stops={activeShift.stops.map((stop) => ({
                      orderId: stop.orderId,
                      orderCode: stop.order.orderCode,
                      deliveryAddress: stop.order.deliveryAddress,
                      coordinates: stop.order.coordinates,
                    }))}
                  />
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

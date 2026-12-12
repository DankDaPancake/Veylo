import type { ReportWindow } from "./filters.ts";

type AttemptState = "STARTED" | "ARRIVED" | "SUCCESSFUL" | "FAILED" | "ABORTED";

type AttemptEvent = {
  state: AttemptState;
  startedAt: Date | null;
  finishedAt: Date | null;
};

export type ReportAttempt = AttemptEvent & {
  id: string;
  orderId: string;
  shiftId: string;
  riderId: string;
  riderName: string;
  failureReason: string | null;
  resolution: { decision: "REDISPATCH" | "TERMINAL_CLOSE"; decidedAt: Date } | null;
};

export type ReportShift = {
  id: string;
  riderName: string;
  startsAt: Date;
  endsAt: Date;
  stops: {
    id: string;
    releasedAt: Date | null;
    assignedAt?: Date | null;
    orderCreatedAt?: Date;
    attempts: AttemptEvent[];
  }[];
};

function time(date: Date | null | undefined) {
  const stamp = date?.getTime();
  return stamp !== undefined && Number.isFinite(stamp) ? stamp : null;
}

function rate(numerator: number, denominator: number) {
  return denominator > 0 ? 100 * numerator / denominator : null;
}

function distinctAttempts(attempts: ReportAttempt[]) {
  return [...new Map(attempts.map(attempt => [attempt.id, attempt])).values()];
}

function matchesScope(attempt: ReportAttempt, window: ReportWindow) {
  return (!window.shiftId || attempt.shiftId === window.shiftId) &&
    (!window.riderId || attempt.riderId === window.riderId);
}

function isOutcome(attempt: AttemptEvent) {
  return attempt.state === "SUCCESSFUL" || attempt.state === "FAILED";
}

function outcomesAtCutoff(history: ReportAttempt[], window: ReportWindow) {
  const start = window.start.getTime();
  const end = window.end.getTime();
  const firstStarts = new Map<string, { at: number; attempt: ReportAttempt }>();
  for (const attempt of history) {
    const at = time(attempt.startedAt);
    const finished = time(attempt.finishedAt);
    if (at === null || at >= end || (finished !== null && at > finished)) continue;
    const first = firstStarts.get(attempt.orderId);
    if (!first || at < first.at || (at === first.at && attempt.id < first.attempt.id)) {
      firstStarts.set(attempt.orderId, { at, attempt });
    }
  }

  const cohort = new Map([...firstStarts].filter(([, first]) =>
    first.at >= start && matchesScope(first.attempt, window)));
  const delivered = new Set<string>();
  const terminal = new Set<string>();
  for (const attempt of history) {
    const first = cohort.get(attempt.orderId);
    const finished = time(attempt.finishedAt);
    if (!first) continue;
    if (attempt.state === "SUCCESSFUL" && finished !== null && finished >= first.at && finished < end) {
      delivered.add(attempt.orderId);
    }
    const decided = time(attempt.resolution?.decidedAt);
    if (attempt.state === "FAILED" && attempt.resolution?.decision === "TERMINAL_CLOSE" &&
      decided !== null && decided >= first.at && decided < end && (finished === null || decided >= finished)) {
      terminal.add(attempt.orderId);
    }
  }
  for (const id of delivered) terminal.delete(id);
  const total = cohort.size;
  const closed = terminal.size;
  return {
    total, delivered: delivered.size, closed, open: total - delivered.size - closed,
    successRate: rate(delivered.size, total),
    closureRate: rate(delivered.size + closed, total),
  };
}

function attemptMetrics(attempts: ReportAttempt[], window: ReportWindow) {
  const start = window.start.getTime();
  const end = window.end.getTime();
  let successful = 0;
  let failed = 0;
  let active = 0;
  let aborted = 0;
  let missingOutcome = 0;
  let missingReason = 0;
  let validDurations = 0;
  let invalidDuration = 0;
  let milliseconds = 0;
  const reasons = new Map<string, number>();

  for (const attempt of attempts) {
    const started = time(attempt.startedAt);
    const finished = time(attempt.finishedAt);
    const startedInWindow = started !== null && started >= start && started < end;
    if (finished === null) {
      if (!startedInWindow) continue;
      if (isOutcome(attempt) || attempt.state === "ABORTED") missingOutcome++;
      else active++;
      continue;
    }
    if (finished >= end) {
      if (startedInWindow) active++;
      continue;
    }
    if (finished < start) continue;
    if (attempt.state === "ABORTED") {
      aborted++;
      continue;
    }
    if (!isOutcome(attempt)) {
      if (startedInWindow) active++;
      continue;
    }
    if (attempt.state === "SUCCESSFUL") successful++;
    else {
      failed++;
      const reason = attempt.failureReason?.trim();
      if (reason) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      else missingReason++;
    }
    if (started === null || started > finished) invalidDuration++;
    else {
      validDurations++;
      milliseconds += finished - started;
    }
  }
  const failureReasons = [...reasons].map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason, "en"));
  return {
    successful, failed, active, aborted, missingOutcome, missingReason, invalidDuration, validDurations,
    successRate: rate(successful, successful + failed),
    averageMinutes: validDurations ? milliseconds / validDurations / 60_000 : null,
    failureReasons,
  };
}

function shiftProgress(shift: ReportShift, cutoff: number, historical: boolean) {
  let worked = 0;
  let knownAssigned = 0;
  let unknown = 0;
  for (const stop of shift.stops) {
    const released = time(stop.releasedAt);
    const started = stop.attempts.some(attempt => {
      const at = time(attempt.startedAt);
      return at !== null && at < cutoff && (released === null || at <= released);
    });
    const outcome = stop.attempts.some(attempt => {
      const at = time(attempt.finishedAt);
      return isOutcome(attempt) && at !== null && at < cutoff && (released === null || at <= released);
    });
    if (released !== null && released < cutoff && !started && !outcome) continue;
    if (outcome) worked++;
    const assignedAt = time(stop.assignedAt);
    const createdAt = time(stop.orderCreatedAt);
    if (started || outcome || !historical || (assignedAt !== null && assignedAt < cutoff)) knownAssigned++;
    else if (assignedAt === null && (createdAt === null || createdAt < cutoff)) unknown++;
  }
  const assigned = unknown ? null : knownAssigned;
  return {
    id: shift.id, riderName: shift.riderName, startsAt: shift.startsAt, endsAt: shift.endsAt,
    worked, assigned, knownAssigned, unknown, rate: assigned === null ? null : rate(worked, assigned),
  };
}

export function summarizeReport(input: {
  window: ReportWindow;
  scopedAttempts: ReportAttempt[];
  orderHistory: ReportAttempt[];
  shifts: ReportShift[];
  observedAt: Date;
}) {
  const { window, shifts, observedAt } = input;
  const scoped = distinctAttempts(input.scopedAttempts).filter(attempt => matchesScope(attempt, window));
  const byRider = new Map<string, ReportAttempt[]>();
  for (const attempt of scoped) {
    const attempts = byRider.get(attempt.riderId);
    if (attempts) attempts.push(attempt);
    else byRider.set(attempt.riderId, [attempt]);
  }
  const history = distinctAttempts(input.orderHistory);
  const historical = window.end <= observedAt;
  return {
    orders: outcomesAtCutoff(history, window),
    attempts: attemptMetrics(scoped, window),
    riders: [...byRider].map(([id, attempts]) => ({
      id, name: attempts[0].riderName, attempts: attemptMetrics(attempts, window),
    })).filter(({ attempts }) =>
      attempts.successful || attempts.failed || attempts.active || attempts.aborted || attempts.missingOutcome,
    ).sort((a, b) => a.name.localeCompare(b.name, "en") || a.id.localeCompare(b.id)),
    shifts: shifts.filter(shift => shift.startsAt < window.end && shift.endsAt > window.start)
      .map(shift => shiftProgress(shift, window.end.getTime(), historical)),
    historical,
  };
}

export type ShiftRiderReport = ReturnType<typeof summarizeReport>;
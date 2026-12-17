import assert from "node:assert/strict";
import test from "node:test";
import { parseReportFilters } from "../lib/reports/filters.ts";
import { summarizeReport } from "../lib/reports/metrics.ts";
import { failure, retry, firstShift, observedAt } from "./fixtures/f08-retry.mjs";

function report(filters = {}, data = {}) {
  const parsed = parseReportFilters({ from: "2026-12-21", to: "2026-12-22", ...filters });
  assert.equal(parsed.ok, true);
  return summarizeReport({
    window: parsed.window,
    scopedAttempts: [failure, retry],
    orderHistory: [failure, retry],
    shifts: [firstShift],
    observedAt,
    ...data,
  });
}

test("uses inclusive ICT days and excludes the next local midnight", () => {
  const result = parseReportFilters({ from: "2026-12-21", to: "2026-12-21" });
  assert.equal(result.ok, true);
  assert.equal(result.window.start.toISOString(), "2026-12-20T17:00:00.000Z");
  assert.equal(result.window.end.toISOString(), "2026-12-21T17:00:00.000Z");
  for (const args of [
    { from: "2026-02-30", to: "2026-03-01" },
    { from: "2026-12-22", to: "2026-12-21" },
    { from: ["2026-12-21", "2026-12-22"], to: "2026-12-22" },
    { from: "2026-12-21" },
    { from: "2026-12-21", to: "2026-12-22", shift: ["a", "b"] },
  ]) assert.equal(parseReportFilters(args).ok, false);
});

test("a retry is one delivered order and two attempts with a 15-minute average", () => {
  const { orders, attempts, riders } = report();
  assert.deepEqual(orders, { total: 1, delivered: 1, closed: 0, open: 0, successRate: 100, closureRate: 100 });
  assert.equal(attempts.successRate, 50);
  assert.equal(attempts.averageMinutes, 15);
  assert.deepEqual(attempts.failureReasons, [{ reason: "UNREACHABLE", count: 1 }]);
  assert.deepEqual(riders.map((rider) => [rider.name, rider.attempts.successful, rider.attempts.failed]), [
    ["Rider A", 0, 1], ["Rider B", 1, 0],
  ]);
});

test("the earlier cutoff precedes delivery", () => {
  const { orders, attempts } = report({ to: "2026-12-21" });
  assert.equal(orders.open, 1);
  assert.equal(orders.delivered, 0);
  assert.equal(attempts.failed, 1);
  assert.equal(attempts.averageMinutes, 20);
});

test("order credit stays with the first shift and rider while the attempt follows its execution", () => {
  const first = report({ shift: failure.shiftId, rider: failure.riderId });
  assert.equal(first.orders.delivered, 1);
  assert.equal(first.attempts.failed, 1);
  const second = report({ shift: retry.shiftId, rider: retry.riderId });
  assert.equal(second.orders.total, 0);
  assert.equal(second.attempts.successful, 1);
  assert.equal(second.attempts.averageMinutes, 10);
});

test("an earlier Start outside the window prevents a later retry from entering the cohort", () => {
  const { orders, attempts } = report({ from: "2026-12-22" });
  assert.equal(orders.total, 0);
  assert.equal(attempts.successful, 1);
  assert.equal(orders.successRate, null);
});

test("counts a terminal decision by its decision time, with the next midnight exclusive", () => {
  const terminal = {
    ...failure,
    resolution: { decision: "TERMINAL_CLOSE", decidedAt: new Date("2026-12-21T17:00:00Z") },
  };
  const data = { scopedAttempts: [terminal], orderHistory: [terminal] };
  assert.equal(report({ to: "2026-12-21" }, data).orders.closed, 0);
  assert.equal(report({}, data).orders.closed, 1);
});

test("deduplicates attempt IDs and distinguishes invalid duration and missing finish", () => {
  const missing = { ...failure, id: "missing", finishedAt: null };
  const reversed = { ...retry, id: "reversed", startedAt: new Date("2026-12-22T12:00:00Z") };
  const { attempts } = report({}, { scopedAttempts: [failure, failure, missing, reversed] });
  assert.equal(attempts.failed, 1);
  assert.equal(attempts.successful, 1);
  assert.equal(attempts.missingOutcome, 1);
  assert.equal(attempts.invalidDuration, 1);
  assert.equal(attempts.averageMinutes, 20);
});

test("keeps an attempt active at cutoff and excludes Aborted from the rate", () => {
  const later = { ...retry, id: "pending", startedAt: new Date("2026-12-21T16:30:00Z") };
  const aborted = { ...failure, id: "aborted", state: "ABORTED" };
  const { attempts } = report({ to: "2026-12-21" }, { scopedAttempts: [later, aborted] });
  assert.equal(attempts.active, 1);
  assert.equal(attempts.aborted, 1);
  assert.equal(attempts.successRate, null);
});

test("keeps tied known reasons, separates missing reasons and returns unavailable empty measures", () => {
  const failed = ["UNREACHABLE", "OTHER", null].map((failureReason, i) => ({
    ...failure, id: "reason-" + i, failureReason,
  }));
  const populated = report({}, { scopedAttempts: failed }).attempts;
  assert.deepEqual(populated.failureReasons, [{ reason: "OTHER", count: 1 }, { reason: "UNREACHABLE", count: 1 }]);
  assert.equal(populated.missingReason, 1);
  const empty = report({}, { scopedAttempts: [], orderHistory: [], shifts: [] });
  assert.equal(empty.attempts.averageMinutes, null);
  assert.equal(empty.attempts.successRate, null);
  assert.equal(empty.orders.closureRate, null);
});

test("historical progress excludes a pre-Start withdrawal and marks undecidable workload", () => {
  const shift = {
    ...firstShift,
    stops: [...firstShift.stops,
      { id: "withdrawn", releasedAt: new Date("2026-12-21T01:30:00Z"), attempts: [] },
      { id: "unknown", releasedAt: null, attempts: [] },
    ],
  };
  const past = report({ to: "2026-12-21" }, { shifts: [shift] }).shifts[0];
  assert.deepEqual([past.worked, past.assigned, past.unknown, past.rate], [1, null, 1, null]);
  const current = report({ to: "2026-12-21" }, {
    shifts: [shift], observedAt: new Date("2026-12-21T10:00:00Z"),
  }).shifts[0];
  assert.deepEqual([current.worked, current.assigned, current.unknown, current.rate], [1, 2, 0, 50]);
});
test("a known terminal decision closes the Order even when the failed Attempt has no finish", () => {
  const terminal = {
    ...failure,
    finishedAt: null,
    resolution: { decision: "TERMINAL_CLOSE", decidedAt: new Date("2026-12-21T17:00:00Z") },
  };
  const movements = { scopedAttempts: [terminal], orderHistory: [terminal] };
  assert.equal(report({ to: "2026-12-21" }, movements).orders.closed, 0);
  const closed = report({}, movements);
  assert.equal(closed.orders.closed, 1);
  assert.equal(closed.attempts.failed, 0);
  assert.equal(closed.attempts.missingOutcome, 1);
  assert.equal(closed.attempts.successRate, null);
});

test("resolves historical workload with redispatch and order creation evidence", () => {
  const present = new Date("2026-12-21T12:00:00Z");
  const cutoff = new Date("2026-12-21T17:00:00Z");
  const shift = {
    ...firstShift,
    stops: [...firstShift.stops,
      { id: "known", releasedAt: null, assignedAt: present, attempts: [] },
      { id: "late-redispatch", releasedAt: null, assignedAt: cutoff, attempts: [] },
      { id: "late-order", releasedAt: null, orderCreatedAt: cutoff, attempts: [] },
    ],
  };
  const progress = report({ to: "2026-12-21" }, { shifts: [shift] }).shifts[0];
  assert.deepEqual([progress.worked, progress.assigned, progress.unknown, progress.rate], [1, 2, 0, 50]);
});

test("omits a Rider with no counted activity in the date range", () => {
  const reversed = {
    ...failure,
    finishedAt: new Date("2026-12-20T16:59:59Z"),
  };
  const result = report({}, { scopedAttempts: [reversed], orderHistory: [reversed], shifts: [] });
  assert.equal(result.attempts.failed, 0);
  assert.equal(result.orders.total, 0);
  assert.deepEqual(result.riders, []);
});

test("keeps a Rider whose only activity is an outcome with a missing finish", () => {
  const incomplete = { ...failure, finishedAt: null };
  const result = report({}, { scopedAttempts: [incomplete], orderHistory: [incomplete], shifts: [] });
  assert.deepEqual(result.riders.map(rider => [rider.id, rider.attempts.missingOutcome]), [[failure.riderId, 1]]);
  assert.equal(result.riders[0].attempts.successRate, null);
});

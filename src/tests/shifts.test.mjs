import assert from "node:assert/strict";
import test from "node:test";
import {
  ShiftError,
  checkCapacity,
  intervalsOverlap,
  normalizeDecimalString,
  parseShiftInstant,
  parseShiftInterval,
  reorderStopIds,
  requirePositiveVersion,
  sumWeightsKg,
  validateOrderIdList,
} from "../lib/shifts/validation.ts";
import { formatDecimalString, toRiderShiftResponse, toRiderStopDto } from "../lib/shifts/dto.ts";
import { attachTileErrorTracker } from "../app/shifts/tile-tracker.ts";

test("parseShiftInterval supports Asia/Ho_Chi_Minh and ISO UTC and rejects invalid ranges", () => {
  const local = parseShiftInterval("2026-12-01 14:00", "2026-12-01 17:00");
  assert.equal(local.startsAt.toISOString(), "2026-12-01T07:00:00.000Z");
  assert.equal(local.endsAt.toISOString(), "2026-12-01T10:00:00.000Z");

  const iso = parseShiftInterval("2026-12-01T07:00:00Z", "2026-12-01T10:00:00Z");
  assert.equal(iso.startsAt.getTime(), local.startsAt.getTime());

  assert.equal(parseShiftInstant("2026-02-30T07:00:00Z"), null);
  assert.equal(parseShiftInstant("bad\u0000date"), null);

  assert.throws(
    () => parseShiftInterval("2026-12-01 10:00", "2026-12-01 10:00"),
    (err) => err instanceof ShiftError && err.status === 400 && err.errors.some((e) => e.field === "endsAt"),
  );
  assert.throws(
    () => parseShiftInterval("", "2026-12-01 10:00"),
    (err) => err instanceof ShiftError && err.status === 400 && err.errors.some((e) => e.field === "startsAt"),
  );
});

test("intervalsOverlap rejects overlapping shifts and permits adjacent windows", () => {
  const aStart = new Date("2026-12-01T07:00:00Z");
  const aEnd = new Date("2026-12-01T10:00:00Z");
  assert.equal(intervalsOverlap(aStart, aEnd, new Date("2026-12-01T09:59:59Z"), new Date("2026-12-01T12:00:00Z")), true);
  assert.equal(intervalsOverlap(aStart, aEnd, new Date("2026-12-01T10:00:00Z"), new Date("2026-12-01T13:00:00Z")), false);
  assert.equal(intervalsOverlap(aStart, aEnd, new Date("2026-12-01T05:00:00Z"), new Date("2026-12-01T07:00:00Z")), false);
});

test("exact decimal weight summation and capacity comparison avoid IEEE-754 drift", () => {
  assert.equal(sumWeightsKg(["0.1", "0.2", "0.7"]), "1.00");
  assert.equal(sumWeightsKg([]), "0.00");

  const exact = checkCapacity(["1.20", "2.30", "6.50"], "10.00");
  assert.deepEqual(exact, { ok: true, totalKg: "10.00", capacityKg: "10.00", excessKg: null });

  const overByCentigram = checkCapacity(["1.20", "2.30", "6.51"], "10.00");
  assert.deepEqual(overByCentigram, { ok: false, totalKg: "10.01", capacityKg: "10.00", excessKg: "0.01" });

  const missingCap = checkCapacity(["1.00"], null);
  assert.deepEqual(missingCap, { ok: false, totalKg: "1.00", capacityKg: null, excessKg: null });
});

test("stop reordering, version checks, and order list validation", () => {
  assert.deepEqual(reorderStopIds(["o1", "o2", "o3"], 1, "up"), ["o2", "o1", "o3"]);
  assert.deepEqual(reorderStopIds(["o1", "o2", "o3"], 0, "up"), ["o1", "o2", "o3"]);
  assert.deepEqual(reorderStopIds(["o1", "o2", "o3"], 1, "down"), ["o1", "o3", "o2"]);
  assert.deepEqual(reorderStopIds(["o1", "o2", "o3"], 2, "down"), ["o1", "o2", "o3"]);

  assert.equal(requirePositiveVersion(3), 3);
  assert.throws(() => requirePositiveVersion(0), ShiftError);
  assert.throws(() => requirePositiveVersion("3"), ShiftError);

  assert.deepEqual(validateOrderIdList([" o1 ", "o2"]), ["o1", "o2"]);
  assert.throws(() => validateOrderIdList([], false), ShiftError);
  assert.deepEqual(validateOrderIdList([], true), []);
  assert.throws(() => validateOrderIdList(["o1", "o1"]), ShiftError);
});

test("toRiderShiftResponse matches BOOYAH-38 v0.1 publishedShift and emptyShift contracts", () => {
  assert.deepEqual(toRiderShiftResponse(null, []), { shift: null, stops: [] });

  const response = toRiderShiftResponse(
    {
      id: "shift-pa4-a01",
      hubId: "hub-pa4-a",
      riderId: "rider-pa4-a",
      version: 3,
      state: "PUBLISHED",
      publishedAt: new Date("2026-12-01T06:30:00.000Z"),
      startsAt: new Date("2026-12-01T07:00:00.000Z"),
      endsAt: new Date("2026-12-01T10:00:00.000Z"),
      capacityKg: "10",
    },
    [
      {
        id: "stop-pa4-a02",
        shiftId: "shift-pa4-a01",
        orderId: "order-pa4-a02",
        sequence: 2,
        version: 1,
        order: {
          id: "order-pa4-a02",
          order_code: "PA4-SYNTH-02",
          recipient_name: "Synthetic Recipient 2",
          recipient_phone: "0900000002",
          delivery_address: "Synthetic Test Street 2",
          window_start: new Date("2026-12-01T07:00:00Z"),
          window_end: new Date("2026-12-01T09:00:00Z"),
          weight_kg: "2.3",
          priority: "NORMAL",
          note: null,
          latitude: null,
          longitude: null,
          status: "NEW",
          version: 1,
        },
        activeAttempt: null,
      },
      {
        id: "stop-pa4-a01",
        shiftId: "shift-pa4-a01",
        orderId: "order-pa4-a01",
        sequence: 1,
        version: 1,
        order: {
          id: "order-pa4-a01",
          order_code: "PA4-SYNTH-01",
          recipient_name: "Synthetic Recipient 1",
          recipient_phone: "0900000001",
          delivery_address: "Synthetic Test Street 1",
          window_start: new Date("2026-12-01T07:00:00Z"),
          window_end: new Date("2026-12-01T08:00:00Z"),
          weight_kg: "1.2",
          priority: "HIGH",
          note: null,
          latitude: 10.75,
          longitude: 106.68,
          status: "NEW",
          version: 1,
        },
        activeAttempt: null,
      },
    ],
  );

  assert.equal(response.shift?.capacityKg, "10.00");
  assert.equal(response.shift?.publishedAt, "2026-12-01T06:30:00Z");
  assert.deepEqual(response.stops.map((s) => s.sequence), [1, 2]);
  assert.deepEqual(response.stops[0].order.coordinates, { latitude: 10.75, longitude: 106.68 });
  assert.equal(response.stops[0].order.weightKg, "1.20");
  assert.equal(response.stops[1].order.coordinates, null);

  const singleStop = toRiderStopDto({
    id: "stop-1",
    shiftId: "shift-1",
    orderId: "order-1",
    sequence: 1,
    version: 1,
    order: {
      id: "order-1",
      order_code: "ORD-1",
      recipient_name: "A",
      recipient_phone: "0900000001",
      delivery_address: "Address 1",
      window_start: new Date("2026-12-01T07:00:00Z"),
      window_end: new Date("2026-12-01T08:00:00Z"),
      weight_kg: "1.50",
      priority: "NORMAL",
      note: null,
      latitude: null,
      longitude: null,
      status: "NEW",
      version: 1,
    },
    activeAttempt: {
      id: "att-1",
      hubId: "hub-1",
      riderId: "rider-1",
      shiftId: "shift-1",
      stopId: "stop-1",
      orderId: "order-1",
      startedAt: new Date("2026-12-01T07:02:00Z"),
      arrivedAt: null,
      finishedAt: null,
      outcomeReason: null,
      outcomeComment: null,
      proofRef: null,
      proofMediaType: null,
      state: "STARTED",
    },
  });
  assert.equal(singleStop.activeAttempt?.state, "STARTED");
  assert.equal(singleStop.activeAttempt?.outcome, null);
  assert.equal(singleStop.order.eligible, true);
});

test("PR #25 regressions: decimal normalization, terminal attempt eligibility, and Leaflet tile error tracking", () => {
  const prismaTinyDecimal = {
    toFixed: () => "0.0000001",
    toString: () => "1e-7",
  };
  assert.equal(normalizeDecimalString("1e-7"), "0.0000001");
  assert.equal(normalizeDecimalString(0.0000001), "0.0000001");
  assert.equal(normalizeDecimalString(prismaTinyDecimal), "0.0000001");
  assert.equal(formatDecimalString(prismaTinyDecimal), "0.0000001");
  assert.equal(sumWeightsKg([prismaTinyDecimal, "1.00"]), "1.0000001");
  assert.deepEqual(checkCapacity([prismaTinyDecimal], "10.00"), {
    ok: true,
    totalKg: "0.0000001",
    capacityKg: "10.00",
    excessKg: null,
  });

  const failedStop = toRiderStopDto({
    id: "stop-failed",
    shiftId: "shift-1",
    orderId: "order-1",
    sequence: 1,
    version: 1,
    eligible: false,
    order: {
      id: "order-1",
      order_code: "ORD-FAIL",
      recipient_name: "A",
      recipient_phone: "0900000001",
      delivery_address: "Address 1",
      window_start: new Date("2026-12-01T07:00:00Z"),
      window_end: new Date("2026-12-01T08:00:00Z"),
      weight_kg: prismaTinyDecimal,
      priority: "NORMAL",
      note: null,
      latitude: null,
      longitude: null,
      status: "NEW",
      version: 1,
    },
    activeAttempt: null,
  });
  assert.equal(failedStop.activeAttempt, null);
  assert.equal(failedStop.order.eligible, false);
  assert.equal(failedStop.order.weightKg, "0.0000001");

  const handlers = new Map();
  const emitter = {
    on(event, fn) {
      handlers.set(event, fn);
    },
  };
  let tileError = false;
  attachTileErrorTracker(emitter, (value) => {
    tileError = value;
  });

  // Leaflet 1.9.4 emits loading -> tileerror -> load when the last tile fails
  handlers.get("loading")();
  handlers.get("tileerror")();
  handlers.get("load")();
  assert.equal(tileError, true, "Offline notice must remain visible after failed batch load event");

  // Subsequent batch with loaded tiles and zero errors clears the offline notice
  handlers.get("loading")();
  handlers.get("tileload")();
  handlers.get("load")();
  assert.equal(tileError, false, "Offline notice clears after successful tile batch load");
});

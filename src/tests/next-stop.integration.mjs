import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import fixture from "../../docs/test/pa4-fixtures/f03-f04-contract-v0.1.json" with { type: "json" };
import { signInAt } from "./helpers/sign-in.mjs";

assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
const origin = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const { shift: baseShift } = fixture.publishedShift.response.body;
const id = `next-${randomUUID()}`;
const shiftId = `${id}-shift`;
const otherShiftId = `${id}-other-shift`;
const emptyShiftId = `${id}-empty-shift`;
const signIn = user => signInAt(origin, user.email, user.id.startsWith("rider-pa4-") || user.id.startsWith("dispatcher-pa4-") ? process.env.VEYLO_PA4_DEMO_PASSWORD : "Veylo-PA3-demo-only!");
const read = (path, cookie) => fetch(origin + "/api/rider/shifts" + path, { headers: { cookie, origin } });

// Prefixes belong only to this run; deleteMany also handles partial setup and repeated cleanup.
async function cleanup(prefix) {
  const shifts = ["shift", "other-shift", "empty-shift"].map(suffix => `${prefix}-${suffix}`);
  await db.$transaction([
    db.startReceipt.deleteMany({ where: { orderId: { startsWith: `${prefix}-order-` } } }),
    db.deliveryAttempt.deleteMany({ where: { id: { startsWith: `${prefix}-` } } }),
    db.shiftStop.deleteMany({ where: { shiftId: { in: shifts } } }),
    db.shift.deleteMany({ where: { id: { in: shifts } } }),
    db.order.deleteMany({ where: { id: { startsWith: `${prefix}-order-` } } }),
  ]);
}

test("next-stop read eligibility, recorded reference, authorization and immutability", async t => {
  let verifiedDatabase = false;
  try {
    const [target] = await db.$queryRaw`SELECT current_database() AS name`;
    assert.equal(target.name, "veylo_demo");
    verifiedDatabase = true;
    const [seedStop] = fixture.publishedShift.response.body.stops;
    const [seedOrder, hub, hubB, rider, otherRider, hubBRider, dispatcher, admin] = await Promise.all([
      db.order.findUniqueOrThrow({ where: { id: seedStop.order.id } }),
      db.hub.findUniqueOrThrow({ where: { id: baseShift.hubId } }),
      db.hub.findUniqueOrThrow({ where: { code: "hub-b" } }),
      db.user.findUniqueOrThrow({ where: { id: baseShift.riderId } }),
      db.user.findUniqueOrThrow({ where: { id: fixture.roles.otherRider.id } }),
      db.user.findUniqueOrThrow({ where: { email: "rider-hub-b@example.test" } }),
      db.user.findUniqueOrThrow({ where: { id: fixture.roles.dispatcher.id } }),
      db.user.findFirstOrThrow({ where: { role: "ADMIN" } }),
    ]);
    const cookies = await Promise.all([rider, otherRider, hubBRider, dispatcher, admin].map(user => signIn(user)));
    const [riderCookie, otherCookie, hubBCookie, dispatcherCookie, adminCookie] = cookies;

    // Every row is a throwaway copy; parent seed records are never modified.
    const states = ["plain", "abort", "started", "arrived", "failed", "successful", "cancelled", "closed", "released-old", "redispatch-new", "no-coordinates", "released-tie", "failed-then-aborted"];
    const rows = new Map();
    const copyOrder = (key, overrides = {}) => ({
      ...seedOrder, id: `${id}-order-${key}`, order_code: `N${id.slice(5, 13)}-${key}`, normalized_code: `n${id.slice(5, 13)}-${key}`,
      recipient_name: "Synthetic Integration Recipient", recipient_phone: "0900000000", delivery_address: "Synthetic address",
      status: "NEW", cancellation_reason: null, priority: "HIGH", window_start: new Date("2026-12-01T00:00:00Z"),
      window_end: new Date("2026-12-02T00:00:00Z"), latitude: 0, longitude: 0, version: 1, ...overrides,
    });
    await t.test("partial setup is cleaned after an assertion failure and cleanup is idempotent", async () => {
      const probe = `${id}-order-cleanup-probe`;
      const order = { ...copyOrder("cleanup-probe"), id: `${probe}-order-one` };
      await assert.rejects(async () => {
        try {
          await db.order.create({ data: order });
          assert.fail("synthetic assertion failure");
        } finally {
          await cleanup(probe);
        }
      }, { code: "ERR_ASSERTION", message: "synthetic assertion failure" });
      await cleanup(probe);
      assert.equal(await db.order.count({ where: { id: order.id } }), 0);
      assert.ok(await db.order.findUnique({ where: { id: seedOrder.id } }), "seed order remains");
    });

    for (const [n, key] of states.entries()) {
      const order = copyOrder(key, key === "no-coordinates" ? { latitude: null, longitude: null } : {});
      const stop = { id: `${id}-stop-${key}`, shiftId, orderId: order.id, sequence: n + 1,
        releasedAt: key.startsWith("released-") ? new Date("2026-11-30T00:00:00Z") : null };
      rows.set(key, { order, stop });
    }
    rows.get("cancelled").order.status = "CANCELLED";
    rows.get("cancelled").order.cancellation_reason = "Synthetic cancellation";
    rows.get("closed").order.status = "CLOSED";
    rows.get("released-old").order.latitude = 10;
    rows.get("released-old").order.longitude = 10;
    rows.get("released-tie").order.latitude = 20;
    rows.get("released-tie").order.longitude = 20;
    rows.get("redispatch-new").order = rows.get("released-old").order;
    rows.get("redispatch-new").stop.orderId = rows.get("released-old").order.id;
    rows.get("no-coordinates").order.latitude = null;
    rows.get("no-coordinates").order.longitude = null;
    const otherShiftOrder = copyOrder("other-shift", { latitude: 40, longitude: 40 });
    const otherShiftStop = { id: `${id}-stop-other-shift`, shiftId: otherShiftId, orderId: otherShiftOrder.id, sequence: 1 };

    const attempt = (key, state, { attemptId = `${id}-attempt-${key}`, startedAt = "2026-12-01T08:00:00Z", finishedAt = null,
      arrivedAt = null, riderId = rider.id, hubId = hub.id, stopKey = key } = {}) => ({
      id: attemptId, hubId, riderId, shiftId, orderId: rows.get(stopKey).order.id, stopId: rows.get(stopKey).stop.id,
      state, startedAt: new Date(startedAt), arrivedAt: arrivedAt && new Date(arrivedAt), finishedAt: finishedAt && new Date(finishedAt),
    });
    const attempts = [
      attempt("abort", "ABORTED", { finishedAt: "2026-12-01T09:40:00Z" }),
      attempt("started", "STARTED"),
      attempt("arrived", "ARRIVED", { arrivedAt: "2026-12-01T08:10:00Z" }),
      attempt("failed", "FAILED", { finishedAt: "2026-12-01T09:20:00Z", startedAt: "2026-12-01T09:15:00Z" }),
      attempt("successful", "SUCCESSFUL", { finishedAt: "2026-12-01T08:05:00Z" }),
      attempt("released-old", "FAILED", { finishedAt: "2026-12-01T09:30:00Z" }),
      // Finished time, not a later start time, selects the reference. This failed-before-arrival record
      // is newer by completion than the SUCCESSFUL attempt above and must still be used.
      attempt("no-coordinates", "FAILED", { finishedAt: "2026-12-01T09:20:00Z", startedAt: "2026-12-01T09:10:00Z" }),
    ];
    // A newer coordinate-less completion is skipped; the next usable completion is the released stop.
    attempts[6].stopId = rows.get("no-coordinates").stop.id;
    attempts[6].orderId = rows.get("no-coordinates").order.id;
    const coordinateLess = { ...attempts[6], id: `${id}-attempt-coordinate-less`, finishedAt: new Date("2026-12-01T09:50:00Z") };
    const abortedNewer = attempt("abort", "ABORTED", { attemptId: `${id}-attempt-aborted-newer`, finishedAt: "2026-12-01T09:55:00Z" });
    // Equal-time completed records choose the lexically smaller ID; their different coordinates expose the choice.
    const tiedA = attempt("released-tie", "FAILED", { attemptId: `${id}-attempt-00-tie-a`, finishedAt: "2026-12-01T09:30:00Z" });
    const tiedZ = attempt("released-old", "SUCCESSFUL", { attemptId: `${id}-attempt-tie-z`, finishedAt: "2026-12-01T09:30:00Z" });
    const foreignRiderHistory = attempt("released-old", "SUCCESSFUL", { attemptId: `${id}-attempt-foreign-rider`,
      finishedAt: "2026-12-01T10:30:00Z", riderId: otherRider.id });
    const foreignHubHistory = attempt("released-old", "SUCCESSFUL", { attemptId: `${id}-attempt-foreign-hub`,
      finishedAt: "2026-12-01T10:40:00Z", riderId: hubBRider.id, hubId: hubB.id });
    const otherShiftHistory = { ...attempt("released-old", "SUCCESSFUL", { attemptId: `${id}-attempt-other-shift`,
      finishedAt: "2026-12-01T10:50:00Z" }), shiftId: otherShiftId, orderId: otherShiftOrder.id, stopId: otherShiftStop.id };
    // This second equal-time record would change distance if tie handling chose Z.
    const history = [...attempts.slice(0, 6), coordinateLess, abortedNewer, tiedA, tiedZ,
      attempt("failed-then-aborted", "FAILED", { finishedAt: "2026-12-01T08:10:00Z" }),
      attempt("failed-then-aborted", "ABORTED", { attemptId: `${id}-later-abort`, startedAt: "2026-12-01T08:15:00Z", finishedAt: "2026-12-01T08:20:00Z" }),
      foreignRiderHistory, foreignHubHistory, otherShiftHistory];

    const syntheticShift = { ...baseShift, id: shiftId, state: "PUBLISHED", version: 1, publishedAt: new Date(),
      startsAt: new Date("2026-12-01T00:00:00Z"), endsAt: new Date("2026-12-01T23:59:00Z"),
    };
    await db.$transaction(async tx => {
      const uniqueOrders = new Map([...rows.values()].map(({ order }) => [order.id, order]));
      for (const order of uniqueOrders.values()) await tx.order.create({ data: order });
      await tx.order.create({ data: otherShiftOrder });
      await tx.shift.create({ data: syntheticShift });
      await tx.shift.create({ data: { ...syntheticShift, id: otherShiftId } });
      await tx.shift.create({ data: { ...syntheticShift, id: emptyShiftId } });
      await tx.shiftStop.createMany({ data: [...rows.values()].map(({ stop }) => stop) });
      await tx.shiftStop.create({ data: otherShiftStop });
      await tx.deliveryAttempt.createMany({ data: history });
    });

    await t.test("empty published shift has an empty recommendation and honest HTTP page", async () => {
      const before = await db.$transaction([
        db.deliveryAttempt.count(), db.shiftStop.count(),
        db.shift.findUniqueOrThrow({ where: { id: emptyShiftId } }),
      ]);
      const response = await read("/" + emptyShiftId, riderCookie);
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.deepEqual(body.stops, []);
      assert.deepEqual(body.recommendation, { ranked: [], suggestedStopId: null, reason: null, referenceSource: "UNAVAILABLE" });
      const page = await fetch(`${origin}/rider/shifts/${emptyShiftId}`, { headers: { cookie: riderCookie } });
      assert.equal(page.status, 200);
      const html = (await page.text()).replace(/<!--.*?-->/g, "");
      assert.ok(html.includes("Assigned stops (0)"));
      assert.ok(html.includes("No assigned stops on this shift."));
      assert.ok(!html.includes("View reason") && !html.includes("Suggested") && !html.includes("recommendation is unavailable"));
      assert.equal((await read("/" + emptyShiftId, otherCookie)).status, 403);
      const after = await db.$transaction([
        db.deliveryAttempt.count(), db.shiftStop.count(),
        db.shift.findUniqueOrThrow({ where: { id: emptyShiftId } }),
      ]);
      assert.deepEqual(after, before);
    });

    const before = await db.$transaction([
      db.deliveryAttempt.count({ where: { id: { startsWith: `${id}-` } } }),
      db.shiftStop.count({ where: { shiftId } }), db.shift.findUniqueOrThrow({ where: { id: shiftId }, select: { version: true } }),
    ]);
    const response = await read("/" + shiftId, riderCookie);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.stops.map(stop => stop.id), [...rows.values()].filter(({ stop }) => !stop.releasedAt).map(({ stop }) => stop.id));
    assert.deepEqual(body.recommendation.ranked.map(item => item.stopId), [rows.get("redispatch-new").stop.id, rows.get("plain").stop.id, rows.get("abort").stop.id]);
    assert.equal(body.recommendation.referenceSource, "COMPLETED_ATTEMPT");
    const page = await fetch(`${origin}/rider/shifts/${shiftId}`, { headers: { cookie: riderCookie } });
    assert.equal(page.status, 200);
    const html = await page.text();
    const runner = rows.get("plain");
    assert.ok(html.replace(/<!--.*?-->/g, "").includes(`Compared with next-ranked stop #${runner.stop.sequence} (${runner.order.order_code})`), "comparison must identify visible stop sequence and order code");
    assert.ok(html.replace(/<!--.*?-->/g, "").includes(`${rows.get("failed-then-aborted").order.order_code} · Unavailable`), "FAILED then ABORTED must not show Ready to start");
    assert.ok(body.recommendation.ranked[0].distanceMeters > 1_500_000 && body.recommendation.ranked[0].distanceMeters < 1_600_000);
    assert.ok(body.recommendation.ranked[1].distanceMeters > 3_000_000 && body.recommendation.ranked[1].distanceMeters < 3_200_000);
    assert.equal(body.recommendation.ranked[2].distanceMeters, body.recommendation.ranked[1].distanceMeters);
    assert.ok(body.stops.find(stop => stop.id === rows.get("started").stop.id).activeAttempt);
    assert.ok(body.stops.find(stop => stop.id === rows.get("arrived").stop.id).activeAttempt);
    const rankedIds = new Set(body.recommendation.ranked.map(item => item.stopId));
    for (const stop of body.stops) assert.equal(stop.order.eligible, rankedIds.has(stop.id), `DTO eligibility: ${stop.id}`);
    assert.equal(body.stops.find(stop => stop.id === rows.get("failed-then-aborted").stop.id).order.eligible, false);
    assert.equal(body.recommendation.ranked.some(item => item.stopId === rows.get("released-old").stop.id), false);

    assert.equal((await read("/" + shiftId, "")).status, 401);
    assert.equal((await read("/" + shiftId, hubBCookie)).status, 403);
    for (const cookie of [otherCookie, dispatcherCookie, adminCookie]) assert.equal((await read("/" + shiftId, cookie)).status, 403);
    const stopRead = await read(`/${shiftId}/stops/${rows.get("plain").stop.id}`, riderCookie);
    assert.equal(stopRead.status, 200);
    assert.equal(Object.hasOwn(await stopRead.json(), "recommendation"), false);
    await db.shift.updateMany({ where: { id: shiftId }, data: { state: "DRAFT", publishedAt: null } });
    assert.equal((await read("/" + shiftId, riderCookie)).status, 403);
    await db.shift.updateMany({ where: { id: shiftId }, data: { state: "COMPLETED", publishedAt: new Date() } });
    assert.equal((await read("/" + shiftId, riderCookie)).status, 403);
    await db.shift.updateMany({ where: { id: shiftId }, data: { state: "PUBLISHED" } });
    const after = await db.$transaction([
      db.deliveryAttempt.count({ where: { id: { startsWith: `${id}-` } } }),
      db.shiftStop.count({ where: { shiftId } }), db.shift.findUniqueOrThrow({ where: { id: shiftId }, select: { version: true } }),
    ]);
    assert.deepEqual(after, before);
  } finally {
    try {
      if (verifiedDatabase) {
        await cleanup(id);
      }
    } finally {
      await db.$disconnect();
    }
  }
});

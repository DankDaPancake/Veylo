import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import fixture from "../../docs/test/pa4-fixtures/f03-f04-contract-v0.1.json" with { type: "json" };
import { signInAt } from "./helpers/sign-in.mjs";

const url = process.env.DATABASE_URL ?? "";
assertDemoDatabaseUrl(url);
const origin = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
const { shift, stops } = fixture.publishedShift.response.body;

function signIn(id) {
  return signInAt(origin, id + "@example.test", process.env.VEYLO_PA4_DEMO_PASSWORD);
}

async function call(path, cookie, body) {
  const response = await fetch(origin + "/api/rider/shifts" + path, {
    method: body ? "POST" : "GET", headers: { cookie, origin, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: await response.json() };
}

after(() => db.$disconnect());

test("UC11–12: assigned work, authorization, Start and recovery on a local DB", async t => {
  const [target] = await db.$queryRaw`SELECT current_database() AS name`;
  assert.equal(target.name, "veylo_demo");
  const rider = await signIn(shift.riderId);
  const other = await signIn(fixture.roles.otherRider.id);
  const dispatcher = await signIn(fixture.roles.dispatcher.id);
  const seeded = "/" + shift.id;
  const seededStop = seeded + "/stops/" + stops[0].id;
  await t.test("only assigned published work appears in sequence", async () => {
    assert.ok((await call("", rider)).body.shifts.some(s => s.id === shift.id));
    const detail = await call(seeded, rider);
    assert.equal(detail.status, 200);
    assert.deepEqual(detail.body.stops.map(s => s.id), stops.map(s => s.id));
    assert.equal((await call(seededStop, rider)).body.stop.order.orderCode, stops[0].order.orderCode);
    assert.deepEqual((await call("", other)).body.shifts, []);
  });
  await t.test("direct reads and Start deny other Rider, Dispatcher and anonymous callers", async () => {
    for (const [cookie, status, code] of [[other, 403, "FORBIDDEN"], [dispatcher, 403, "FORBIDDEN"], ["", 401, "UNAUTHENTICATED"]]) {
      for (const [path, body] of [[seeded], [seededStop], [seededStop + "/start", fixture.start.request]]) {
        assert.deepEqual(await call(path, cookie, body), { status, body: { code } });
      }
    }
  });

  // Exercise writes on a dedicated copy; leave the demo stops usable across reruns.
  const shiftId = "qa-shift-" + randomUUID();
  const stopId = "qa-stop-" + randomUUID();
  const orderId = "qa-" + randomUUID();
  const route = "/" + shiftId + "/stops/" + stopId;
  const command = { ...fixture.start.request, stopId };
  const post = (extra = {}) => call(route + "/start", rider, { ...command, ...extra });
  const original = await db.order.findUniqueOrThrow({ where: { id: stops[0].order.id } });
  await db.$transaction(async tx => {
    await tx.order.create({ data: { ...original, id: orderId, order_code: orderId, normalized_code: orderId } });
    await tx.shift.create({ data: { ...shift, id: shiftId, state: "DRAFT", publishedAt: null,
      stops: { create: { id: stopId, orderId, sequence: 1 } },
    } });
  });
  t.after(async () => {
    await db.$transaction([
      db.startReceipt.deleteMany({ where: { orderId } }), db.deliveryAttempt.deleteMany({ where: { orderId } }),
      db.shiftStop.delete({ where: { id: stopId } }), db.shift.delete({ where: { id: shiftId } }),
      db.order.delete({ where: { id: orderId } }),
    ]);
  });
  await t.test("draft, release, stale versions and cancelled order create no attempts", async () => {
    assert.ok(!(await call("", rider)).body.shifts.some(s => s.id === shiftId));
    assert.equal((await post()).status, 403);
    await db.shift.update({ where: { id: shiftId }, data: { state: "PUBLISHED", publishedAt: new Date() } });
    for (const change of [{ expectedShiftVersion: 1 }, { expectedStopVersion: 2 }]) {
      assert.deepEqual(await post(change), { status: 409, body: { code: "STALE_ASSIGNMENT" } });
    }
    await db.shiftStop.update({ where: { id: stopId }, data: { releasedAt: new Date() } });
    assert.deepEqual(await call(route, rider), { status: 403, body: { code: "FORBIDDEN" } });
    assert.deepEqual((await call("/" + shiftId, rider)).body.stops, []);
    assert.equal((await post()).status, 403);
    await db.shiftStop.update({ where: { id: stopId }, data: { releasedAt: null } });
    await db.order.update({ where: { id: orderId }, data: { status: "CANCELLED", cancellation_reason: "Synthetic check" } });
    assert.deepEqual(await post(), { status: 409, body: { code: "STOP_INELIGIBLE" } });
    await db.order.update({ where: { id: orderId }, data: { status: "NEW", cancellation_reason: null } });
    assert.equal(await db.deliveryAttempt.count({ where: { orderId } }), 0);
  });
  await t.test("concurrent Start, lost acknowledgement, fresh key and reload keep one timestamp", async () => {
    await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT n18_test_block_start CHECK (action <> 'attempt-recorded') NOT VALID`;
    try {
      assert.equal((await post()).status, 500);
      assert.equal(await db.deliveryAttempt.count({ where: { orderId } }), 0);
      assert.equal(await db.startReceipt.count({ where: { orderId } }), 0);
    } finally {
      await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT n18_test_block_start`;
    }
    const before = new Date();
    const results = await Promise.all([post(), post(), post({ clientRequestId: "another-key" })]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 200, 201]);
    const attempt = results[0].body.attempt;
    for (const result of results) assert.deepEqual(result.body.attempt, attempt);
    assert.equal(attempt.orderId, orderId);
    assert.equal(attempt.riderId, shift.riderId);
    assert.equal(attempt.state, "STARTED");
    assert.equal(attempt.arrivedAt, null);
    await db.shift.update({ where: { id: shiftId }, data: { version: { increment: 1 } } });
    assert.deepEqual((await post()).body.attempt, attempt);
    assert.deepEqual((await call(route, rider)).body.activeAttempt, attempt);
    const saved = await db.deliveryAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    assert.equal(saved.startedAt.toISOString(), attempt.startedAt);
    assert.equal(await db.deliveryAttempt.count({ where: { orderId } }), 1);
    assert.equal(await db.startReceipt.count({ where: { orderId } }), 2);
    assert.deepEqual(await db.auditEvent.findMany({
      where: { resourceId: attempt.id, occurredAt: { gte: before, lte: new Date() } },
      select: { actorId: true, hubId: true, resourceType: true, action: true, metadata: true },
    }), [{
      actorId: shift.riderId, hubId: shift.hubId, resourceType: "DeliveryAttempt",
      action: "attempt-recorded", metadata: { state: "STARTED" },
    }]);
  });
  await t.test("a replay reports the ended attempt; an explicit new Start gets a new ID", async () => {
    const first = await db.deliveryAttempt.findFirstOrThrow({ where: { stopId } });
    await db.deliveryAttempt.update({ where: { id: first.id }, data: { state: "ABORTED", finishedAt: new Date() } });
    const recovered = await post();
    assert.equal(recovered.status, 200);
    assert.equal(recovered.body.attempt.id, first.id);
    assert.equal(recovered.body.attempt.state, "ABORTED");
    const current = (await call(route, rider)).body;
    assert.equal(current.activeAttempt, null);
    assert.equal(current.stop.order.eligible, true);
    const next = await post({ clientRequestId: "next-delivery", expectedShiftVersion: current.shift.version });
    assert.equal(next.status, 201);
    assert.notEqual(next.body.attempt.id, first.id);
    assert.equal(await db.deliveryAttempt.count({ where: { stopId, state: "STARTED" } }), 1);
  });
});

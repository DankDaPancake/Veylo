import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { signInAt, signInResponse } from "./helpers/sign-in.mjs";

assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
assert.equal(new URL(process.env.DATABASE_URL).search, "");
const origin = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const path = "/api/admin/accounts";
const demoPassword = "Veylo-PA3-demo-only!";
function request(cookie, method = "GET", data, url = path) {
  return fetch(origin + url, { method, headers: { origin, cookie, "Content-Type": "application/json" },
    body: data && JSON.stringify(data), redirect: "manual" });
}
async function refused(email, password) {
  const response = await signInResponse(origin, email, password);
  assert.equal(response.status, 401);
  assert.equal(response.headers.getSetCookie().length, 0);
}

async function waitForBlockedRequest(tx) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const [{ blocked }] = await tx.$queryRaw`SELECT EXISTS (
      SELECT 1 FROM pg_locks waiter JOIN pg_locks owner USING (transactionid)
      WHERE owner.pid = pg_backend_pid() AND owner.granted AND NOT waiter.granted
    ) AS blocked`;
    if (blocked) return;
    await delay(25);
  }
  assert.fail("Expected a request to wait on the fixture lock");
}

test("UC01 refuses a hubless operational user", async () => {
  await refused("rider@example.test", demoPassword);
});

test("Concurrent F01 account changes and F03 assignment cannot strand a draft shift", async t => {
  t.after(() => db.$disconnect());
  const admin = await signInAt(origin, "admin@example.test", demoPassword);
  const dispatcher = await signInAt(origin, "dispatcher-a@example.test", demoPassword);
  const hub = await db.hub.findUniqueOrThrow({ where: { code: "hub-a" } });
  const changes = [{ action: "edit", role: "DISPATCHER", hubId: hub.id }, { action: "deactivate", confirm: true }];

  for (const [change, first] of changes.flatMap(change => [[change, "assignment"], [change, "account"]])) {
    const created = await request(admin, "POST", { name: "Synthetic assignment candidate", email: `${randomUUID()}@example.invalid`,
      password: randomUUID(), role: "RIDER", hubId: hub.id });
    assert.equal(created.status, 201);
    const { id } = await created.json();
    await db.user.update({ where: { id }, data: { capacityKg: 5 } });
    const assign = () => request(dispatcher, "POST", { riderId: id, startsAt: "2026-12-16 07:00", endsAt: "2026-12-16 09:00" }, "/api/shifts");
    const update = () => request(admin, "PATCH", { id, ...change });
    let assignmentRequest;
    let accountRequest;
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
      if (first === "assignment") assignmentRequest = assign();
      else accountRequest = update();
      await waitForBlockedRequest(tx);
      if (first === "assignment") accountRequest = update();
      else assignmentRequest = assign();
    });
    const [assignment, accountChange] = await Promise.all([assignmentRequest, accountRequest]);
    const rider = await db.user.findUniqueOrThrow({ where: { id } });
    const shifts = await db.shift.findMany({ where: { riderId: id } });
    const events = await db.auditEvent.findMany({ where: { resourceType: "User", resourceId: id }, select: { action: true } });

    if (first === "assignment") {
      assert.equal(assignment.status, 201);
      assert.equal(accountChange.status, 409);
      assert.equal((await accountChange.json()).code, "UNFINISHED_SHIFT");
      assert.equal(shifts.length, 1);
      assert.equal(shifts[0].state, "DRAFT");
      assert.equal(rider.role, "RIDER");
      assert.equal(rider.isActive, true);
      assert.deepEqual(events, [{ action: "staff-created" }]);
    } else {
      assert.equal(assignment.status, 400);
      assert.equal((await assignment.json()).code, "RIDER_UNAVAILABLE");
      assert.equal(accountChange.status, 200);
      assert.equal(shifts.length, 0);
      assert.equal(rider.role, change.action === "edit" ? "DISPATCHER" : "RIDER");
      assert.equal(rider.isActive, change.action === "edit");
      const action = change.action === "edit" ? "staff-updated" : "staff-deactivated";
      assert.deepEqual(events.map(event => event.action).sort(), ["staff-created", action].sort());
    }
    assert.equal(rider.hubId, hub.id);
    t.diagnostic(`${change.action}: ${first} committed first; the other request was rejected`);
  }
});

test("UC02 isolated account lifecycle with real sessions and retained history", async t => {
  t.after(() => db.$disconnect());
  const hub = await db.hub.findUniqueOrThrow({ where: { code: "hub-a" } });
  const other = await db.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
  const admin = await signInAt(origin, "admin@example.test", demoPassword);
  const dispatcher = await signInAt(origin, "dispatcher-a@example.test", demoPassword);
  assert.equal((await request("")).status, 401);
  assert.equal((await request(dispatcher)).status, 403);
  assert.equal((await request(dispatcher, "POST", {})).status, 403);
  const response = await request(admin);
  assert.equal(response.status, 200);
  const list = await response.json();
  assert.ok(list.hubs.some(h => h.id === hub.id));
  assert.ok(list.accounts.every(a => !("password" in a || "sessions" in a || "accounts" in a)));
  const self = list.accounts.find(a => a.email === "admin@example.test");
  const edit = { action: "edit", role: "DISPATCHER", hubId: hub.id };
  const lock = { action: "deactivate", confirm: true };
  for (const change of [edit, lock]) assert.equal((await request(admin, "PATCH", { id: self.id, ...change })).status, 409);

  const email = `staff-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  const input = { email, password, name: "Synthetic Staff", role: "DISPATCHER", hubId: hub.id };
  const signup = await request("", "POST", { name: input.name, email, password }, "/api/auth/sign-up/email");
  assert.equal(signup.status, 400);
  assert.equal((await signup.json()).code, "EMAIL_PASSWORD_SIGN_UP_DISABLED");
  const foreign = await fetch(origin + path, {
    method: "POST", headers: { cookie: admin, origin: "https://other.invalid", "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  assert.equal(foreign.status, 403);
  for (const error of [{ hubId: null }, { hubId: "no-such-hub" }, { email: "invalid@" }, { role: "UNKNOWN" }]) {
    assert.equal((await request(admin, "POST", { ...input, ...error })).status, 400);
  }
  assert.equal(await db.user.count({ where: { email } }), 0);
  const invalidEmail = `first..${email}`;
  const invalid = await request(admin, "POST", { ...input, email: invalidEmail });
  assert.equal(invalid.status, 400);
  assert.equal((await invalid.json()).field, "email");
  assert.equal(await db.user.count({ where: { email: invalidEmail } }), 0);
  assert.equal(await db.account.count({ where: { user: { email: invalidEmail } } }), 0);
  const credentialsBefore = await db.account.count();
  await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT test_reject_staff_create CHECK (action <> 'staff-created') NOT VALID`;
  try {
    assert.equal((await request(admin, "POST", input)).status, 500);
    assert.equal(await db.user.count({ where: { email } }), 0);
    assert.equal(await db.account.count(), credentialsBefore);
  } finally {
    await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT test_reject_staff_create`;
  }
  const created = await request(admin, "POST", input);
  assert.equal(created.status, 201);
  const { id } = await created.json();
  assert.equal((await request(admin, "POST", input)).status, 409);
  const stored = await db.account.findMany({ where: { userId: id } });
  assert.equal(stored.length, 1);
  assert.ok(stored[0].password && stored[0].password !== password);
  const sessions = [await signInAt(origin, email, password), await signInAt(origin, email, password)];
  const orders = cookie => request(cookie, "GET", undefined, "/api/orders");
  assert.equal((await orders(sessions[0])).status, 200);
  // Simulate a legacy session with a stale eligibility flag on the disposable target only.
  try {
    await db.user.update({ where: { id }, data: { isActive: false } });
    assert.equal((await orders(sessions[0])).status, 403);
  } finally {
    await db.user.update({ where: { id }, data: { isActive: true } });
  }
  assert.equal((await request(admin, "PATCH", { id, ...edit, hubId: other.id })).status, 200);
  const moved = await (await orders(sessions[0])).json();
  assert.ok(moved.orders.length && moved.orders.every(o => o.hubId === other.id));
  assert.equal((await request(admin, "PATCH", { id, ...edit, role: "RIDER" })).status, 200);
  assert.equal((await orders(sessions[0])).status, 403);
  assert.equal((await request(sessions[0])).status, 403);
  for (const endpoint of ["hub", "audit"]) {
    assert.equal((await request(sessions[0], "GET", undefined, `/api/admin/${endpoint}`)).status, 403);
  }
  const shift = await db.shift.create({ data: { hubId: hub.id, riderId: id, capacityKg: 5,
    startsAt: new Date("2026-12-15T02:00:00Z"), endsAt: new Date("2026-12-15T04:00:00Z") } });
  const code = `staff-${randomUUID().slice(0, 8)}`;
  const order = await db.order.create({ data: {
    hubId: hub.id, order_code: code, normalized_code: code, status: "NEW",
    recipient_name: "Synthetic recipient", recipient_phone: "0900000000", delivery_address: "Synthetic address",
    window_start: shift.startsAt, window_end: shift.endsAt, weight_kg: 1,
  } });
  const stop = await db.shiftStop.create({ data: { shiftId: shift.id, orderId: order.id, sequence: 1 } });
  const history = () => db.shift.findUniqueOrThrow({ where: { id: shift.id },
    include: { stops: { include: { attempts: true, order: true } } } });
  const staff = () => db.user.findUniqueOrThrow({ where: { id } });
  for (const state of ["DRAFT", "PUBLISHED"]) {
    await db.shift.update({ where: { id: shift.id }, data: { state, publishedAt: state === "DRAFT" ? null : new Date() } });
    for (const change of [edit, { ...edit, role: "RIDER", hubId: other.id }, lock]) {
      const before = [await staff(), await history()];
      const denied = await request(admin, "PATCH", { id, ...change });
      assert.equal(denied.status, 409);
      assert.equal((await denied.json()).code, "UNFINISHED_SHIFT");
      assert.deepEqual([await staff(), await history()], before);
    }
  }
  await db.deliveryAttempt.create({ data: { hubId: hub.id, riderId: id, shiftId: shift.id,
    orderId: order.id, stopId: stop.id, state: "SUCCESSFUL", startedAt: shift.startsAt, finishedAt: shift.endsAt } });
  await db.order.update({ where: { id: order.id }, data: { status: "DELIVERED" } });
  await db.shift.update({ where: { id: shift.id }, data: { state: "COMPLETED" } });
  const completed = await history();
  assert.equal(completed.stops[0].attempts[0].riderId, id);
  assert.equal((await request(admin, "PATCH", { id, action: "deactivate" })).status, 400);
  assert.equal(await db.session.count({ where: { userId: id } }), 2);
  await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT test_reject_staff_deactivate CHECK (action <> 'staff-deactivated') NOT VALID`;
  try {
    assert.equal((await request(admin, "PATCH", { id, ...lock })).status, 500);
    assert.equal((await staff()).isActive, true);
    assert.equal(await db.session.count({ where: { userId: id } }), 2);
    for (const cookie of sessions) assert.equal((await request(cookie)).status, 403);
  } finally {
    await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT test_reject_staff_deactivate`;
  }
  assert.equal((await request(admin, "PATCH", { id, ...lock })).status, 200);
  assert.equal(await db.session.count({ where: { userId: id } }), 0);
  for (const cookie of sessions) assert.equal((await orders(cookie)).status, 401);
  await refused(email, password);
  assert.equal((await request(admin)).status, 200);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id } })).isActive, false);
  assert.deepEqual(await history(), completed);
  assert.equal((await request(admin, "PATCH", { id, ...lock })).status, 200);
  const events = await db.auditEvent.findMany({ where: { resourceId: id }, select: { action: true, hubId: true, actorId: true } });
  assert.deepEqual(events.map(e => [e.action, e.hubId]).sort(), [
    ["staff-created", hub.id], ["staff-updated", hub.id], ["staff-updated", other.id], ["staff-deactivated", hub.id],
  ].sort());
  assert.ok(events.every(e => e.actorId === self.id));
});

test("UC03/04 operating hub, atomic audit and scoped ICT filters", async t => {
  t.after(() => db.$disconnect());
  const admin = await signInAt(origin, "admin@example.test", demoPassword);
  const dispatcher = await signInAt(origin, "dispatcher-a@example.test", demoPassword);
  const get = (url, cookie = admin) => request(cookie, "GET", undefined, `/api/admin/${url}`);
  const save = (data, cookie = admin) => request(cookie, "PATCH", data, "/api/admin/hub");
  for (const url of ["hub", "audit"]) {
    assert.equal((await get(url, "")).status, 401);
    assert.equal((await get(url, dispatcher)).status, 403);
  }
  const hub = await db.hub.findUniqueOrThrow({ where: { code: process.env.VEYLO_OPERATING_HUB_CODE } });
  const other = await db.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
  const riders = () => db.user.findMany({ where: { role: "RIDER" }, select: { id: true, serviceArea: true }, orderBy: { id: "asc" } });
  const originalAreas = await riders();
  const secondStaff = { name: "Synthetic auditor", email: `${randomUUID()}@example.invalid`, password: randomUUID(), role: "ADMIN", hubId: null };
  const secondCreated = await request(admin, "POST", secondStaff);
  assert.equal(secondCreated.status, 201);
  const { id: actorId } = await secondCreated.json();
  const secondAdmin = await signInAt(origin, secondStaff.email, secondStaff.password);
  const input = { name: "  Demo North  ", serviceArea: "  " };
  assert.equal((await save(input, dispatcher)).status, 403);
  assert.equal((await save({ ...input, code: other.code })).status, 400);
  assert.equal((await save({ ...input, name: " " })).status, 400);
  assert.equal((await request(admin, "PATCH", {}, "/api/admin/audit")).status, 405);
  const before = await (await get("hub")).json();
  assert.equal(before.code, hub.code);
  const missing = `missing-${randomUUID()}`;
  await db.hub.update({ where: { id: hub.id }, data: { code: missing } });
  try {
    for (const response of [await get("hub"), await get("audit"), await save(input)]) {
      assert.equal(response.status, 503);
      assert.equal((await response.json()).code, "HUB_NOT_CONFIGURED");
    }
  } finally {
    await db.hub.update({ where: { id: hub.id }, data: { code: hub.code } });
  }
  // A temporary constraint in the disposable test database forces the audit insert to fail.
  await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT test_reject_hub CHECK (action <> 'hub-updated') NOT VALID`;
  try {
    assert.equal((await save(input)).status, 500);
    assert.deepEqual(await (await get("hub")).json(), before);
  } finally {
    await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT test_reject_hub`;
  }
  const count = () => db.auditEvent.count({ where: { action: "hub-updated", resourceId: hub.id } });
  const initial = await count();
  for (const result of await Promise.all([save(input), save(input, secondAdmin)])) assert.equal(result.status, 200);
  assert.equal(await count(), initial + 1);
  assert.deepEqual(await (await get("hub")).json(), { code: hub.code, name: "Demo North", serviceArea: null });
  assert.deepEqual(await db.hub.findUnique({ where: { id: other.id } }), other);
  assert.deepEqual(await riders(), originalAreas);
  const restore = { name: hub.name, serviceArea: hub.serviceArea ?? "" };
  const secondAdminEvents = { actorId, action: "hub-updated", resourceId: hub.id };
  const previousEvents = await db.auditEvent.findMany({ where: secondAdminEvents, select: { id: true } });
  let waitingSave;
  const [{ releasedAfter }] = await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "Hub" WHERE id = ${hub.id} FOR UPDATE`;
    waitingSave = save(restore, secondAdmin);
    // Wait for a request to block on this transaction, then capture a timestamp before releasing the lock.
    await waitForBlockedRequest(tx);
    // Ensure distinct millisecond timestamps even if the waiter queued within the last tick.
    await delay(50);
    return tx.$queryRaw`SELECT clock_timestamp()::timestamptz(3) AS "releasedAfter"`;
  });
  assert.equal((await waitingSave).status, 200);
  const [restored, ...unexpected] = await db.auditEvent.findMany({ where: {
    ...secondAdminEvents, id: { notIn: previousEvents.map(event => event.id) },
  } });
  assert.ok(restored);
  assert.equal(unexpected.length, 0);
  assert.ok(restored.occurredAt >= releasedAfter, "The audit timestamp must be taken after the lock wait");
  const action = "staff-created";
  const dates = ["16:59:59.999", "17:00:00.000", "23:00:00.000", "23:30:00.000", "23:45:00.000"];
  const rows = dates.map((time, i) => ({ id: `${actorId}-${i}`, actorId, action, resourceType: i === 4 ? "Other" : "User",
    resourceId: randomUUID(), hubId: [hub.id, hub.id, null, other.id, null][i], metadata: { hidden: true },
    occurredAt: new Date(`2020-01-01T${time}Z`) }));
  const tied = { ...rows[1], id: `${actorId}-tie`, resourceId: randomUUID() };
  rows.push(tied, { ...rows[1], id: `${actorId}-next`, resourceId: randomUUID(), occurredAt: new Date("2020-01-02T17:00:00Z") });
  await db.auditEvent.createMany({ data: rows });
  const query = `audit?from=2020-01-02&to=2020-01-02&actorId=${actorId}&action=${action}`;
  const found = await (await get(query)).json();
  assert.deepEqual(found.map(e => e.resourceId), [rows[2].resourceId, tied.resourceId, rows[1].resourceId]);
  assert.ok(found.every(e => !("metadata" in e)));
  assert.deepEqual(await (await get(query.replace(action, "hub-updated"))).json(), []);
  assert.deepEqual(await (await get(query.replace(actorId, "unknown"))).json(), []);
  for (const url of ["audit?from=2026-02-30", "audit?from=2026-01-02&to=2026-01-01"]) {
    assert.equal((await get(url)).status, 400);
  }
});

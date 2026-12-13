import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { signInAt, signInResponse } from "./helpers/sign-in.mjs";

assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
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

test("UC01 refuses a hubless operational user", async () => {
  await refused("rider@example.test", demoPassword);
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
  assert.equal((await request(admin, "PATCH", { id, ...lock })).status, 200);
  assert.equal(await db.session.count({ where: { userId: id } }), 0);
  for (const cookie of sessions) assert.equal((await orders(cookie)).status, 401);
  await refused(email, password);
  assert.equal((await request(admin)).status, 200);
  assert.equal((await db.user.findUniqueOrThrow({ where: { id } })).isActive, false);
  assert.deepEqual(await history(), completed);
});

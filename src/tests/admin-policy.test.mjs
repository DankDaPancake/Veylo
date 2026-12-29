import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { eligible, canAccess, parseAccount, checkChange, AccountError } from "../lib/admin/policy.ts";

const fixture = JSON.parse(readFileSync(new URL("../../docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json", import.meta.url), "utf8"));
const admin = fixture.users.find(u => u.id === "pa5-admin");
const rider = fixture.users.find(u => u.id === "pa5-rider-a");
const create = { name: " Test ", role: "DISPATCHER", hubId: rider.hubId, email: " Test@EXAMPLE.invalid ", password: "synthetic-only" };
const rejects = (fn, field) => assert.throws(fn, e => e instanceof AccountError && e.field === field);

test("active hubless Administrator, inactive users and role isolation follow T02", () => {
  for (const [items, role] of [[fixture.staffAdministration, "ADMIN"], [fixture.dispatcherOperations, "DISPATCHER"]]) {
    for (const item of items) {
      const user = fixture.users.find(u => u.id === item.actorId);
      assert.equal(canAccess(user, role), item.expectedAccess === "allow");
    }
  }
  for (const role of ["DISPATCHER", "RIDER"]) assert.equal(eligible({ ...rider, role, hubId: null }), false);
  assert.equal(eligible(null), false);
  assert.equal(canAccess(rider, "RIDER"), true);
  assert.equal(canAccess({ ...rider, isActive: false }, "RIDER"), false);
});

test("provisioning rejects consecutive dots in the email local part just like sign-in", () => {
  rejects(() => parseAccount({ ...create, email: "first..last@example.invalid" }, "create"), "email");
});

test("account parser validates role, membership, credential and operation boundaries", () => {
  assert.deepEqual(parseAccount(create, "create"), { ...create, name: "Test", email: "test@example.invalid" });
  for (const [field, value] of Object.entries({ name: "  ", hubId: null, role: "OTHER", email: "bad@", password: "x" })) {
    rejects(() => parseAccount({ ...create, [field]: value }, "create"), field);
  }
  rejects(() => parseAccount({ ...create, isActive: true }, "create"), "body");
  rejects(() => parseAccount({ id: rider.id, action: "deactivate" }, "change"), "confirm");
  rejects(() => parseAccount({ id: rider.id, action: "edit", ...create }, "change"), "body");
  assert.equal(parseAccount({ ...create, role: "ADMIN", hubId: null }, "create").hubId, null);
});

test("self-protection and unfinished Rider shifts block changes, completed work does not", () => {
  const lock = { id: admin.id, action: "deactivate", confirm: true };
  const edit = { id: admin.id, action: "edit", role: "DISPATCHER", hubId: rider.hubId };
  for (const change of [lock, edit]) rejects(() => checkChange(admin.id, admin, change, false), "account");
  for (const change of [lock, edit, { ...edit, role: "RIDER", hubId: "other" }]) {
    rejects(() => checkChange(admin.id, rider, { ...change, id: rider.id }, true), "account");
    assert.doesNotThrow(() => checkChange(admin.id, rider, { ...change, id: rider.id }, false));
  }
});

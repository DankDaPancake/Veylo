import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { signInAt } from "./helpers/sign-in.mjs";

test("UC12–13 HTTP commands, database outcomes, POD, redispatch and confirmed closure", async (t) => {
  assertDemoDatabaseUrl(process.env.DATABASE_URL);
  const origin = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(origin).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const id = "dr-" + randomUUID();
  const orderIds = [id + "a", id + "b"];
  const shiftIds = [id + "-source", id + "-next"];
  const stopIds = [id + "-a", id + "-b"];
  const seeded = await db.order.findUniqueOrThrow({ where: { id: "order-pa4-a01" } });
  const shift = await db.shift.findUniqueOrThrow({ where: { id: "shift-pa4-a01" } });
  const login = (id) => signInAt(origin, id + "@example.test", process.env.VEYLO_PA4_DEMO_PASSWORD);
  const rider = await login("rider-pa4-a"),
    other = await login("rider-pa4-b"),
    dispatcher = await login("dispatcher-pa4-a");
  const outside = await signInAt(origin, "dispatcher-b@example.test", "Veylo-PA3-demo-only!");
  const admin = await signInAt(origin, "admin@example.test", "Veylo-PA3-demo-only!");
  const dispatcherId = (await db.user.findUniqueOrThrow({ where: { email: "dispatcher-pa4-a@example.test" } })).id;
  const auditSince = new Date();
  async function attemptAudit(attemptId, states) {
    const rows = await db.auditEvent.findMany({
      where: { resourceId: attemptId, occurredAt: { gte: auditSince, lte: new Date() } },
      select: { action: true, actorId: true, hubId: true, resourceType: true, metadata: true },
    });
    assert.deepEqual(rows.sort((a, b) => String(a.metadata?.state).localeCompare(String(b.metadata?.state))),
      [...states].sort().map((state) => ({
        action: "attempt-recorded", actorId: shift.riderId, hubId: shift.hubId,
        resourceType: "DeliveryAttempt", metadata: { state },
      })),
    );
  }
  const response = (path, cookie, options = {}) =>
    fetch(origin + path, { ...options, headers: { cookie, origin, ...options.headers } });
  const post = (path, cookie, value) =>
    response(path, cookie, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(value),
    });
  async function event(attemptId, action, fields = {}, cookie = rider) {
    const body = new FormData();
    body.set("action", action);
    for (const [k, v] of Object.entries(fields)) body.set(k, v);
    return response("/api/rider/attempts/" + attemptId, cookie, { method: "POST", body });
  }
  async function start(stopId) {
    const stop = await db.shiftStop.findUniqueOrThrow({
      where: { id: stopId },
      include: { shift: true },
    });
    const r = await post("/api/rider/shifts/" + stop.shiftId + "/stops/" + stopId + "/start", rider, {
      clientRequestId: randomUUID(),
      expectedStopVersion: stop.version,
      expectedShiftVersion: stop.shift.version,
    });
    assert.equal(r.status, 201);
    return (await r.json()).attempt.id;
  }
  await db.$transaction(async (tx) => {
    for (const key of shiftIds) await tx.shift.create({ data: { ...shift, id: key } });
    for (const [i, key] of orderIds.entries()) {
      await tx.order.create({
        data: {
          ...seeded,
          id: key,
          order_code: key,
          normalized_code: key,
          version: 1,
          status: "NEW",
          cancellation_reason: null,
        },
      });
      await tx.shiftStop.create({
        data: { id: stopIds[i], shiftId: shiftIds[0], orderId: key, sequence: i + 1 },
      });
    }
  });
  t.after(async () => {
    const orders = { in: orderIds };
    await db.$transaction([
      db.failureResolution.deleteMany({ where: { attempt: { orderId: orders } } }),
      db.deliveryProof.deleteMany({ where: { attempt: { orderId: orders } } }),
      db.startReceipt.deleteMany({ where: { orderId: orders } }),
      db.deliveryAttempt.deleteMany({ where: { orderId: orders } }),
      db.shiftStop.deleteMany({ where: { orderId: orders } }),
      db.shift.deleteMany({ where: { id: { in: shiftIds } } }),
      db.order.deleteMany({ where: { id: orders } }),
    ]);
    await db.$disconnect();
  });
  await t.test(
    "arrival, invalid and oversized proof, accepted photo, guarded bytes and immutable intake",
    async () => {
      const a = await start(stopIds[0]);
      const proof = "/api/dispatch/proof/" + a;
      const pendingProof = await response(proof, dispatcher);
      assert.equal(pendingProof.status, 404);
      assert.deepEqual(await pendingProof.json(), { code: "NOT_FOUND" });
      assert.equal((await event(a, "arrive", {}, other)).status, 403);
      assert.equal((await event(a, "arrive", {}, dispatcher)).status, 403);
      assert.equal(
        (
          await post("/api/orders/" + orderIds[0] + "/cancel", dispatcher, {
            version: 1,
            reason: "Synthetic cancellation",
          })
        ).status,
        409,
      );
      assert.equal((await event(a, "success")).status, 400);
      const r = await event(a, "arrive");
      assert.equal(r.status, 200);
      const arrival = (await r.json()).attempt;
      const replay = (await (await event(a, "arrive")).json()).attempt;
      assert.equal(arrival.arrivedAt, replay.arrivedAt);
      assert.ok(arrival.arrivedAt && arrival.startedAt);
      assert.equal(
        (
          await event(a, "success", {
            photo: new File([new Uint8Array(5000001)], "big.png", { type: "image/png" }),
          })
        ).status,
        413,
      );
      assert.equal(
        (await event(a, "success", { photo: new File(["broken"], "bad.png", { type: "image/png" }) }))
          .status,
        400,
      );
      assert.equal((await db.deliveryAttempt.findUniqueOrThrow({ where: { id: a } })).state, "ARRIVED");
      const bytes = await sharp({
        create: { width: 32, height: 24, channels: 3, background: "#87ceb7" },
      })
        .png()
        .toBuffer();
      const photo = new File([bytes], "proof.png", { type: "image/png" });
      // Force the audit insert to fail after the successful delivery writes are staged.
      await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT n18_test_block_attempt CHECK (action <> 'attempt-recorded') NOT VALID`;
      try {
        assert.equal((await event(a, "success", { photo })).status, 500);
        assert.equal(await db.deliveryProof.count({ where: { attemptId: a } }), 0);
        assert.equal((await db.deliveryAttempt.findUniqueOrThrow({ where: { id: a } })).state, "ARRIVED");
        assert.equal((await db.order.findUniqueOrThrow({ where: { id: orderIds[0] } })).status, "NEW");
      } finally {
        await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT n18_test_block_attempt`;
      }
      const saves = await Promise.all([event(a, "success", { photo }), event(a, "success", { photo })]);
      assert.deepEqual(
        saves.map((s) => s.status),
        [200, 200],
      );
      assert.equal((await event(a, "failure", { reason: "REFUSED" })).status, 409);
      assert.deepEqual(Buffer.from(await (await response(proof, dispatcher)).arrayBuffer()), bytes);
      assert.equal((await response(proof, rider)).status, 403);
      const outsideProof = await response(proof, outside);
      assert.equal(outsideProof.status, 403, "A Dispatcher outside the proof's hub is forbidden under N05");
      assert.deepEqual(await outsideProof.json(), { code: "FORBIDDEN" });
      const unknownAttempt = await response("/api/dispatch/proof/" + id + "-missing", outside);
      assert.equal(unknownAttempt.status, 403);
      assert.deepEqual(await unknownAttempt.json(), { code: "FORBIDDEN" });
      assert.equal(
        (await db.order.findUniqueOrThrow({ where: { id: orderIds[0] } })).status,
        "DELIVERED",
      );
      await attemptAudit(a, ["STARTED", "ARRIVED", "SUCCESSFUL"]);
      const query = new URLSearchParams({ action: "attempt-recorded", actorId: shift.riderId });
      const audit = await response(`/api/admin/audit?${query}`, admin);
      assert.equal(audit.status, 200);
      const visible = (await audit.json()).filter((row) => row.resourceId === a);
      assert.equal(visible.length, 3);
      for (const row of visible) {
        assert.equal(row.actorId, shift.riderId);
        assert.equal(row.action, "attempt-recorded");
        assert.equal(row.resourceType, "DeliveryAttempt");
        assert.ok(!Object.hasOwn(row, "metadata"));
      }
    },
  );
  await t.test(
    "three distinct failures, no count for abort/replay, atomic redispatch and explicit closure",
    async () => {
      let stopId = stopIds[1],
        a = await start(stopId);
      assert.equal((await event(a, "abort")).status, 400);
      assert.equal((await event(a, "abort", { confirmed: "true" })).status, 200);
      assert.equal((await event(a, "abort", { confirmed: "true" })).status, 200);
      await attemptAudit(a, ["STARTED", "ABORTED"]);
      for (let failure = 1; failure <= 3; failure++) {
        a = await start(stopId);
        const decisionPath = "/api/dispatch/resolutions/" + a;
        if (failure === 1) {
          assert.equal((await event(a, "failure", { reason: "OTHER", comment: "example" })).status, 400);
          assert.equal((await event(a, "failure", { reason: "UNSAFE_ACCESS" })).status, 400);
        } else {
          assert.equal((await event(a, "arrive")).status, 200);
          assert.equal((await event(a, "failure", { reason: "OTHER" })).status, 400);
        }
        const fields =
          failure === 1
            ? { reason: "UNSAFE_ACCESS", comment: "Synthetic obstruction" }
            : { reason: "OTHER", comment: "Synthetic reason" };
        for (let i = 0; i < 2; i++) assert.equal((await event(a, "failure", fields)).status, 200);
        const saved = await db.deliveryAttempt.findUniqueOrThrow({ where: { id: a } });
        assert.equal(saved.failureReason, fields.reason);
        assert.equal(saved.failureComment, fields.comment);
        if (failure === 1) assert.equal(saved.arrivedAt, null);
        await attemptAudit(a, failure === 1 ? ["STARTED", "FAILED"] : ["STARTED", "ARRIVED", "FAILED"]);
        const target = await db.shift.findUniqueOrThrow({ where: { id: shiftIds[failure % 2] } });
        const decision = {
          decision: "REDISPATCH",
          destinationId: target.id,
          confirmed: true,
          expectedVersion: target.version,
        };
        assert.equal((await post(decisionPath, rider, decision)).status, 403);
        assert.equal((await post(decisionPath, outside, decision)).status, 403);
        assert.equal((await db.order.findUniqueOrThrow({ where: { id: orderIds[1] } })).status, "NEW");
        if (failure < 3) {
          assert.equal(
            (await post(decisionPath, dispatcher, { ...decision, expectedVersion: 0 })).status,
            409,
          );
          await db.shift.update({ where: { id: target.id }, data: { capacityKg: "0.01" } });
          assert.equal((await post(decisionPath, dispatcher, decision)).status, 409);
          assert.equal(
            (await db.shiftStop.findUniqueOrThrow({ where: { id: stopId } })).releasedAt,
            null,
          );
          await db.shift.update({ where: { id: target.id }, data: { capacityKg: target.capacityKg } });
          if (failure === 1) {
            await db.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT n18_test_block_redispatch CHECK (action <> 'shift-reassignment') NOT VALID`;
            try {
              assert.equal((await post(decisionPath, dispatcher, decision)).status, 500);
              assert.equal(await db.failureResolution.count({ where: { attemptId: a } }), 0);
              assert.equal(await db.shiftStop.count({ where: { orderId: orderIds[1] } }), 1);
              assert.equal((await db.shiftStop.findUniqueOrThrow({ where: { id: stopId } })).releasedAt, null);
              assert.equal((await db.shift.findUniqueOrThrow({ where: { id: target.id } })).version, target.version);
            } finally {
              await db.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT n18_test_block_redispatch`;
            }
          }
          const pair = await Promise.all([
            post(decisionPath, dispatcher, decision),
            post(decisionPath, dispatcher, decision),
          ]);
          assert.deepEqual(
            pair.map((p) => p.status),
            [200, 200],
          );
          const destination = (await pair[0].json()).resolution.destinationStopId;
           assert.equal((await pair[1].json()).resolution.destinationStopId, destination);
          assert.deepEqual(await db.auditEvent.findMany({
            where: { resourceId: destination, occurredAt: { gte: auditSince, lte: new Date() } },
            select: { action: true, actorId: true, hubId: true, resourceType: true, metadata: true },
          }), [{ action: "shift-reassignment", actorId: dispatcherId, hubId: shift.hubId, resourceType: "ShiftStop", metadata: null }]);
          assert.equal(
            await db.shiftStop.count({ where: { orderId: orderIds[1], releasedAt: null } }),
            1,
          );
          stopId = destination;
        } else {
          assert.equal((await post(decisionPath, dispatcher, decision)).status, 409);
          const close = { decision: "TERMINAL_CLOSE", confirmed: true, reason: "Synthetic closure" };
          assert.equal((await post(decisionPath, dispatcher, { ...close, reason: " " })).status, 400);
          assert.equal(
            (await post(decisionPath, dispatcher, { ...close, confirmed: false })).status,
            400,
          );
          const auditBeforeClose = await db.auditEvent.count({ where: { hubId: shift.hubId } });
          for (let i = 0; i < 2; i++)
            assert.equal((await post(decisionPath, dispatcher, close)).status, 200);
          assert.equal(await db.auditEvent.count({ where: { hubId: shift.hubId } }), auditBeforeClose);
        }
      }
      const order = await db.order.findUniqueOrThrow({ where: { id: orderIds[1] } });
      assert.equal(order.status, "CLOSED");
      assert.equal(await db.deliveryAttempt.count({ where: { orderId: order.id, state: "FAILED" } }), 3);
      assert.equal(
        await db.deliveryAttempt.count({ where: { orderId: order.id, state: "ABORTED" } }),
        1,
      );
      assert.equal(await db.failureResolution.count({ where: { attempt: { orderId: order.id } } }), 3);
      assert.equal(await db.shiftStop.count({ where: { orderId: order.id, releasedAt: null } }), 0);
    },
  );

  for (const first of ["redispatch", "edit"]) {
    await t.test(`concurrent capacity change: ${first} acquires the shift first`, async () => {
      const source = shiftIds[0];
      const target = id + "-" + first;
      const incoming = randomUUID();
      const resident = randomUUID();
      shiftIds.push(target);
      orderIds.push(incoming, resident);
      await db.shift.create({ data: { ...shift, id: target, capacityKg: "10", version: 1 } });
      for (const [orderId, shiftId] of [[incoming, source], [resident, target]]) {
        await db.order.create({ data: { ...seeded, id: orderId, order_code: orderId,
          normalized_code: orderId, weight_kg: "4", version: 1 } });
        await db.shiftStop.create({ data: { id: orderId, orderId, shiftId, sequence: orderIds.length } });
      }
      const attempt = await start(incoming);
      assert.equal((await event(attempt, "failure", { reason: "UNSAFE_ACCESS", comment: "Obstruction" })).status, 200);
      const actions = {
        edit: () => response("/api/orders/" + resident, dispatcher, { method: "PATCH",
          headers: { "content-type": "application/json" }, body: JSON.stringify({ weight_kg: "7", version: 1 }) }),
        redispatch: () => post("/api/dispatch/resolutions/" + attempt, dispatcher, {
          confirmed: true, decision: "REDISPATCH", destinationId: target, expectedVersion: 1 }),
      };
      const second = first === "edit" ? "redispatch" : "edit";
      const requests = [];
      try {
        await db.$transaction(async (tx) => {
          const [{ pid }] = await tx.$queryRaw`SELECT pg_backend_pid() AS pid FROM "Shift" WHERE id=${target} FOR UPDATE`;
          for (const action of [first, second]) {
            requests.push(actions[action]());
            // Prove both API transactions are queued on this lock before releasing it.
            const deadline = Date.now() + 3000;
            for (;;) {
              await tx.$executeRaw`SELECT pg_stat_clear_snapshot()`;
              const [{ total }] = await tx.$queryRaw`
                WITH RECURSIVE waiters(pid) AS (
                  VALUES (${pid}::int)
                  UNION SELECT a.pid FROM pg_stat_activity a JOIN waiters w ON w.pid = ANY(pg_blocking_pids(a.pid))
                ) SELECT (count(*) - 1)::int AS total FROM waiters`;
              if (total >= requests.length) break;
              assert.ok(Date.now() < deadline, action + " did not wait for the destination shift");
              await new Promise((done) => setTimeout(done, 20));
            }
          }
        }, { timeout: 10000 });
      } finally {
        await Promise.allSettled(requests);
      }
      const statuses = (await Promise.all(requests)).map((r) => r.status);
      assert.deepEqual(statuses, first === "redispatch" ? [200, 400] : [200, 409]);
      const { _sum } = await db.order.aggregate({ where: { stops: { some: { shiftId: target, releasedAt: null } } },
        _sum: { weight_kg: true } });
      assert.equal(_sum.weight_kg.toString(), first === "redispatch" ? "8" : "7");
      assert.equal((await db.shift.findUniqueOrThrow({ where: { id: target } })).version, 2);
    });
  }
});

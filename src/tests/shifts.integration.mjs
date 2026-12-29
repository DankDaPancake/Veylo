import assert from "node:assert/strict";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";

assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
const base = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname));
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function call(path, cookie = "", method = "GET", body) {
  const headers = { cookie, origin: base };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

async function signIn(email) {
  const attempt = () =>
    fetch(base + "/api/auth/sign-in/email", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: base },
      body: JSON.stringify({ email, password: "Veylo-PA3-demo-only!" }),
    });
  let response = await attempt();
  if (response.status === 429) {
    const delay = Number(response.headers.get("retry-after") ?? "10");
    assert.ok(Number.isFinite(delay) && delay >= 0 && delay <= 60);
    await response.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, (delay + 1) * 1000));
    response = await attempt();
  }
  assert.equal(response.status, 200, `Sign-in failed for ${email}`);
  return response.headers.getSetCookie().map((v) => v.split(";")[0]).join("; ");
}

async function startAttemptWithLock({ riderId, hubId, stopId, expectedShiftVersion, expectedStopVersion, clientRequestId }) {
  return prisma.$transaction(async (tx) => {
    const preStop = await tx.shiftStop.findUnique({ where: { id: stopId }, select: { orderId: true, shiftId: true } });
    if (!preStop) return { status: 403, code: "FORBIDDEN" };

    await tx.$queryRaw`SELECT id FROM "Order" WHERE id IN (${Prisma.join([preStop.orderId])}) ORDER BY id FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Shift" WHERE id IN (${Prisma.join([preStop.shiftId])}) ORDER BY id FOR UPDATE`;

    const stop = await tx.shiftStop.findFirst({
      where: { id: stopId },
      include: { shift: true },
    });
    if (!stop || stop.shift.hubId !== hubId || stop.shift.riderId !== riderId || stop.shift.state !== "PUBLISHED") {
      return { status: 403, code: "FORBIDDEN" };
    }
    if (stop.releasedAt !== null || stop.shift.version !== expectedShiftVersion || stop.version !== expectedStopVersion) {
      return { status: 409, code: "STALE_ASSIGNMENT" };
    }

    const active = await tx.deliveryAttempt.findFirst({
      where: { orderId: stop.orderId, state: { in: ["STARTED", "ARRIVED"] } },
    });
    if (active) return { status: 200, attempt: active };

    const created = await tx.deliveryAttempt.create({
      data: {
        hubId,
        orderId: stop.orderId,
        shiftId: stop.shiftId,
        stopId: stop.id,
        riderId,
        state: "STARTED",
        receipts: {
          create: {
            riderId,
            orderId: stop.orderId,
            clientRequestId,
          },
        },
      },
    });
    return { status: 201, attempt: created };
  });
}

async function resetPa4Tables() {
  await prisma.failureResolution.deleteMany({});
  await prisma.deliveryProof.deleteMany({});
  await prisma.startReceipt.deleteMany({});
  await prisma.deliveryAttempt.deleteMany({});
  await prisma.shiftStop.deleteMany({});
  await prisma.shift.deleteMany({});
}

test("F03 shift planning, post-publication revisions, and AC3 concurrency verification", async (t) => {
  try {
    const [database] = await prisma.$queryRaw`SELECT current_database() AS name`;
    assert.equal(database.name, "veylo_demo");

    // Reset synthetic shift/attempt tables in disposable demo DB for deterministic reruns.
    await resetPa4Tables();
    await prisma.order.deleteMany({
      where: {
        OR: [{ order_code: { startsWith: "PA4-HEAVY-" } }, { order_code: { startsWith: "PA4-TINY-" } }],
      },
    });

    const hubA = await prisma.hub.findUniqueOrThrow({ where: { code: "hub-a" } });
    const hubB = await prisma.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
    const riderAUser = await prisma.user.findUniqueOrThrow({ where: { email: "rider-a@example.test" } });
    const riderBUser = await prisma.user.findUniqueOrThrow({ where: { email: "rider-b@example.test" } });
    const riderInactive = await prisma.user.findUniqueOrThrow({ where: { email: "rider-inactive@example.test" } });
    const riderHubBUser = await prisma.user.findUniqueOrThrow({ where: { email: "rider-hub-b@example.test" } });

    const ord1 = await prisma.order.findFirstOrThrow({ where: { hubId: hubA.id, order_code: "PA4-ORD-01" } });
    const ord2 = await prisma.order.findFirstOrThrow({ where: { hubId: hubA.id, order_code: "PA4-ORD-02" } });
    const ord3 = await prisma.order.findFirstOrThrow({ where: { hubId: hubA.id, order_code: "PA4-ORD-03" } });
    const ord4 = await prisma.order.findFirstOrThrow({ where: { hubId: hubA.id, order_code: "PA4-ORD-04" } });
    const ordHubB = await prisma.order.findFirstOrThrow({ where: { hubId: hubB.id, order_code: "PA4-HUBB-01" } });
    const heavyOrder = await prisma.order.create({
      data: {
        hubId: hubA.id,
        order_code: "PA4-HEAVY-01",
        normalized_code: "pa4-heavy-01",
        recipient_name: "Synthetic Heavy",
        recipient_phone: "0901000099",
        delivery_address: "999 Heavy Street, Ho Chi Minh City",
        window_start: new Date("2026-12-01T00:00:00Z"),
        window_end: new Date("2026-12-01T04:00:00Z"),
        weight_kg: "9.00",
        priority: "NORMAL",
      },
    });

    const cookieDispA = await signIn("dispatcher-a@example.test");
    const cookieDispB = await signIn("dispatcher-b@example.test");
    const cookieAdmin = await signIn("admin@example.test");
    const cookieRiderA = await signIn("rider-a@example.test");
    const cookieRiderB = await signIn("rider-b@example.test");
    const cookieRiderHubB = await signIn("rider-hub-b@example.test");

    await t.test("RBAC and cross-hub isolation deny unauthorized callers", async () => {
      const dispatcherRoutes = [
        ["/api/shifts", "GET"],
        ["/api/shifts/planning-context", "GET"],
      ];
      for (const [path, method] of dispatcherRoutes) {
        assert.equal((await call(path, "", method)).status, 401);
        assert.equal((await call(path, cookieAdmin, method)).status, 403);
        assert.equal((await call(path, cookieRiderA, method)).status, 403);
      }

      assert.equal((await call("/api/rider/shift", "")).status, 401);
      assert.equal((await call("/api/rider/shift", cookieAdmin)).status, 403);
      assert.equal((await call("/api/rider/shift", cookieDispA)).status, 403);

      const crossOrder = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 07:00",
        endsAt: "2026-12-01 10:00",
        riderId: riderAUser.id,
        orderIds: [ordHubB.id],
      });
      assert.equal(crossOrder.status, 409);

      const crossRider = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 07:00",
        endsAt: "2026-12-01 10:00",
        riderId: riderHubBUser.id,
        orderIds: [ord1.id],
      });
      assert.equal(crossRider.status, 400);
    });

    let publishedShiftId = "";
    let publishedShiftVersion = 0;

    await t.test("AC1 (UC09): plan, swap stops, reject invalid/over-capacity/stale, publish, and reload as Rider", async () => {
      const ctx = await call("/api/shifts/planning-context?startsAt=2026-12-01%2007:00&endsAt=2026-12-01%2010:00", cookieDispA);
      assert.equal(ctx.status, 200);
      assert.ok(ctx.data.eligibleOrders.some((o) => o.id === ord1.id));
      assert.ok(ctx.data.eligibleOrders.every((o) => o.id !== ordHubB.id));

      const badExclude = await call(
        "/api/shifts/planning-context?startsAt=2026-12-01%2007:00&endsAt=2026-12-01%2010:00&excludeShiftId=bad%00id",
        cookieDispA,
      );
      assert.equal(badExclude.status, 400);
      assert.equal(badExclude.data.code, "VALIDATION_ERROR");

      // Create draft with ord1 (1.20) + ord4 (1.50, null coords)
      const draft = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 07:00",
        endsAt: "2026-12-01 10:00",
        riderId: riderAUser.id,
        orderIds: [ord1.id, ord4.id],
        publish: false,
      });
      assert.equal(draft.status, 201);
      assert.equal(draft.data.shift.state, "DRAFT");
      const shiftId = draft.data.shift.id;

      // Draft is invisible to Rider
      const riderWhileDraft = await call("/api/rider/shift", cookieRiderA);
      assert.equal(riderWhileDraft.status, 200);
      assert.equal(riderWhileDraft.data.shift, null);

      // Cross-hub dispatcher gets 404
      assert.equal((await call(`/api/shifts/${shiftId}`, cookieDispB)).status, 404);

      // Swap stops via PATCH (ord4 -> #1, ord1 -> #2)
      const patched = await call(`/api/shifts/${shiftId}`, cookieDispA, "PATCH", {
        version: draft.data.shift.version,
        orderIds: [ord4.id, ord1.id],
      });
      assert.equal(patched.status, 200);
      assert.deepEqual(patched.data.stops.map((s) => s.orderId), [ord4.id, ord1.id]);

      // Stale version publish rejected with 409
      const stalePub = await call(`/api/shifts/${shiftId}/publish`, cookieDispA, "POST", {
        version: draft.data.shift.version,
      });
      assert.equal(stalePub.status, 409);

      // Zero-order publish blocked (create empty draft and attempt publish)
      const emptyDraft = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 10:00",
        endsAt: "2026-12-01 12:00",
        riderId: riderAUser.id,
        orderIds: [],
        publish: false,
      });
      assert.equal(emptyDraft.status, 201);
      const emptyPub = await call(`/api/shifts/${emptyDraft.data.shift.id}/publish`, cookieDispA, "POST", {
        version: emptyDraft.data.shift.version,
      });
      assert.equal(emptyPub.status, 400);

      // Over-capacity draft (ord1 1.20 + heavyOrder 9.00 = 10.20 kg > riderA 10.00 kg) blocks publish with 400 CAPACITY_EXCEEDED
      const overCapDraft = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 12:00",
        endsAt: "2026-12-01 14:00",
        riderId: riderAUser.id,
        orderIds: [ord2.id, heavyOrder.id],
        publish: false,
      });
      assert.equal(overCapDraft.status, 201);
      const overCapPub = await call(`/api/shifts/${overCapDraft.data.shift.id}/publish`, cookieDispA, "POST", {
        version: overCapDraft.data.shift.version,
      });
      assert.equal(overCapPub.status, 400);
      assert.equal(overCapPub.data.code, "CAPACITY_EXCEEDED");
      await prisma.shiftStop.deleteMany({ where: { shiftId: overCapDraft.data.shift.id } });
      await prisma.shift.delete({ where: { id: overCapDraft.data.shift.id } });

      // Concurrent overlap race: two simultaneous publishes for same rider & overlapping windows -> exactly one 201 and one 409
      const [race1, race2] = await Promise.all([
        call("/api/shifts", cookieDispA, "POST", {
          startsAt: "2026-12-02 07:00",
          endsAt: "2026-12-02 10:00",
          riderId: riderAUser.id,
          orderIds: [ord2.id],
          publish: true,
        }),
        call("/api/shifts", cookieDispA, "POST", {
          startsAt: "2026-12-02 08:00",
          endsAt: "2026-12-02 11:00",
          riderId: riderAUser.id,
          orderIds: [ord3.id],
          publish: true,
        }),
      ]);
      const raceStatuses = [race1.status, race2.status].sort((a, b) => a - b);
      assert.deepEqual(raceStatuses, [201, 409]);
      const winningRace = race1.status === 201 ? race1.data.shift.id : race2.data.shift.id;
      await prisma.shiftStop.deleteMany({ where: { shiftId: winningRace } });
      await prisma.shift.delete({ where: { id: winningRace } });

      // Publish valid swapped draft
      const published = await call(`/api/shifts/${shiftId}/publish`, cookieDispA, "POST", {
        version: patched.data.shift.version,
      });
      assert.equal(published.status, 200);
      assert.equal(published.data.shift.state, "PUBLISHED");
      publishedShiftId = published.data.shift.id;
      publishedShiftVersion = published.data.shift.version;

      // Overlapping shift for riderA rejected (09:00-11:00 overlaps 07:00-10:00), adjacent 10:00-12:00 allowed
      const overlap = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 09:00",
        endsAt: "2026-12-01 11:00",
        riderId: riderAUser.id,
        orderIds: [ord2.id],
        publish: true,
      });
      assert.equal(overlap.status, 409);

      const adjacent = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 10:00",
        endsAt: "2026-12-01 12:00",
        riderId: riderAUser.id,
        orderIds: [ord2.id],
        publish: false,
      });
      assert.equal(adjacent.status, 201);
      // Clean up the temporary adjacent draft so ord2 returns to the eligible pool for AC2/AC3
      await prisma.shiftStop.deleteMany({ where: { shiftId: adjacent.data.shift.id } });
      await prisma.shift.delete({ where: { id: adjacent.data.shift.id } });

      // Clean up emptyDraft too before AC2
      await prisma.shift.delete({ where: { id: emptyDraft.data.shift.id } });

      // Assigned Rider reloads published shift and observes swapped sequence [ord4, ord1]
      const riderView = await call("/api/rider/shift", cookieRiderA);
      assert.equal(riderView.status, 200);
      assert.equal(riderView.data.shift.id, publishedShiftId);
      assert.deepEqual(riderView.data.stops.map((s) => s.order.orderCode), ["PA4-ORD-04", "PA4-ORD-01"]);
      assert.equal(riderView.data.stops[0].order.coordinates, null);
      assert.deepEqual(riderView.data.stops[1].order.coordinates, { latitude: 10.7769, longitude: 106.7009 });
      assert.equal(riderView.data.stops[0].order.weightKg, "1.50");

      // Unassigned Rider sees empty shift and gets generic 403 on stop read
      const otherView = await call("/api/rider/shift", cookieRiderB);
      assert.deepEqual(otherView, { status: 200, data: { shift: null, stops: [] } });
      const otherStop = await call(`/api/rider/stops/${riderView.data.stops[0].id}`, cookieRiderB);
      assert.deepEqual(otherStop, { status: 403, data: { code: "FORBIDDEN" } });
      assert.deepEqual(await call(`/api/rider/stops/${riderView.data.stops[0].id}`, cookieRiderHubB), {
        status: 403,
        data: { code: "FORBIDDEN" },
      });
    });

    await t.test("AC2 (UC10): rider replacement, atomic stop transfer, stop removal, and completed read-only", async () => {
      const dispatcher = await prisma.user.findUniqueOrThrow({ where: { email: "dispatcher-a@example.test" } });
      const auditSince = new Date();
      // Inactive replacement rider rejected
      const badInactive = await call(`/api/shifts/${publishedShiftId}/replace-rider`, cookieDispA, "POST", {
        version: publishedShiftVersion,
        riderId: riderInactive.id,
      });
      assert.equal(badInactive.status, 400);

      // Valid replacement riderB succeeds
      const replacePath = `/api/shifts/${publishedShiftId}/replace-rider`;
      const replacement = {
        version: publishedShiftVersion,
        riderId: riderBUser.id,
      };
      await prisma.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT n18_test_block_replacement CHECK (action <> 'shift-reassignment') NOT VALID`;
      try {
        assert.equal((await call(replacePath, cookieDispA, "POST", replacement)).status, 500);
        const original = await prisma.shift.findUniqueOrThrow({ where: { id: publishedShiftId } });
        assert.equal(original.riderId, riderAUser.id);
        assert.equal(original.version, publishedShiftVersion);
      } finally {
        await prisma.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT n18_test_block_replacement`;
      }
      const replaced = await call(replacePath, cookieDispA, "POST", replacement);
      assert.equal(replaced.status, 200);
      assert.equal(replaced.data.shift.riderId, riderBUser.id);
      const retryReplacement = await call(replacePath, cookieDispA, "POST", replacement);
      assert.equal(retryReplacement.status, 409);
      publishedShiftVersion = replaced.data.shift.version;

      // Previous riderA loses access; new riderB sees the shift
      assert.equal((await call("/api/rider/shift", cookieRiderA)).data.shift, null);
      assert.equal((await call("/api/rider/shift", cookieRiderB)).data.shift.id, publishedShiftId);

      // Create second published shift for riderA with ord2 (2.30 kg)
      const secondShiftRes = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-01 07:00",
        endsAt: "2026-12-01 10:00",
        riderId: riderAUser.id,
        orderIds: [ord2.id],
        publish: true,
      });
      assert.equal(secondShiftRes.status, 201);
      const destShift = secondShiftRes.data.shift;

      // Create Hub B published shift to verify cross-hub transfer rejection
      const hubBShift = await call("/api/shifts", cookieDispB, "POST", {
        startsAt: "2026-12-01 07:00",
        endsAt: "2026-12-01 10:00",
        riderId: riderHubBUser.id,
        orderIds: [ordHubB.id],
        publish: true,
      });
      assert.equal(hubBShift.status, 201);

      // Over-capacity replacement rider rejected (heavyShift 10.20 kg > riderA 10.00 kg)
      const heavyShift = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-03 07:00",
        endsAt: "2026-12-03 10:00",
        riderId: riderBUser.id,
        orderIds: [heavyOrder.id, ord3.id],
        publish: true,
      });
      assert.equal(heavyShift.status, 201);
      const badOverReplace = await call(`/api/shifts/${heavyShift.data.shift.id}/replace-rider`, cookieDispA, "POST", {
        version: heavyShift.data.shift.version,
        riderId: riderAUser.id,
      });
      assert.equal(badOverReplace.status, 400);
      assert.equal(badOverReplace.data.code, "CAPACITY_EXCEEDED");

      // Over-capacity stop transfer rejected (moving heavyOrder 9.00 kg into secondShiftRes already carrying ord2 2.30 kg > riderA 10.00 kg)
      const badOverTransfer = await call(
        `/api/shifts/${heavyShift.data.shift.id}/stops/${heavyShift.data.stops[0].id}/transfer`,
        cookieDispA,
        "POST",
        {
          destinationShiftId: destShift.id,
          expectedSourceVersion: heavyShift.data.shift.version,
          expectedDestinationVersion: destShift.version,
        },
      );
      assert.equal(badOverTransfer.status, 400);
      assert.equal(badOverTransfer.data.code, "CAPACITY_EXCEEDED");

      // Recorded FAILED attempt blocks transferShiftStop (Finding 2)
      const failedAttempt = await prisma.deliveryAttempt.create({
        data: {
          hubId: hubA.id,
          orderId: ord3.id,
          shiftId: heavyShift.data.shift.id,
          stopId: heavyShift.data.stops[1].id,
          riderId: riderBUser.id,
          state: "FAILED",
          failureReason: "UNREACHABLE",
          finishedAt: new Date(),
        },
      });
      const blockedFailedTransfer = await call(
        `/api/shifts/${heavyShift.data.shift.id}/stops/${heavyShift.data.stops[1].id}/transfer`,
        cookieDispA,
        "POST",
        {
          destinationShiftId: destShift.id,
          expectedSourceVersion: heavyShift.data.shift.version,
          expectedDestinationVersion: destShift.version,
        },
      );
      assert.equal(blockedFailedTransfer.status, 409);
      assert.equal(blockedFailedTransfer.data.code, "ACTIVE_ATTEMPT_LOCK");
      await prisma.deliveryAttempt.delete({ where: { id: failedAttempt.id } });
      await prisma.shiftStop.deleteMany({ where: { shiftId: heavyShift.data.shift.id } });
      await prisma.shift.delete({ where: { id: heavyShift.data.shift.id } });

      const stopToMove = replaced.data.stops[0]; // ord4 (1.50 kg)
      // Cross-hub transfer rejected
      const crossTransfer = await call(
        `/api/shifts/${publishedShiftId}/stops/${stopToMove.id}/transfer`,
        cookieDispA,
        "POST",
        {
          destinationShiftId: hubBShift.data.shift.id,
          expectedSourceVersion: publishedShiftVersion,
          expectedDestinationVersion: hubBShift.data.shift.version,
        },
      );
      assert.equal(crossTransfer.status, 404);

      // Stale destination version rejected
      const staleTransfer = await call(
        `/api/shifts/${publishedShiftId}/stops/${stopToMove.id}/transfer`,
        cookieDispA,
        "POST",
        {
          destinationShiftId: destShift.id,
          expectedSourceVersion: publishedShiftVersion,
          expectedDestinationVersion: destShift.version + 99,
        },
      );
      assert.equal(staleTransfer.status, 409);

      // Valid atomic transfer commits both sides
      const transferPath = `/api/shifts/${publishedShiftId}/stops/${stopToMove.id}/transfer`;
      const transfer = {
        destinationShiftId: destShift.id,
        expectedSourceVersion: publishedShiftVersion,
        expectedDestinationVersion: destShift.version,
      };
      await prisma.$executeRaw`ALTER TABLE "AuditEvent" ADD CONSTRAINT n18_test_block_transfer CHECK (action <> 'shift-reassignment') NOT VALID`;
      try {
        assert.equal((await call(transferPath, cookieDispA, "POST", transfer)).status, 500);
        assert.equal((await prisma.shiftStop.findUniqueOrThrow({ where: { id: stopToMove.id } })).releasedAt, null);
        assert.equal(await prisma.shiftStop.count({ where: { orderId: stopToMove.orderId } }), 1);
        const [source, destination] = await Promise.all([publishedShiftId, destShift.id].map((id) =>
          prisma.shift.findUniqueOrThrow({ where: { id } }),
        ));
        assert.equal(source.version, publishedShiftVersion);
        assert.equal(destination.version, destShift.version);
      } finally {
        await prisma.$executeRaw`ALTER TABLE "AuditEvent" DROP CONSTRAINT n18_test_block_transfer`;
      }
      const moved = await call(transferPath, cookieDispA, "POST", transfer);
      assert.equal(moved.status, 200);
      const replayTransfer = await call(transferPath, cookieDispA, "POST", transfer);
      assert.equal(replayTransfer.status, 409);
      const audit = await prisma.auditEvent.findMany({
        where: { hubId: hubA.id, action: "shift-reassignment", occurredAt: { gte: auditSince, lte: new Date() } },
        orderBy: { resourceType: "asc" },
        select: { resourceType: true, resourceId: true, actorId: true, metadata: true },
      });
      assert.deepEqual(audit, [
        { resourceType: "Shift", resourceId: publishedShiftId, actorId: dispatcher.id, metadata: null },
        { resourceType: "ShiftStop", resourceId: moved.data.transferredStopId, actorId: dispatcher.id, metadata: null },
      ]);
      assert.deepEqual(moved.data.source.stops.map((s) => [s.sequence, s.orderId]), [[1, ord1.id]]);
      assert.deepEqual(moved.data.destination.stops.map((s) => [s.sequence, s.orderId]), [
        [1, ord2.id],
        [2, ord4.id],
      ]);
      publishedShiftVersion = moved.data.source.shift.version;

      // Remove stop (ord4) from destShift -> soft-released, order returns to eligible pool
      const destStopOrd4 = moved.data.destination.stops[1];
      const removed = await call(
        `/api/shifts/${destShift.id}/stops/${destStopOrd4.id}/remove`,
        cookieDispA,
        "POST",
        { version: moved.data.destination.shift.version },
      );
      assert.equal(removed.status, 200);
      assert.deepEqual(removed.data.stops.map((s) => s.orderId), [ord2.id]);
      const releasedRow = await prisma.shiftStop.findUniqueOrThrow({ where: { id: destStopOrd4.id } });
      assert.ok(releasedRow.releasedAt !== null);
      const ctxAfter = await call("/api/shifts/planning-context", cookieDispA);
      assert.ok(ctxAfter.data.eligibleOrders.some((o) => o.id === ord4.id));

      // Completed shift read-only enforcement
      const completedShift = await prisma.shift.create({
        data: {
          hubId: hubA.id,
          riderId: riderAUser.id,
          state: "COMPLETED",
          startsAt: new Date("2026-11-30T01:00:00Z"),
          endsAt: new Date("2026-11-30T03:00:00Z"),
          publishedAt: new Date("2026-11-30T00:30:00Z"),
          capacityKg: "10.00",
          version: 2,
        },
      });
      const completedStop = await prisma.shiftStop.create({
        data: { shiftId: completedShift.id, orderId: ord3.id, sequence: 1 },
      });
      const compRes = await call(`/api/shifts/${completedShift.id}/stops/${completedStop.id}/remove`, cookieDispA, "POST", {
        version: 2,
      });
      assert.equal(compRes.status, 409);
      assert.equal(compRes.data.code, "SHIFT_READ_ONLY");

      // Release ord3 from synthetic completed shift so AC3 can use ord3/ord4 cleanly if needed
      await prisma.shiftStop.update({ where: { id: completedStop.id }, data: { releasedAt: new Date() } });
    });

    await t.test("AC3: both concurrent orderings of Start vs reassignment", async () => {
      const riderShift = await call("/api/rider/shift", cookieRiderB);
      assert.equal(riderShift.status, 200);
      const targetShift = riderShift.data.shift;
      const lockedStop = riderShift.data.stops[0]; // ord1 on publishedShiftId

      // Ordering A: Rider Start commits FIRST -> conflicting remove/replace-rider fail with 409 ACTIVE_ATTEMPT_LOCK
      const startFirst = await startAttemptWithLock({
        riderId: riderBUser.id,
        hubId: hubA.id,
        stopId: lockedStop.id,
        expectedShiftVersion: targetShift.version,
        expectedStopVersion: lockedStop.version,
        clientRequestId: "ac3-start-first-01",
      });
      assert.equal(startFirst.status, 201);

      const blockedRemove = await call(`/api/shifts/${targetShift.id}/stops/${lockedStop.id}/remove`, cookieDispA, "POST", {
        version: targetShift.version,
      });
      assert.equal(blockedRemove.status, 409);
      assert.equal(blockedRemove.data.code, "ACTIVE_ATTEMPT_LOCK");

      const blockedReplace = await call(`/api/shifts/${targetShift.id}/replace-rider`, cookieDispA, "POST", {
        version: targetShift.version,
        riderId: riderAUser.id,
      });
      assert.equal(blockedReplace.status, 409);
      assert.equal(blockedReplace.data.code, "ACTIVE_ATTEMPT_LOCK");

      // Ordering A must also block transferring the active stop to another published shift
      const riderAShift = await call("/api/rider/shift", cookieRiderA);
      const shiftA = riderAShift.data.shift;
      const blockedTransfer = await call(
        `/api/shifts/${targetShift.id}/stops/${lockedStop.id}/transfer`,
        cookieDispA,
        "POST",
        {
          destinationShiftId: shiftA.id,
          expectedSourceVersion: targetShift.version,
          expectedDestinationVersion: shiftA.version,
        },
      );
      assert.equal(blockedTransfer.status, 409);
      assert.equal(blockedTransfer.data.code, "ACTIVE_ATTEMPT_LOCK");

      // Ordering B: Reassignment commits FIRST on riderA's shift -> stale Start rejected with 409 STALE_ASSIGNMENT
      const stopA = riderAShift.data.stops[0]; // ord2

      const reassignFirst = await call(`/api/shifts/${shiftA.id}/stops/${stopA.id}/remove`, cookieDispA, "POST", {
        version: shiftA.version,
      });
      assert.equal(reassignFirst.status, 200);

      const staleStart = await startAttemptWithLock({
        riderId: riderAUser.id,
        hubId: hubA.id,
        stopId: stopA.id,
        expectedShiftVersion: shiftA.version,
        expectedStopVersion: stopA.version,
        clientRequestId: "ac3-stale-start-01",
      });
      assert.deepEqual(staleStart, { status: 409, code: "STALE_ASSIGNMENT" });
      assert.equal(await prisma.deliveryAttempt.count({ where: { orderId: stopA.orderId } }), 0);
    });

    await t.test("PR #25 review regressions: invalid bodies, tiny weights, FAILED vs ABORTED eligibility, multi-shift rider query, and transactional PATCH snapshot", async () => {
      // 1. Invalid request bodies return 400 VALIDATION_ERROR instead of 500
      const arrayBodyRes = await call("/api/shifts", cookieDispA, "POST", []);
      assert.equal(arrayBodyRes.status, 400);
      assert.equal(arrayBodyRes.data.code, "VALIDATION_ERROR");

      const unknownFieldRes = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-05 07:00",
        endsAt: "2026-12-05 10:00",
        riderId: riderAUser.id,
        orderIds: [],
        unexpectedField: true,
      });
      assert.equal(unknownFieldRes.status, 400);
      assert.equal(unknownFieldRes.data.code, "VALIDATION_ERROR");

      // 2. Micro-weight (0.0000001 kg -> Prisma "1e-7") formats and sums cleanly across planning and rider APIs
      const tinyOrder = await prisma.order.create({
        data: {
          hubId: hubA.id,
          order_code: "PA4-TINY-01",
          normalized_code: "pa4-tiny-01",
          recipient_name: "Tiny Parcel",
          recipient_phone: "0901000077",
          delivery_address: "1 Tiny Lane",
          window_start: new Date("2026-12-05T00:00:00Z"),
          window_end: new Date("2026-12-05T04:00:00Z"),
          weight_kg: "0.0000001",
          priority: "NORMAL",
        },
      });
      const tinyCtx = await call("/api/shifts/planning-context?startsAt=2026-12-05%2007:00&endsAt=2026-12-05%2010:00", cookieDispA);
      assert.equal(tinyCtx.status, 200);
      const tinySummary = tinyCtx.data.eligibleOrders.find((o) => o.id === tinyOrder.id);
      assert.equal(tinySummary?.weightKg, "0.0000001");

      // Clear active shifts on riderA from earlier tests so we can cleanly test AM/PM shifts & FAILED/ABORTED eligibility
      await resetPa4Tables();

      // 3. Two adjacent published shifts for riderA: AM + PM reachable via ?shiftId= and availableShifts
      const amShiftRes = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-05 07:00",
        endsAt: "2026-12-05 10:00",
        riderId: riderAUser.id,
        orderIds: [tinyOrder.id, ord2.id],
        publish: true,
      });
      assert.equal(amShiftRes.status, 201);
      const pmShiftRes = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-05 13:00",
        endsAt: "2026-12-05 16:00",
        riderId: riderAUser.id,
        orderIds: [ord3.id],
        publish: true,
      });
      assert.equal(pmShiftRes.status, 201);

      const defaultRiderShift = await call("/api/rider/shift", cookieRiderA);
      assert.equal(defaultRiderShift.status, 200);
      assert.equal(defaultRiderShift.data.shift.id, amShiftRes.data.shift.id);
      assert.deepEqual(defaultRiderShift.data.availableShifts.map((s) => s.id), [
        amShiftRes.data.shift.id,
        pmShiftRes.data.shift.id,
      ]);
      assert.equal(defaultRiderShift.data.stops[0].order.weightKg, "0.0000001");

      const pmRiderShift = await call(`/api/rider/shift?shiftId=${pmShiftRes.data.shift.id}`, cookieRiderA);
      assert.equal(pmRiderShift.status, 200);
      assert.equal(pmRiderShift.data.shift.id, pmShiftRes.data.shift.id);
      assert.deepEqual(pmRiderShift.data.stops.map((s) => s.order.orderCode), ["PA4-ORD-03"]);

      // 4. FAILED attempt leaves order ineligible while keeping activeAttempt null; ABORTED keeps eligible true
      const amStopTiny = amShiftRes.data.stops[0];
      const amStopOrd2 = amShiftRes.data.stops[1];
      await prisma.deliveryAttempt.create({
        data: {
          hubId: hubA.id,
          orderId: tinyOrder.id,
          shiftId: amShiftRes.data.shift.id,
          stopId: amStopTiny.id,
          riderId: riderAUser.id,
          state: "FAILED",
          failureReason: "UNREACHABLE",
          finishedAt: new Date(),
        },
      });
      await prisma.deliveryAttempt.create({
        data: {
          hubId: hubA.id,
          orderId: ord2.id,
          shiftId: amShiftRes.data.shift.id,
          stopId: amStopOrd2.id,
          riderId: riderAUser.id,
          state: "ABORTED",
          finishedAt: new Date(),
        },
      });

      const afterOutcomeShift = await call("/api/rider/shift", cookieRiderA);
      assert.equal(afterOutcomeShift.status, 200);
      assert.equal(afterOutcomeShift.data.stops[0].activeAttempt, null);
      assert.equal(afterOutcomeShift.data.stops[0].order.eligible, false);
      assert.equal(afterOutcomeShift.data.stops[1].activeAttempt, null);
      assert.equal(afterOutcomeShift.data.stops[1].order.eligible, true);

      const failedStopRead = await call(`/api/rider/stops/${amStopTiny.id}`, cookieRiderA);
      assert.equal(failedStopRead.status, 200);
      assert.equal(failedStopRead.data.stop.activeAttempt, null);
      assert.equal(failedStopRead.data.stop.order.eligible, false);

      // 5. Draft PATCH returns the revision written inside its transaction even when racing a concurrent edit
      const raceDraft = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-06 07:00",
        endsAt: "2026-12-06 10:00",
        riderId: riderAUser.id,
        orderIds: [ord1.id],
        publish: false,
      });
      assert.equal(raceDraft.status, 201);
      assert.equal(raceDraft.data.shift.version, 1);

      const patchA = await call(`/api/shifts/${raceDraft.data.shift.id}`, cookieDispA, "PATCH", {
        version: 1,
        orderIds: [ord1.id],
      });
      assert.equal(patchA.status, 200);
      assert.equal(patchA.data.shift.version, 2);

      const patchB = await call(`/api/shifts/${raceDraft.data.shift.id}`, cookieDispA, "PATCH", {
        version: 2,
        orderIds: [ord4.id],
      });
      assert.equal(patchB.status, 200);
      assert.equal(patchB.data.shift.version, 3);

      // Publishing with Dispatcher A's observed v2 must fail with 409 rather than publishing Dispatcher B's v3
      const stalePublishA = await call(`/api/shifts/${raceDraft.data.shift.id}/publish`, cookieDispA, "POST", {
        version: patchA.data.shift.version,
      });
      assert.equal(stalePublishA.status, 409);
      assert.equal(stalePublishA.data.code, "SHIFT_CONFLICT");

      const stillDraft = await call(`/api/shifts/${raceDraft.data.shift.id}`, cookieDispA);
      assert.equal(stillDraft.data.shift.state, "DRAFT");
    });

    await t.test("BOOYAH-45 Q08 & Q09: real concurrent Rider Start vs removeShiftStop without deadlocks", async () => {
      async function runOverlappingPair(orderId, runFirst, runSecond) {
        const [{ deadlocks: deadlocksBefore }] = await prisma.$queryRaw`
          SELECT deadlocks::int AS deadlocks FROM pg_stat_database WHERE datname = current_database()
        `;
        let resolveGateReady;
        let rejectGateReady;
        const gateReady = new Promise((resolve, reject) => {
          resolveGateReady = resolve;
          rejectGateReady = reject;
        });
        let releaseGate;
        const gateHold = new Promise((resolve) => {
          releaseGate = resolve;
        });

        const gateTx = prisma.$transaction(async (tx) => {
          try {
            const [{ pid }] = await tx.$queryRaw`SELECT pg_backend_pid()::int AS pid`;
            await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
            resolveGateReady(pid);
            await gateHold;
          } catch (err) {
            rejectGateReady(err);
            throw err;
          }
        }, { timeout: 15000 });

        let firstPromise;
        let secondPromise;
        try {
          const gatePid = await gateReady;
          const waitForBlocked = async (expectedCount) => {
            const deadline = Date.now() + 4000;
            while (Date.now() < deadline) {
              const [{ count }] = await prisma.$queryRaw`
                SELECT COUNT(*)::int AS count
                FROM pg_stat_activity
                WHERE datname = current_database()
                  AND pid <> ${gatePid}
                  AND wait_event_type = 'Lock'
                  AND cardinality(pg_blocking_pids(pid)) > 0
              `;
              if (count >= expectedCount) return;
              await new Promise((resolve) => setTimeout(resolve, 25));
            }
            throw new Error(`Timed out waiting for ${expectedCount} blocked lock waiter(s)`);
          };

          firstPromise = runFirst();
          await waitForBlocked(1);
          secondPromise = runSecond();
          await waitForBlocked(2);
          releaseGate();
          const [firstResult, secondResult] = await Promise.all([firstPromise, secondPromise]);
          await gateTx;
          const [{ deadlocks: deadlocksAfter }] = await prisma.$queryRaw`
            SELECT deadlocks::int AS deadlocks FROM pg_stat_database WHERE datname = current_database()
          `;
          assert.equal(deadlocksAfter, deadlocksBefore, "Concurrent Start and removal must not deadlock");
          return [firstResult, secondResult];
        } finally {
          releaseGate();
          await Promise.allSettled([gateTx, firstPromise, secondPromise].filter(Boolean));
        }
      }

      await resetPa4Tables();
      // Publish two clean single-stop shifts for riderA using ord1 and ord4
      const q08ShiftRes = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-07 07:00",
        endsAt: "2026-12-07 09:00",
        riderId: riderAUser.id,
        orderIds: [ord1.id],
        publish: true,
      });
      assert.equal(q08ShiftRes.status, 201);
      const q08Shift = q08ShiftRes.data.shift;
      const q08Stop = q08ShiftRes.data.stops[0];

      // Q08: overlapping Start arrives first, removeShiftStop arrives second -> Start 201, remove 409 ACTIVE_ATTEMPT_LOCK
      const [q08Start, q08Remove] = await runOverlappingPair(
        ord1.id,
        () => call(`/api/rider/shifts/${q08Shift.id}/stops/${q08Stop.id}/start`, cookieRiderA, "POST", {
          expectedShiftVersion: q08Shift.version,
          expectedStopVersion: q08Stop.version,
          clientRequestId: "q08-overlap-start-01",
        }),
        () => call(`/api/shifts/${q08Shift.id}/stops/${q08Stop.id}/remove`, cookieDispA, "POST", {
          version: q08Shift.version,
        }),
      );
      assert.equal(q08Start.status, 201);
      assert.equal(q08Remove.status, 409);
      assert.equal(q08Remove.data.code, "ACTIVE_ATTEMPT_LOCK");
      assert.equal(await prisma.deliveryAttempt.count({ where: { orderId: ord1.id, state: "STARTED" } }), 1);
      assert.equal((await prisma.shiftStop.findUniqueOrThrow({ where: { id: q08Stop.id } })).releasedAt, null);

      const q09ShiftRes = await call("/api/shifts", cookieDispA, "POST", {
        startsAt: "2026-12-07 09:00",
        endsAt: "2026-12-07 11:00",
        riderId: riderAUser.id,
        orderIds: [ord4.id],
        publish: true,
      });
      assert.equal(q09ShiftRes.status, 201);
      const q09Shift = q09ShiftRes.data.shift;
      const q09Stop = q09ShiftRes.data.stops[0];

      // Q09: overlapping removeShiftStop arrives first, Rider Start arrives second -> remove 200, Start 403 FORBIDDEN (no 500/deadlock)
      const [q09Remove, q09Start] = await runOverlappingPair(
        ord4.id,
        () => call(`/api/shifts/${q09Shift.id}/stops/${q09Stop.id}/remove`, cookieDispA, "POST", {
          version: q09Shift.version,
        }),
        () => call(`/api/rider/shifts/${q09Shift.id}/stops/${q09Stop.id}/start`, cookieRiderA, "POST", {
          expectedShiftVersion: q09Shift.version,
          expectedStopVersion: q09Stop.version,
          clientRequestId: "q09-overlap-start-01",
        }),
      );
      assert.equal(q09Remove.status, 200);
      assert.equal(q09Start.status, 403);
      assert.equal(q09Start.data.code, "FORBIDDEN");
      assert.equal(await prisma.deliveryAttempt.count({ where: { orderId: ord4.id } }), 0);
      assert.notEqual((await prisma.shiftStop.findUniqueOrThrow({ where: { id: q09Stop.id } })).releasedAt, null);

      // Already-released stop must reject 403 immediately without waiting on Order/User/Shift locks
      let resolveStaleGateReady;
      let rejectStaleGateReady;
      const staleGateReady = new Promise((resolve, reject) => {
        resolveStaleGateReady = resolve;
        rejectStaleGateReady = reject;
      });
      let releaseStaleGate;
      const staleGateHold = new Promise((resolve) => {
        releaseStaleGate = resolve;
      });
      const staleGateTx = prisma.$transaction(async (tx) => {
        try {
          await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${ord4.id} FOR UPDATE`;
          resolveStaleGateReady();
          await staleGateHold;
        } catch (err) {
          rejectStaleGateReady(err);
          throw err;
        }
      }, { timeout: 15000 });
      try {
        await staleGateReady;
        const staleStart = await call(`/api/rider/shifts/${q09Shift.id}/stops/${q09Stop.id}/start`, cookieRiderA, "POST", {
          expectedShiftVersion: q09Shift.version,
          expectedStopVersion: q09Stop.version,
          clientRequestId: "q09-already-released-01",
        });
        assert.equal(staleStart.status, 403);
        assert.equal(staleStart.data.code, "FORBIDDEN");
      } finally {
        releaseStaleGate();
        await Promise.allSettled([staleGateTx]);
      }
    });
  } finally {
    await prisma.$disconnect();
  }
});

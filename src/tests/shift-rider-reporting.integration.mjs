import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { signInAt } from "./helpers/sign-in.mjs";

const route = "/dispatch/reports";
const demoPassword = "Veylo-PA3-demo-only!";
const nullRate = "—";
const date = (iso) => new Date(iso);

function metric(html, label) {
  const value = html.match(new RegExp("<dt>" + label + "</dt><dd>([^<]+)</dd>"))?.[1];
  assert.notEqual(value, undefined, "Missing displayed metric " + label);
  return value;
}

test("UC19 on a seeded app and real PostgreSQL", async (t) => {
  const connectionString = process.env.DATABASE_URL;
  assertDemoDatabaseUrl(connectionString);
  const origin = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3151";
  assert.ok(["127.0.0.1", "localhost"].includes(new URL(origin).hostname));
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  const [system] = await db.$queryRaw`SELECT current_database() AS db, current_setting('TimeZone') AS zone`;
  assert.deepEqual(system, { db: "veylo_demo", zone: "UTC" });
  const dispatcher = await db.user.findUniqueOrThrow({ where: { email: "dispatcher-a@example.test" } });
  const outside = await db.user.findUniqueOrThrow({ where: { email: "dispatcher-b@example.test" } });
  const key = "f08-" + randomUUID().slice(0, 12);
  const ride = (tag, hubId, name) => ({
    id: key + "-" + tag, email: key + "-" + tag + "@example.test", hubId, name, role: "RIDER",
  });
  const firstRider = ride("r1", dispatcher.hubId, "Fixture Rider One");
  const retryRider = ride("r2", dispatcher.hubId, "Fixture Rider Two");
  const outsideRider = ride("r3", outside.hubId, "Other Hub Fixture Rider");
  const users = [firstRider, retryRider, outsideRider];
  const shift = (tag, rider, day) => ({
    id: key + "-" + tag, hubId: rider.hubId, riderId: rider.id, state: "PUBLISHED",
    startsAt: date(day + "T00:00:00Z"), endsAt: date(day + "T11:00:00Z"),
    publishedAt: date(day + "T00:00:00Z"), capacityKg: 1500,
  });
  const first = shift("first", firstRider, "2026-11-12");
  const retry = shift("retry", retryRider, "2026-11-13");
  const foreign = shift("foreign", outsideRider, "2026-11-12");
  const bulkFirst = shift("bulk-first", firstRider, "2026-11-14");
  const bulkRetry = shift("bulk-retry", retryRider, "2026-11-15");
  const shifts = [first, retry, foreign, bulkFirst, bulkRetry];
  const order = (tag, hubId, status) => {
    const id = key + "-" + tag;
    return {
      id, hubId, order_code: id, normalized_code: id,
      recipient_name: "Synthetic recipient", recipient_phone: "0900000000", delivery_address: "Synthetic address",
      createdAt: first.startsAt, window_start: first.startsAt, window_end: retry.endsAt, weight_kg: 1, status,
    };
  };
  const retryOrder = order("retry-order", dispatcher.hubId, "DELIVERED");
  const otherOrder = order("foreign-order", outside.hubId, "DELIVERED");
  const unknownStopOrder = order("unknown", dispatcher.hubId, "NEW");
  const malformedOrder = order("no-finish", dispatcher.hubId, "NEW");
  const stop = (order, shift, sequence, releasedAt = null) => ({
    id: order.id + "-" + shift.id, orderId: order.id, shiftId: shift.id, sequence, releasedAt,
  });
  const failureStop = stop(retryOrder, first, 1, date("2026-11-12T03:00:00Z"));
  const retryStop = stop(retryOrder, retry, 1);
  const foreignStop = stop(otherOrder, foreign, 1);
  const unknownStop = stop(unknownStopOrder, first, 2);
  const malformedStop = stop(malformedOrder, first, 3);
  const attempt = (stop, shift, state, startedAt, finishedAt) => ({
    id: stop.id + "-event", hubId: shift.hubId, orderId: stop.orderId,
    stopId: stop.id, shiftId: shift.id, riderId: shift.riderId, state, startedAt, finishedAt,
    failureReason: state === "FAILED" ? "UNREACHABLE" : null,
  });
  const failure = attempt(failureStop, first, "FAILED", date("2026-11-12T02:00:00Z"), date("2026-11-12T02:20:00Z"));
  const delivery = attempt(retryStop, retry, "SUCCESSFUL", date("2026-11-13T07:00:00Z"), date("2026-11-13T07:10:00Z"));
  const outsideDelivery = attempt(foreignStop, foreign, "SUCCESSFUL", date("2026-11-12T02:00:00Z"), date("2026-11-12T02:10:00Z"));
  // The outcome has a valid finish and a reversed duration.
  const invalidDuration = attempt(malformedStop, first, "FAILED", date("2026-11-13T01:05:00Z"), date("2026-11-12T17:05:00Z"));

  // Keep only temporary IDs in this test and delete just these rows on completion.
  t.after(async () => {
    const scoped = { startsWith: key + "-" };
    try {
      await db.$transaction([
        db.failureResolution.deleteMany({ where: { attemptId: scoped } }),
        db.deliveryAttempt.deleteMany({ where: { id: scoped } }),
        db.shiftStop.deleteMany({ where: { id: scoped } }),
        db.order.deleteMany({ where: { id: scoped } }),
        db.shift.deleteMany({ where: { id: scoped } }),
        db.user.deleteMany({ where: { id: scoped } }),
      ]);
    } finally {
      await db.$disconnect();
    }
  });
  await db.$transaction([
    db.user.createMany({ data: users }),
    db.shift.createMany({ data: shifts }),
    db.order.createMany({ data: [retryOrder, otherOrder, unknownStopOrder, malformedOrder] }),
    db.shiftStop.createMany({ data: [failureStop, retryStop, foreignStop, unknownStop, malformedStop] }),
    db.deliveryAttempt.createMany({ data: [failure, delivery, outsideDelivery, invalidDuration] }),
    db.failureResolution.create({
      data: {
        attemptId: failure.id, decision: "REDISPATCH", dispatcherId: dispatcher.id,
        destinationStopId: retryStop.id, decidedAt: failureStop.releasedAt,
      },
    }),
  ]);

  const params = { from: "2026-11-12", to: "2026-11-13" };
  const path = (overrides = {}) => route + "?" + new URLSearchParams({ ...params, ...overrides });
  const login = user => signInAt(origin, user, demoPassword);
  const cookie = await login(dispatcher.email);
  const request = (location, token = cookie) => fetch(origin + location, {
    redirect: "manual",
    headers: token ? { cookie: token } : {},
  });
  const html = async (location, token = cookie) => {
    const response = await request(location, token);
    assert.equal(response.status, 200);
    return response.text();
  };

  await t.test("anonymous requests redirect, Rider and Administrator receive 403", async subtest => {
    const anonymous = await request(path(), "");
    assert.equal(anonymous.status, 307);
    assert.match(anonymous.headers.get("location"), /^\/sign-in\?next=/);
    // The legacy Rider needs a hub to sign in before report authorization is tested.
    const where = { email: "rider@example.test" };
    const { hubId } = await db.user.findUniqueOrThrow({ where });
    if (!hubId) {
      await db.user.update({ where, data: { hubId: dispatcher.hubId } });
      subtest.after(async () => { await db.user.update({ where, data: { hubId } }); });
    }
    for (const unauthorized of [where.email, "admin@example.test"]) {
      const denied = await request(path(), await login(unauthorized));
      assert.equal(denied.status, 403);
      assert.doesNotMatch(await denied.text(), /Fixture Rider One/);
    }
  });

  await t.test("same-hub retry, midnight cutoff and attempt attribution", async () => {
    const both = await html(path());
    assert.deepEqual(["Orders started", "Delivered", "Successful", "Failed", "Average duration"].map(label => metric(both, label)),
      ["1", "1", "1", "2", "15 min"]);
    assert.ok(both.replaceAll("<!-- -->", "").includes("2 included, 1 invalid."), "Expected two valid and one invalid duration samples");
    const before = await html(path({ to: params.from }));
    assert.equal(metric(before, "Delivered"), "0");
    assert.equal(metric(before, "Open"), "1");
    assert.equal(metric(before, "Failed"), "1");
    const firstOnly = await html(path({ shift: first.id, rider: firstRider.id }));
    assert.equal(metric(firstOnly, "Delivered"), "1");
    assert.equal(metric(firstOnly, "Successful"), "0");
    const retryOnly = await html(path({ shift: retry.id, rider: retryRider.id }));
    assert.equal(metric(retryOnly, "Orders started"), "0");
    assert.equal(metric(retryOnly, "Successful"), "1");
    assert.equal(metric(retryOnly, "Average duration"), "10 min");
    assert.match(firstOnly, /Historical progress is unavailable/);
    assert.doesNotMatch(both, /Other Hub Fixture Rider/);
  });

  await t.test("a known outcome remains visible when its unreliable Start is after cutoff", async () => {
    const earlier = shift("legacy-first", firstRider, "2026-11-16");
    const later = shift("legacy-retry", retryRider, "2026-11-16");
    const row = order("legacy-delivered", dispatcher.hubId, "DELIVERED");
    const initial = stop(row, earlier, 1, date("2026-11-16T02:30:00Z"));
    const final = stop(row, later, 1);
    await db.$transaction([
      db.shift.createMany({ data: [earlier, later] }),
      db.order.create({ data: row }),
      db.shiftStop.createMany({ data: [initial, final] }),
      db.deliveryAttempt.createMany({
        data: [
          attempt(initial, earlier, "FAILED", date("2026-11-16T02:00:00Z"), date("2026-11-16T02:20:00Z")),
          attempt(final, later, "SUCCESSFUL", date("2026-11-17T02:00:00Z"), date("2026-11-16T03:00:00Z")),
        ],
      }),
    ]);
    const body = await html(path({ from: "2026-11-16", to: "2026-11-16" }));
    assert.equal(metric(body, "Successful"), "1");
    assert.equal(metric(body, "Delivered"), "1");
    assert.ok(body.replaceAll("<!-- -->", "").includes("1 included, 1 invalid."));
  });

  await t.test("historical workload uses the redispatch timestamp and excludes an Order created at cutoff", async () => {
    const source = shift("qa-source", firstRider, "2026-11-17");
    const target = shift("qa-target", retryRider, "2026-11-17");
    const row = order("qa-redispatched", dispatcher.hubId, "NEW");
    const late = {
      ...order("qa-cutoff-order", dispatcher.hubId, "NEW"),
      createdAt: date("2026-11-17T17:00:00Z"),
    };
    const initial = stop(row, source, 1, date("2026-11-17T03:00:00Z"));
    const destination = stop(row, target, 1);
    const event = attempt(initial, source, "FAILED", date("2026-11-17T02:00:00Z"), date("2026-11-17T02:20:00Z"));
    await db.$transaction([
      db.shift.createMany({ data: [source, target] }),
      db.order.createMany({ data: [row, late] }),
      db.shiftStop.createMany({ data: [initial, destination, stop(late, target, 2)] }),
      db.deliveryAttempt.create({ data: event }),
      db.failureResolution.create({
        data: { attemptId: event.id, dispatcherId: dispatcher.id, decision: "REDISPATCH",
          decidedAt: initial.releasedAt, destinationStopId: destination.id },
      }),
    ]);
    const body = await html(path({ from: "2026-11-17", to: "2026-11-17", shift: target.id }));
    const tableRow = body.match(/<tr>[\s\S]*?<\/tr>/g)?.find(row => row.includes("<small>" + target.id + "</small>"));
    assert.ok(tableRow, "Expected the synthetic destination shift");
    assert.ok(tableRow.includes("<td>0</td><td>1</td><td>0%</td>"), "Zero worked stops out of one recorded assignment");
  });

  await t.test("known terminal closure contributes to Order totals separately from the missing attempt outcome", async () => {
    const historical = shift("qa-close-shift", firstRider, "2026-11-19");
    const row = order("qa-close-order", dispatcher.hubId, "CLOSED");
    const original = stop(row, historical, 1, date("2026-11-19T04:00:00Z"));
    const event = attempt(original, historical, "FAILED", date("2026-11-19T02:00:00Z"), null);
    await db.$transaction([
      db.shift.create({ data: historical }),
      db.order.create({ data: row }),
      db.shiftStop.create({ data: original }),
      db.deliveryAttempt.create({ data: event }),
      db.failureResolution.create({
        data: { attemptId: event.id, dispatcherId: dispatcher.id, decision: "TERMINAL_CLOSE",
          decidedAt: original.releasedAt, reason: "Synthetic terminal decision" },
      }),
    ]);
    const body = await html(path({ from: "2026-11-19", to: "2026-11-19" }));
    assert.equal(metric(body, "Terminal failure"), "1");
    assert.equal(metric(body, "Failed"), "0");
    assert.equal(metric(body, "Attempt success"), nullRate);
    assert.ok(body.replaceAll("<!-- -->", "").includes("1 recorded outcomes have no usable finish time."));
    assert.ok(body.includes("<th scope=\"col\">Missing finish</th>"));
    assert.match(body, /Fixture Rider One<\/th><td>0<\/td><td>0<\/td><td>0<\/td><td>0<\/td><td>1<\/td>/);
  });

  await t.test("invalid and empty filters have different states", async () => {
    const invalid = await html(path({ from: "2026-11-31" }));
    assert.match(invalid, /Choose a valid start and end date/);
    assert.doesNotMatch(invalid, /<dt>Orders started<\/dt>/);
    const empty = await html(path({ from: "2026-11-18", to: "2026-11-18" }));
    assert.match(empty, /No matching activity or published shifts/);
    assert.equal(metric(empty, "Orders started"), "0");
    assert.equal(metric(empty, "Order success"), nullRate);
    assert.equal(metric(empty, "Average duration"), nullRate);
  });

  await t.test("foreign shift and rider filters and inactive Dispatcher are denied", async () => {
    for (const filter of [{ shift: foreign.id }, { rider: outsideRider.id }]) {
      const denied = await request(path(filter));
      assert.equal(denied.status, 403);
      assert.doesNotMatch(await denied.text(), /Other Hub Fixture Rider/);
    }
    const foreignReport = await html(path(), await login(outside.email));
    assert.equal(metric(foreignReport, "Delivered"), "1");
    assert.doesNotMatch(foreignReport, /Fixture Rider One/);
    await db.user.update({ where: { id: dispatcher.id }, data: { isActive: false } });
    try {
      assert.equal((await request(path())).status, 403);
    } finally {
      await db.user.update({ where: { id: dispatcher.id }, data: { isActive: dispatcher.isActive } });
    }
  });

  async function browserPage(browser) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await context.addCookies(cookie.split("; ").map(item => ({
      name: item.slice(0, item.indexOf("=")), value: item.slice(item.indexOf("=") + 1), url: origin,
    })));
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    return page;
  }

  await t.test("a real browser reaches the report from monitoring and applies the date filter", async () => {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, headless: true });
    try {
      const page = await browserPage(browser);
      await page.goto(origin + "/dispatch");
      await page.getByRole("link", { name: "Shift and rider reports" }).click();
      await page.getByRole("heading", { name: "Shift and rider reports" }).waitFor();
      await page.getByLabel("From").fill(params.from);
      await page.getByLabel("Through").fill(params.to);
      await page.getByRole("button", { name: "Apply filters" }).click();
      await page.waitForURL(origin + route + "?*");
      await page.getByRole("heading", { name: "Rider performance" }).waitFor();
      assert.match(await page.getByRole("region", { name: "Delivery attempts" }).innerText(), /15 min/);
      assert.equal(await page.getByLabel("From").inputValue(), params.from);
      const screenshotDir = process.env.VEYLO_F08_SCREENSHOTS;
      if (screenshotDir) {
        await mkdir(screenshotDir, { recursive: true });
        await page.screenshot({ path: resolve(screenshotDir, "uc19-report-desktop.png"), fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
        await page.screenshot({ path: resolve(screenshotDir, "uc19-report-mobile.png"), fullPage: true });
      }
    } finally {
      await browser.close();
    }
  });

  await t.test("a stalled report preserves the form and both browser actions reload the same scope", async () => {
    const { chromium } = await import("playwright-core");
    const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, headless: true });
    const query = path({ shift: first.id, rider: firstRider.id });
    try {
      const page = await browserPage(browser);
      for (const action of ["Retry using the same filters", "Apply filters"]) {
        let release;
        let acquired;
        const gate = new Promise(resolve => { release = resolve; });
        const locked = new Promise(resolve => { acquired = resolve; });
        const transaction = db.$transaction(async tx => {
          await tx.$executeRaw`LOCK TABLE "DeliveryAttempt" IN ACCESS EXCLUSIVE MODE`;
          acquired();
          await gate;
        }, { timeout: 15000 });
        await Promise.race([locked, transaction]);
        const timer = setTimeout(release, 6500);
        try {
          await page.goto(origin + query);
          await page.getByRole("alert").filter({ hasText: "The report could not load." }).waitFor();
          assert.equal(await page.getByLabel("From").inputValue(), params.from);
          assert.equal(await page.getByLabel("Through").inputValue(), params.to);
          assert.equal(await page.locator('select[name=shift]').inputValue(), first.id, "Preserved visible shift");
          assert.equal(await page.locator('select[name=rider]').inputValue(), firstRider.id, "Preserved visible Rider");
        } finally {
          clearTimeout(timer);
          release();
          await transaction;
        }
        const control = page.getByRole(action === "Apply filters" ? "button" : "link", { name: action });
        const [response] = await Promise.all([
          page.waitForResponse(r => r.request().isNavigationRequest() && new URL(r.url()).pathname === route),
          control.click(),
        ]);
        assert.equal(response.status(), 200);
        assert.equal(new URL(response.url()).searchParams.get("shift"), first.id);
        assert.equal(new URL(response.url()).searchParams.get("rider"), firstRider.id);
        const orders = page.getByRole("region", { name: "Order outcomes" });
        await orders.waitFor();
        assert.match(await orders.innerText(), /Delivered\s+1/);
        assert.ok((await page.locator("p").filter({ hasText: /^Scope:/ }).textContent()).includes(first.id));
      }
    } finally {
      await browser.close();
    }
  });

  await t.test("1,000 orders, 100 retries and independent counts across 30 warm HTTP samples", async () => {
    const orders = [];
    const stops = [];
    const attempts = [];
    for (let i = 0; i < 1000; i++) {
      const retries = i % 10 === 1;
      const succeeds = i % 2 === 0;
      const row = order("bulk-" + i, dispatcher.hubId, succeeds || retries ? "DELIVERED" : "NEW");
      const initial = stop(row, bulkFirst, i + 1, retries ? date("2026-11-14T03:00:00Z") : null);
      orders.push(row);
      stops.push(initial);
      attempts.push(attempt(initial, bulkFirst, succeeds ? "SUCCESSFUL" : "FAILED", date("2026-11-14T02:00:00Z"), date("2026-11-14T02:10:00Z")));
      if (retries) {
        const next = stop(row, bulkRetry, i + 1);
        stops.push(next);
        attempts.push(attempt(next, bulkRetry, "SUCCESSFUL", date("2026-11-15T02:00:00Z"), date("2026-11-15T02:05:00Z")));
      }
    }
    await db.$transaction([
      db.order.createMany({ data: orders }),
      db.shiftStop.createMany({ data: stops }),
      db.deliveryAttempt.createMany({ data: attempts }),
    ]);
    const benchmark = path({ from: "2026-11-14", to: "2026-11-15" });
    const snapshot = await db.deliveryAttempt.findMany({
      where: { id: { startsWith: key + "-" } }, orderBy: { id: "asc" },
      select: { id: true, state: true, orderId: true, shiftId: true, startedAt: true, finishedAt: true },
    });
    await html(benchmark);
    const samples = [];
    for (let i = 0; i < 30; i++) {
      const start = performance.now();
      const body = await html(benchmark);
      samples.push(performance.now() - start);
      assert.deepEqual(["Orders started", "Delivered", "Open", "Successful", "Failed", "Attempt success"].map(label => metric(body, label)),
        ["1000", "600", "400", "600", "500", "54.5%"]);
    }
    const p95 = samples.toSorted((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1];
    t.diagnostic(JSON.stringify({ requests: samples.length, orderCount: 1000, attemptCount: 1100, p95Ms: Math.round(p95), maxMs: Math.round(Math.max(...samples)) }));
    assert.ok(p95 < 2000, "N03 p95 exceeds two seconds on the local HTTP boundary");
    assert.deepEqual(await db.deliveryAttempt.findMany({
      where: { id: { startsWith: key + "-" } }, orderBy: { id: "asc" },
      select: { id: true, state: true, orderId: true, shiftId: true, startedAt: true, finishedAt: true },
    }), snapshot, "Reporting leaves operational attempts unchanged");
  });
});

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { rankNextStops } from "../lib/rider/recommendation.ts";
import * as format from "../app/rider/format.ts";

const require = createRequire(import.meta.url);
const serviceSource = await readFile(new URL("../lib/rider/service.ts", import.meta.url), "utf8");
const pageSource = await readFile(new URL("../app/rider/shifts/[shiftId]/page.tsx", import.meta.url), "utf8");

// Exercise the real service/page with boundary doubles, without a production fault-injection switch.
function load(source, dependencies, console = globalThis.console) {
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } }).outputText;
  const compiledModule = { exports: {} };
  vm.runInNewContext(compiled, { exports: compiledModule.exports, console, require: name => {
    if (Object.hasOwn(dependencies, name)) return dependencies[name];
    if (name === "react/jsx-runtime") return require(name);
    throw new Error(`Unexpected runtime import: ${name}`);
  } });
  return compiledModule.exports;
}

const rider = { userId: "rider-test", hubId: "hub-test" };
function shiftRecord() {
  return {
    id: "shift-test", hub: { name: "Synthetic hub" }, capacityKg: "10", version: 1,
    startsAt: new Date("2026-12-01T07:00:00Z"), endsAt: new Date("2026-12-01T10:00:00Z"),
    stops: [1, 2].map(sequence => ({
      id: `stop-${sequence}`, shiftId: "shift-test", orderId: `order-${sequence}`, sequence, version: 1, attempts: [],
      order: { id: `order-${sequence}`, order_code: `TEST-${sequence}`, recipient_name: "Synthetic",
        recipient_phone: "0900000000", delivery_address: `Synthetic address ${sequence}`,
        window_start: null, window_end: null, weight_kg: "1", priority: "NORMAL", status: "NEW",
        version: 1, latitude: null, longitude: null, note: null },
    })),
  };
}

function serviceFor(record, { readError, queryError, query = async () => [], engine = rankNextStops } = {}) {
  const controls = [], errors = [];
  let aborted = false, outstanding = 0, queryCount = 0;
  const tx = {
    shift: { findFirst: async () => { if (readError) throw readError; return record; } },
    deliveryAttempt: { findMany: async args => {
      queryCount++;
      outstanding++;
      try {
        await new Promise(resolve => setTimeout(resolve, 5));
        if (queryError) { aborted = true; throw queryError; }
        return await query(args);
      } finally { outstanding--; }
    } },
    $executeRawUnsafe: async sql => {
      controls.push(sql);
      if (sql.startsWith("ROLLBACK TO")) {
        assert.equal(outstanding, 0, "rollback must not race outstanding recommendation queries");
        aborted = false;
      }
      else assert.equal(aborted, false, "aborted transaction must be rolled back before release");
    },
  };
  const db = { $transaction: async (callback, options) => {
    assert.equal(options.isolationLevel, "RepeatableRead");
    const result = await callback(tx);
    assert.equal(aborted, false, "assignment read must remain committable");
    return result;
  } };
  const service = load(serviceSource, {
    "server-only": {}, "@/lib/db": { getPrisma: () => db },
    "@/lib/audit/record": { recordAudit: async () => assert.fail("reading assignments must not write audit events") },
    "@/lib/delivery/error": { DeliveryError: class extends Error {
      constructor(status, code) { super(code); this.status = status; }
    } }, "./recommendation": { rankNextStops: engine },
  }, { error: message => errors.push(message) });
  return { ...service, controls, errors, queryCount: () => queryCount };
}

async function render(result) {
  const { default: Page } = load(pageSource, {
    "next/link": ({ children, ...props }) => React.createElement("a", props, children),
    "../../data": { shiftForPage: async () => result }, "../../format": format,
    "@/app/delivery.module.css": {},
  });
  return renderToStaticMarkup(await Page({ params: Promise.resolve({ shiftId: "shift-test" }) }));
}

test("recommendation query and engine failures preserve authorized assignments and navigation", async t => {
  for (const failure of ["query", "engine"]) await t.test(failure, async () => {
    const record = shiftRecord(), before = structuredClone(record);
    const error = new Error("private failure details must not reach UI or logs");
    const service = serviceFor(record, failure === "query" ? { queryError: error } : { engine: () => { throw error; } });
    const result = await service.readShift(rider, record.id);
    assert.equal(result.recommendation, null);
    assert.deepEqual(result.stops.map(stop => stop.id), ["stop-1", "stop-2"]);
    assert.deepEqual(record, before);
    assert.deepEqual(service.controls, ["SAVEPOINT rider_recommendation", "ROLLBACK TO SAVEPOINT rider_recommendation", "RELEASE SAVEPOINT rider_recommendation"]);
    assert.deepEqual(service.errors, ["Rider next-stop recommendation unavailable"]);
    const html = await render(result);
    assert.match(html, /Next-stop recommendation is unavailable/);
    assert.match(html, failure === "query" ? /Unavailable/ : /Open stop/);
    if (failure === "query") {
      assert.equal(service.queryCount(), 1);
      assert.ok(result.stops.every(stop => stop.order.eligible === false));
    }
    for (const id of ["stop-1", "stop-2"]) assert.ok(html.includes(`/rider/shifts/shift-test/stops/${id}`));
    assert.doesNotMatch(html, /Suggested|View reason|No eligible stops|private failure details/);
  });
});

test("missing windows flow through real adapter and engine into an honest reason disclosure", async () => {
  // Persisted windows are required: only the boundary double supplies missing windows.
  const record = shiftRecord(), before = structuredClone(record);
  const service = serviceFor(record);
  const result = await service.readShift(rider, record.id);
  assert.deepEqual(Array.from(result.recommendation.ranked, stop => stop.stopId), ["stop-1", "stop-2"]);
  assert.equal(result.recommendation.reason.code, "SEQUENCE");
  assert.deepEqual(Array.from(result.recommendation.reason.missing), ["WINDOW", "DISTANCE"]);
  assert.deepEqual(record, before);
  const html = await render(result);
  assert.match(html, /Suggested/);
  assert.match(html, /View reason/);
  assert.match(html, /Earlier published sequence/);
  assert.match(html, /Delivery window unavailable/);
  assert.match(html, /Distance unavailable/);
  assert.doesNotMatch(html, /Closes |Closest|Invalid Date|NaN/);
});

test("assignment read failures and denied shifts are not swallowed as optional recommendation failures", async () => {
  const error = new Error("assignment read failed");
  const failed = serviceFor(null, { readError: error });
  await assert.rejects(failed.readShift(rider, "shift-test"), candidate => candidate === error);
  assert.deepEqual(failed.controls, []);
  const denied = serviceFor(null);
  await assert.rejects(denied.readShift(rider, "shift-test"), candidate => candidate.status === 403);
  assert.deepEqual(denied.controls, []);
});


test("empty shift skips all recommendation query and savepoint work", async () => {
  const record = shiftRecord();
  record.stops = [];
  const service = serviceFor(record, { queryError: new Error("must not query") });
  const result = await service.readShift(rider, record.id);
  assert.equal(service.queryCount(), 0);
  assert.deepEqual(service.controls, []);
  assert.equal(result.recommendation.ranked.length, 0);
  assert.equal(result.recommendation.suggestedStopId, null);
  assert.equal(result.recommendation.reason, null);
  assert.equal(result.recommendation.referenceSource, "UNAVAILABLE");
});

test("engine fallback preserves mixed eligibility and active resume labels", async () => {
  const record = shiftRecord();
  const template = record.stops[0];
  const states = ["plain", "cancelled", "failed", "successful", "failed-aborted", "active", "active-other-stop"];
  record.stops = states.map((state, sequence) => ({
    ...structuredClone(template), id: state, orderId: `order-${state}`, sequence,
    order: { ...template.order, id: `order-${state}`, order_code: state, status: state === "cancelled" ? "CANCELLED" : "NEW" },
    attempts: ["failed", "successful", "failed-aborted", "active"].includes(state) ? [{
      state: state === "active" ? "STARTED" : state === "failed-aborted" ? "ABORTED" : state.toUpperCase(),
      riderId: rider.userId, hubId: rider.hubId,
    }] : [],
  }));
  const service = serviceFor(record, {
    query: async ({ where }) => where.stopId ? ["failed", "successful", "failed-aborted"].map(stopId => ({ stopId }))
      : where.orderId ? [{ orderId: "order-active" }, { orderId: "order-active-other-stop" }] : [],
    engine: () => { throw new Error("engine unavailable"); },
  });
  const result = await service.readShift(rider, record.id);
  assert.equal(result.recommendation, null);
  for (const stop of result.stops) assert.equal(stop.order.eligible, stop.id === "plain");
  const html = await render(result);
  for (const state of states) {
    const label = state === "plain" ? "Open stop" : state === "active" ? "In progress" : "Unavailable";
    assert.ok(html.includes(`${state} · ${label}`), `${state}: ${label}`);
    assert.ok(html.includes(`/stops/${state}`));
  }
  assert.doesNotMatch(html, /Suggested|Ready to start|View reason/);
});

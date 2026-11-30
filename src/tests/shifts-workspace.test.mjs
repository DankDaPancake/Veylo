import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const workspacePath = fileURLToPath(new URL("../app/shifts/workspace.tsx", import.meta.url));
const riderViewPath = fileURLToPath(new URL("../app/rider/shift/rider-shift-view.tsx", import.meta.url));
const ordersValPath = fileURLToPath(new URL("../lib/orders/validation.ts", import.meta.url));
const shiftsValPath = fileURLToPath(new URL("../lib/shifts/validation.ts", import.meta.url));
const localRequire = createRequire(workspacePath);
const jsxRuntime = localRequire("react/jsx-runtime");
const transpileCjs = (src) =>
  ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

const compiledOrdersVal = transpileCjs(await readFile(ordersValPath, "utf8"));
const compiledShiftsVal = transpileCjs(await readFile(shiftsValPath, "utf8"));
const source = await readFile(workspacePath, "utf8");
const compiled = transpileCjs(source);
const compiledRiderView = transpileCjs(await readFile(riderViewPath, "utf8"));

function loadValidationModules() {
  const ordersMod = { exports: {} };
  vm.runInNewContext(compiledOrdersVal, { exports: ordersMod.exports, require: localRequire });
  const shiftsMod = { exports: {} };
  vm.runInNewContext(compiledShiftsVal, {
    exports: shiftsMod.exports,
    require: (id) => (id.endsWith("orders/validation.ts") || id.endsWith("orders/validation") ? ordersMod.exports : localRequire(id)),
  });
  return { ordersVal: ordersMod.exports, shiftsVal: shiftsMod.exports };
}
const { ordersVal, shiftsVal } = loadValidationModules();

const riderA = {
  id: "rider-a",
  name: "Rider A",
  email: "rider-a@example.test",
  isActive: true,
  capacityKg: "5.00",
  serviceArea: "D1",
  hasOverlap: false,
  eligibleForWindow: true,
};
const riderB = {
  id: "rider-b",
  name: "Rider B",
  email: "rider-b@example.test",
  isActive: true,
  capacityKg: "15.00",
  serviceArea: "D3",
  hasOverlap: false,
  fitsCurrentLoad: true,
  eligible: true,
};
const order1 = {
  id: "ord-1",
  orderCode: "PA4-ORD-01",
  recipientName: "R1",
  deliveryAddress: "101 Le Loi",
  deliveryWindowStartsAt: "2026-12-01T00:00:00Z",
  deliveryWindowEndsAt: "2026-12-01T02:00:00Z",
  weightKg: "2.00",
  priority: "HIGH",
  coordinates: { latitude: 10.77, longitude: 106.70 },
  status: "NEW",
  version: 1,
};
const order2 = {
  id: "ord-2",
  orderCode: "PA4-ORD-02",
  recipientName: "R2",
  deliveryAddress: "202 Vo Van Tan",
  deliveryWindowStartsAt: "2026-12-01T01:00:00Z",
  deliveryWindowEndsAt: "2026-12-01T03:00:00Z",
  weightKg: "4.00",
  priority: "NORMAL",
  coordinates: null,
  status: "NEW",
  version: 1,
};

const contextFixture = {
  window: { startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-01T04:00:00Z" },
  eligibleOrders: [order1, order2],
  riders: [riderA, riderB],
};

function makeShiftDetail({ state = "PUBLISHED", activeAttempt = null } = {}) {
  return {
    shift: {
      id: "shift-1",
      hubId: "hub-a",
      riderId: "rider-a",
      rider: riderA,
      state,
      startsAt: "2026-12-01T00:00:00Z",
      endsAt: "2026-12-01T04:00:00Z",
      capacityKg: "5.00",
      totalWeightKg: "2.00",
      version: 2,
      publishedAt: "2026-12-01T00:00:00Z",
      hasActiveAttempt: Boolean(activeAttempt),
    },
    stops: [
      {
        id: "stop-1",
        shiftId: "shift-1",
        orderId: order1.id,
        sequence: 1,
        version: 1,
        hasAnyAttempt: Boolean(activeAttempt),
        activeAttempt,
        order: order1,
      },
    ],
    replacementRiders: [riderB],
    transferDestinations: [
      {
        id: "shift-2",
        version: 1,
        riderId: "rider-b",
        riderName: "Rider B",
        startsAt: "2026-12-01T04:00:00Z",
        endsAt: "2026-12-01T08:00:00Z",
        capacityKg: "15.00",
        totalWeightKg: "0.00",
        stopCount: 0,
      },
    ],
  };
}

const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const settle = () => new Promise((resolve) => setImmediate(resolve));
const elementText = (node) =>
  Array.isArray(node)
    ? node.map(elementText).join("")
    : node && typeof node === "object" && node.props
      ? elementText(node.props.children)
      : node == null || typeof node === "boolean"
        ? ""
        : String(node);

function elements(node, result = []) {
  if (Array.isArray(node)) for (const child of node) elements(child, result);
  else if (node && typeof node === "object" && node.props) {
    result.push(node);
    elements(node.props.children, result);
  }
  return result;
}

function createWorkspace({
  mode = "plan",
  shifts = [],
  context = contextFixture,
  activeShift,
  startsAt = "2026-12-01 07:00",
  endsAt = "2026-12-01 11:00",
  selectedRiderId = "rider-a",
  selectedOrderIds = [],
  mapUnavailableForTest = false,
  fetch: fetcher = async () => response(200, { shifts: [] }),
} = {}) {
  const slots = [
    mode,
    shifts,
    context,
    activeShift,
    startsAt,
    endsAt,
    selectedRiderId,
    selectedOrderIds,
    "",
    {},
    undefined,
    false,
    false,
    "",
    undefined,
  ];
  let cursor = 0;
  let refCursor = 0;
  const refs = [];
  const requests = [];
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [
        slots[index],
        (value) => {
          slots[index] = typeof value === "function" ? value(slots[index]) : value;
        },
      ];
    },
    useCallback: (callback) => callback,
    useEffect() {},
    useRef(initial) {
      const index = refCursor++;
      return refs[index] ??= { current: initial };
    },
  };
  const styles = new Proxy({}, { get: (_target, key) => String(key) });
  const customRequire = (id) => {
    if (id === "react") return react;
    if (id === "react/jsx-runtime") return jsxRuntime;
    if (id === "next/link") return { __esModule: true, default: "a" };
    if (id === "./workspace.module.css") return styles;
    if (id === "../account-control") return { AccountControl: () => null };
    if (id === "@/lib/shifts/validation") return shiftsVal;
    if (id === "@/lib/orders/validation") return ordersVal;
    if (id === "./route-map") {
      return {
        RouteMap: ({ stops, forceUnavailable }) => ({
          type: "div",
          props: {
            "data-testid": "route-overview",
            children: forceUnavailable
              ? `Map preview unavailable for ${stops.length} stops`
              : `Map ready for ${stops.length} stops`,
          },
        }),
      };
    }
    return localRequire(id);
  };
  const exports = {};
  vm.runInNewContext(compiled, {
    exports,
    require: customRequire,
    URLSearchParams,
    AbortController,
    fetch: async (url, init = {}) => {
      requests.push({ url, init });
      return fetcher(url, init, requests.length);
    },
  });
  const render = () => {
    cursor = 0;
    refCursor = 0;
    return exports.ShiftsWorkspace({ mapUnavailableForTest });
  };
  const find = (tree, predicate) => elements(tree).find(predicate);
  const button = (tree, label) => find(tree, (node) => node.type === "button" && elementText(node).trim() === label);
  return { render, find, button, requests };
}

test("UC09 branch 1a: invalid interval locks rider selection and blocks Publish", () => {
  const app = createWorkspace({ startsAt: "2026-12-01 12:00", endsAt: "2026-12-01 11:00", selectedOrderIds: ["ord-1"] });
  const tree = app.render();
  assert.ok(app.find(tree, (n) => n.props?.["data-screen-id"] === "S09-08"));
  const riderSelect = app.find(tree, (n) => n.type === "select");
  assert.equal(riderSelect.props.disabled, true);
  assert.equal(app.button(tree, "Publish shift").props.disabled, true);
});

test("UC09 branch 3a & 4a: zero orders and over-capacity warn and block Publish", () => {
  const emptyApp = createWorkspace({ selectedRiderId: "rider-a", selectedOrderIds: [] });
  const emptyTree = emptyApp.render();
  assert.ok(emptyApp.find(emptyTree, (n) => n.props?.["data-screen-id"] === "S09-07"));
  assert.equal(emptyApp.button(emptyTree, "Publish shift").props.disabled, true);

  const overApp = createWorkspace({ selectedRiderId: "rider-a", selectedOrderIds: ["ord-1", "ord-2"] });
  const overTree = overApp.render();
  assert.match(elementText(overTree), /Over rider capacity by 1\.00 kg/);
  assert.equal(overApp.button(overTree, "Publish shift").props.disabled, true);
});

test("AC1 map fallback: Move up/Move down swaps sequence and publishes when map is unavailable", async () => {
  const app = createWorkspace({
    selectedRiderId: "rider-b",
    selectedOrderIds: ["ord-1", "ord-2"],
    mapUnavailableForTest: true,
    fetch: async (url) => {
      if (url === "/api/shifts") return response(201, makeShiftDetail());
      return response(200, { shifts: [] });
    },
  });
  let tree = app.render();
  const routeMapEl = app.find(tree, (n) => n.props?.forceUnavailable === true);
  assert.ok(routeMapEl, "RouteMap receives forceUnavailable=true when map is unavailable");
  const moveUpBtn = app.find(tree, (n) => n.type === "button" && n.props["aria-label"] === "Move PA4-ORD-02 up");
  moveUpBtn.props.onClick();
  tree = app.render();
  assert.match(elementText(tree), /#1 · PA4-ORD-02/);
  app.button(tree, "Publish shift").props.onClick();
  await settle();
  const postPayload = JSON.parse(app.requests[0].init.body);
  assert.deepEqual(postPayload.orderIds, ["ord-2", "ord-1"]);
  assert.equal(postPayload.publish, true);
});

test("UC10 branch 1a: completed shift renders in read-only mode", () => {
  const app = createWorkspace({ mode: "adjust", activeShift: makeShiftDetail({ state: "COMPLETED" }) });
  const tree = app.render();
  assert.ok(app.find(tree, (n) => n.props?.["data-screen-id"] === "S10-04"));
  assert.match(elementText(tree), /Completed shift — read-only mode/);
  assert.equal(app.button(tree, "Move to shift"), undefined);
  assert.equal(app.button(tree, "Remove from shift"), undefined);
  assert.equal(app.button(tree, "Preview rider change").props.disabled, true);
});

test("UC10 branch 2a: active attempt locks stop transfer/removal and blocks rider replacement", () => {
  const app = createWorkspace({
    mode: "adjust",
    activeShift: makeShiftDetail({
      state: "PUBLISHED",
      activeAttempt: { id: "att-1", state: "STARTED", startedAt: "2026-12-01T00:05:00Z" },
    }),
  });
  const tree = app.render();
  assert.match(elementText(tree), /Locked: active attempt \(STARTED\)/);
  assert.match(elementText(tree), /Rider replacement is blocked/);
  assert.equal(app.button(tree, "Remove from shift").props.disabled, true);
  assert.equal(app.button(tree, "Move to shift").props.disabled, true);
  assert.equal(app.button(tree, "Preview rider change").props.disabled, true);
});

test("UC10 branch 3b: dismissing confirmation dialog sends zero network requests", () => {
  const app = createWorkspace({ mode: "adjust", activeShift: makeShiftDetail({ state: "PUBLISHED" }) });
  let tree = app.render();
  app.button(tree, "Remove from shift").props.onClick();
  tree = app.render();
  assert.ok(app.find(tree, (n) => n.props?.["data-screen-id"] === "S10-08"));
  app.button(tree, "Cancel").props.onClick();
  tree = app.render();
  assert.equal(app.requests.length, 0);
  assert.equal(app.find(tree, (n) => n.props?.["data-screen-id"] === "S10-08"), undefined);
});

test("UC10 branch 3a: 409 conflict offers Reload latest state and reloads shift", async () => {
  const detail = makeShiftDetail({ state: "PUBLISHED" });
  const app = createWorkspace({
    mode: "adjust",
    activeShift: detail,
    fetch: async (url) => {
      if (url.endsWith("/remove")) return response(409, { code: "SHIFT_CONFLICT" });
      return response(200, { ...detail, shift: { ...detail.shift, version: 5 } });
    },
  });
  let tree = app.render();
  app.button(tree, "Remove from shift").props.onClick();
  tree = app.render();
  app.button(tree, "Confirm change").props.onClick();
  await settle();
  tree = app.render();
  const reloadBtn = app.button(tree, "Reload latest state");
  assert.ok(reloadBtn);
  reloadBtn.props.onClick();
  await settle();
  tree = app.render();
  assert.match(elementText(tree), /Version v5/);
});

test("Finding 4: draft PATCH updates local version immediately even when subsequent publish fails", async () => {
  const draftDetail = makeShiftDetail({ state: "DRAFT" });
  draftDetail.shift.version = 1;
  let publishAttempts = 0;
  const app = createWorkspace({
    mode: "plan",
    activeShift: draftDetail,
    selectedRiderId: "rider-a",
    selectedOrderIds: ["ord-1"],
    fetch: async (url, init) => {
      if (url === "/api/shifts/shift-1" && init.method === "PATCH") {
        const body = JSON.parse(init.body);
        return response(200, { ...draftDetail, shift: { ...draftDetail.shift, version: body.version + 1 } });
      }
      if (url === "/api/shifts/shift-1/publish") {
        publishAttempts++;
        if (publishAttempts === 1) return response(409, { code: "RIDER_OVERLAP", errors: [{ field: "riderId", message: "Overlap" }] });
        return response(200, { ...draftDetail, shift: { ...draftDetail.shift, state: "PUBLISHED", version: 4 } });
      }
      return response(200, { shifts: [] });
    },
  });
  let tree = app.render();
  app.button(tree, "Publish shift").props.onClick();
  await settle();
  tree = app.render();
  assert.match(elementText(tree), /Overlap/);

  // Retrying Publish must send the bumped version (2), not the stale initial version (1)
  app.button(tree, "Publish shift").props.onClick();
  await settle();
  const secondPatch = JSON.parse(app.requests[2].init.body);
  assert.equal(secondPatch.version, 2);
});

test("Finding 6a: 409 conflict on new shift plan offers Reload latest state and fetches planning context", async () => {
  const app = createWorkspace({
    mode: "plan",
    activeShift: undefined,
    selectedRiderId: "rider-a",
    selectedOrderIds: ["ord-1"],
    fetch: async (url) => {
      if (url === "/api/shifts") return response(409, { code: "ORDER_INELIGIBLE" });
      if (url.startsWith("/api/shifts/planning-context")) return response(200, contextFixture);
      return response(200, { shifts: [] });
    },
  });
  let tree = app.render();
  app.button(tree, "Publish shift").props.onClick();
  await settle();
  tree = app.render();
  const reloadBtn = app.button(tree, "Reload latest state");
  assert.ok(reloadBtn);
  reloadBtn.props.onClick();
  await settle();
  assert.ok(app.requests.some((r) => r.url.startsWith("/api/shifts/planning-context")));
});

test("Round 2 Finding 1: RiderShiftView clears cached recipient details on 401/403 reload", async () => {
  const cachedPayload = {
    shift: { id: "shift-1", state: "PUBLISHED", startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-01T04:00:00Z", capacityKg: "10.00", version: 2 },
    stops: [
      {
        id: "stop-1",
        sequence: 1,
        version: 1,
        order: {
          id: "ord-1",
          orderCode: "PA4-ORD-01",
          recipientName: "Secret Recipient",
          recipientPhone: "0901234567",
          deliveryAddress: "Secret Address 99",
          deliveryWindowStartsAt: "2026-12-01T00:00:00Z",
          deliveryWindowEndsAt: "2026-12-01T02:00:00Z",
          weightKg: "1.20",
          priority: "HIGH",
          note: null,
        },
        activeAttempt: null,
      },
    ],
  };
  const slots = [cachedPayload, false, "", false, ""];
  let cursor = 0;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useCallback: (cb) => cb,
    useEffect() {},
  };
  const exports = {};
  vm.runInNewContext(compiledRiderView, {
    exports,
    require: (id) => {
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return jsxRuntime;
      if (id === "next/link") return { __esModule: true, default: "a" };
      if (id === "../../account-control") return { AccountControl: () => null };
      return localRequire(id);
    },
    URLSearchParams,
    fetch: async () => response(401, { code: "UNAUTHENTICATED" }),
  });
  const render = () => { cursor = 0; return exports.RiderShiftView(); };
  let tree = render();
  assert.match(elementText(tree), /Secret Recipient/);

  const reloadBtn = elements(tree).find((n) => n.type === "button" && elementText(n).trim() === "Reload shift");
  reloadBtn.props.onClick();
  await settle();
  tree = render();
  const text = elementText(tree);
  assert.doesNotMatch(text, /Secret Recipient/);
  assert.doesNotMatch(text, /0901234567/);
  assert.ok(elements(tree).find((n) => n.type === "a" && elementText(n).trim() === "Sign in"));
});

test("PR #25 review: Reload latest state reconciles selectedOrderIds for new plans and drafts", async () => {
  const app = createWorkspace({
    mode: "plan",
    activeShift: undefined,
    selectedRiderId: "rider-b",
    selectedOrderIds: ["ord-1", "ord-2"],
    fetch: async (url) => {
      if (url === "/api/shifts") return response(409, { code: "ORDER_INELIGIBLE", errors: [{ field: "orderIds", message: "Order unavailable" }] });
      if (url.startsWith("/api/shifts/planning-context")) {
        return response(200, { ...contextFixture, eligibleOrders: [order2] });
      }
      return response(200, { shifts: [] });
    },
  });
  let tree = app.render();
  app.button(tree, "Publish shift").props.onClick();
  await settle();
  tree = app.render();
  app.button(tree, "Reload latest state").props.onClick();
  await settle();
  tree = app.render();
  app.button(tree, "Publish shift").props.onClick();
  await settle();

  const retryPost = app.requests.filter((r) => r.url === "/api/shifts").at(-1);
  assert.deepEqual(JSON.parse(retryPost.init.body).orderIds, ["ord-2"]);
});

test("PR #25 review: RiderShiftView switches to second published shift and reloads selected shift", async () => {
  const shiftAm = {
    shift: { id: "shift-am", state: "PUBLISHED", startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-01T04:00:00Z", capacityKg: "10.00", version: 1 },
    stops: [{ id: "stop-am", sequence: 1, version: 1, order: { ...order1, recipientPhone: "0900", note: null }, activeAttempt: null }],
    availableShifts: [
      { id: "shift-am", startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-01T04:00:00Z", capacityKg: "10.00", version: 1, stopCount: 1 },
      { id: "shift-pm", startsAt: "2026-12-01T05:00:00Z", endsAt: "2026-12-01T09:00:00Z", capacityKg: "10.00", version: 1, stopCount: 1 },
    ],
  };
  const shiftPm = {
    shift: { id: "shift-pm", state: "PUBLISHED", startsAt: "2026-12-01T05:00:00Z", endsAt: "2026-12-01T09:00:00Z", capacityKg: "10.00", version: 1 },
    stops: [{ id: "stop-pm", sequence: 1, version: 1, order: { ...order2, recipientPhone: "0901", note: null }, activeAttempt: null }],
    availableShifts: shiftAm.availableShifts,
  };
  const slots = [shiftAm, false, "", false, "shift-am"];
  let cursor = 0;
  const requests = [];
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useCallback: (cb) => cb,
    useEffect() {},
  };
  const exports = {};
  vm.runInNewContext(compiledRiderView, {
    exports,
    require: (id) => {
      if (id === "react") return react;
      if (id === "react/jsx-runtime") return jsxRuntime;
      if (id === "next/link") return { __esModule: true, default: "a" };
      if (id === "../../account-control") return { AccountControl: () => null };
      return localRequire(id);
    },
    URLSearchParams,
    fetch: async (url) => {
      requests.push(url);
      return url.includes("shiftId=shift-pm") ? response(200, shiftPm) : response(200, shiftAm);
    },
  });
  const render = () => { cursor = 0; return exports.RiderShiftView(); };
  let tree = render();
  const selectEl = elements(tree).find((n) => n.type === "select" && n.props["aria-label"] === "Select assigned shift");
  assert.ok(selectEl);
  selectEl.props.onChange({ target: { value: "shift-pm" } });
  await settle();
  tree = render();
  assert.match(elementText(tree), /PA4-ORD-02/);
  assert.equal(requests[0], "/api/rider/shift?shiftId=shift-pm");

  const reloadBtn = elements(tree).find((n) => n.type === "button" && elementText(n).trim() === "Reload shift");
  reloadBtn.props.onClick();
  await settle();
  assert.equal(requests[1], "/api/rider/shift?shiftId=shift-pm");
});

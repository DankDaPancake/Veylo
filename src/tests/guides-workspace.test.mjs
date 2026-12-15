import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import * as editorHelpers from "../lib/guides/editor-helpers.ts";
import * as guideValidation from "../lib/guides/validation.ts";

const SRC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WORKSPACE_PATH = path.join(SRC_DIR, "app/dispatch/guides/review-workspace.tsx");

function elementText(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(elementText).join("");
  return elementText(node.props?.children);
}

function findNode(node, predicate) {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    for (const item of node) {
      const match = findNode(item, predicate);
      if (match) return match;
    }
    return undefined;
  }
  if (node.type && node.props && predicate(node)) return node;
  return findNode(node.props?.children, predicate);
}

function createWorkspaceHarness({ initialData, fetchImpl }) {
  const states = [];
  const cleanups = [];
  let hookCursor = 0;

  const hooks = {
    useState(initial) {
      const idx = hookCursor++;
      if (!(idx in states)) {
        states[idx] = typeof initial === "function" ? initial() : initial;
      }
      const setState = (next) => {
        states[idx] = typeof next === "function" ? next(states[idx]) : next;
      };
      return [states[idx], setState];
    },
    useRef(initial) {
      const idx = hookCursor++;
      if (!(idx in states)) {
        states[idx] = { current: initial };
      }
      return states[idx];
    },
    useEffect(effect) {
      const idx = hookCursor++;
      if (!(idx in states)) {
        states[idx] = true;
        const cleanup = effect();
        if (typeof cleanup === "function") cleanups.push(cleanup);
      }
    },
  };

  const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
  const cssProxy = new Proxy({}, { get: (_target, prop) => String(prop) });
  const modules = {
    react: hooks,
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: Symbol("Fragment") },
    "next/link": { default: (props) => ({ type: "a", props }) },
    "@/lib/guides/editor-helpers": editorHelpers,
    "@/lib/guides/validation": guideValidation,
    "./guides.module.css": cssProxy,
  };

  const transpiled = ts.transpileModule(fs.readFileSync(WORKSPACE_PATH, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;

  const exports = {};
  const sandbox = {
    module: { exports },
    exports,
    require(id) {
      if (id in modules) return modules[id];
      throw new Error(`Unexpected module request in test: ${id}`);
    },
    fetch: fetchImpl,
    crypto: globalThis.crypto,
    AbortController: globalThis.AbortController,
    Date,
    Math,
    JSON,
    Promise,
    Error,
    encodeURIComponent,
  };
  vm.runInNewContext(transpiled, sandbox, { filename: WORKSPACE_PATH });
  const { ReviewWorkspace } = sandbox.module.exports;

  return {
    render() {
      hookCursor = 0;
      return ReviewWorkspace({ initialData });
    },
    button(tree, text) {
      return findNode(tree, (node) => node.type === "button" && elementText(node).includes(text));
    },
    find: findNode,
    unmount() {
      for (const cleanup of cleanups) cleanup();
    },
  };
}

function makeInitialData() {
  const note = {
    id: "note-1",
    hubId: "hub-a",
    location: "Synthetic Building 12",
    addressKey: "synthetic building 12",
    authorId: "rider-1",
    rawText: "Side entrance opens onto Courtyard B; reception desk on left.",
    clientRequestId: "req-note-1",
    createdAt: "2026-12-15T00:00:00.000Z",
  };
  return {
    hubId: "hub-a",
    adapter: { name: "fixture-f07-adapter", mode: "fixture" },
    storageMode: "fixture",
    notes: [note],
    preparations: [],
    drafts: [],
    publishedGuides: [],
    decisions: [],
    auditEvents: [],
  };
}

function makePreparedPayload() {
  return {
    preparation: {
      id: "prep-1",
      requestId: "prep-req-1",
      noteId: "note-1",
      hubId: "hub-a",
      adapterName: "fixture-f07-adapter",
      mode: "fixture",
      outcome: "success",
      errorCode: null,
      elapsedMs: 12,
      draftId: "draft-ai-1",
      manualFallback: false,
      uncertainty: [],
      uncertaintyFlags: [],
      errorMessage: null,
      preparedAt: "2026-12-15T00:01:00.000Z",
    },
    draft: {
      id: "draft-ai-1",
      hubId: "hub-a",
      noteId: "note-1",
      addressKey: "synthetic building 12",
      location: "Synthetic Building 12",
      origin: "AI",
      visibility: "dispatcher-review",
      status: "UNAPPROVED",
      title: "AI Prepared Title",
      guidance: "AI Prepared Guidance",
      facts: [],
      uncertainty: [],
      uncertaintyFlags: [],
      revision: 1,
      createdById: "disp-1",
      createdAt: "2026-12-15T00:01:00.000Z",
      updatedAt: "2026-12-15T00:01:00.000Z",
      rejectionReason: null,
    },
    manualFallbackRequired: false,
  };
}

async function flushMicrotasks() {
  for (let i = 0; i < 3; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

test("ReviewWorkspace keeps Draft manually enabled and aborts in-flight prepare without clobbering manual input", async () => {
  const signals = [];
  const requestedUrls = [];
  let resolvePrepare;

  const app = createWorkspaceHarness({
    initialData: makeInitialData(),
    fetchImpl: async (url, init = {}) => {
      requestedUrls.push(String(url));
      if (String(url).endsWith("/prepare")) {
        signals.push(init.signal);
        return await new Promise((resolve) => {
          resolvePrepare = resolve;
        });
      }
      return { ok: true, status: 200, json: async () => makeInitialData() };
    },
  });

  let tree = app.render();
  const prepareButton = app.button(tree, "Prepare draft");
  assert.ok(prepareButton);

  const preparePromise = prepareButton.props.onClick();
  tree = app.render();

  assert.equal(signals.length, 1);
  assert.equal(signals[0].aborted, false);
  assert.equal(app.button(tree, "Preparing...").props.disabled, true);
  assert.ok(app.button(tree, "Cancel preparation"));
  assert.ok(
    app.find(tree, (n) => n.type === "section" && n.props["data-screen-id"] === "S18-01" && n.props["data-preparation-note-id"] === "note-1"),
  );

  const manualBtn = app.button(tree, "Draft manually");
  assert.equal(manualBtn.props.disabled, false, "Draft manually must stay enabled while preparation runs");
  manualBtn.props.onClick();
  tree = app.render();

  assert.equal(signals[0].aborted, true, "Clicking Draft manually must abort the in-flight preparation signal");
  assert.equal(app.button(tree, "Cancel preparation"), undefined);

  const manualForm = app.find(tree, (n) => n.type === "form" && n.props["data-screen-id"] === "S18-07");
  assert.ok(manualForm, "Manual draft form S18-07 should open immediately");
  const titleInput = app.find(manualForm, (n) => n.type === "input" && n.props.type === "text");
  const guidanceInput = app.find(manualForm, (n) => n.type === "textarea");
  titleInput.props.onChange({ target: { value: "Dispatcher Manual Title" } });
  guidanceInput.props.onChange({ target: { value: "Dispatcher manual entrance guidance." } });
  tree = app.render();

  // Simulate a late 201 preparation payload arriving anyway after user switched to manual drafting.
  resolvePrepare({ ok: true, status: 201, json: async () => makePreparedPayload() });
  await preparePromise;
  await flushMicrotasks();
  tree = app.render();

  assert.equal(
    requestedUrls.filter((u) => !u.endsWith("/prepare")).length,
    0,
    "Late response from aborted prepare must not reload queue",
  );
  const manualFormAfter = app.find(tree, (n) => n.type === "form" && n.props["data-screen-id"] === "S18-07");
  assert.ok(manualFormAfter, "Manual form S18-07 must remain open");
  assert.equal(app.find(manualFormAfter, (n) => n.type === "input").props.value, "Dispatcher Manual Title");
  assert.equal(app.find(manualFormAfter, (n) => n.type === "textarea").props.value, "Dispatcher manual entrance guidance.");
  assert.equal(app.find(tree, (n) => n.type === "section" && n.props.role === "alert"), undefined);
});

test("ReviewWorkspace Cancel preparation aborts fetch and suppresses AbortError banner", async () => {
  const signals = [];
  let rejectPrepare;

  const app = createWorkspaceHarness({
    initialData: makeInitialData(),
    fetchImpl: async (_url, init = {}) => {
      signals.push(init.signal);
      return await new Promise((_resolve, reject) => {
        rejectPrepare = reject;
      });
    },
  });

  let tree = app.render();
  const preparePromise = app.button(tree, "Prepare draft").props.onClick();
  tree = app.render();

  app.button(tree, "Cancel preparation").props.onClick();
  const abortErr = new Error("The operation was aborted");
  abortErr.name = "AbortError";
  rejectPrepare(abortErr);
  await preparePromise;
  await flushMicrotasks();
  tree = app.render();

  assert.equal(signals[0].aborted, true);
  assert.equal(app.button(tree, "Cancel preparation"), undefined);
  assert.equal(app.button(tree, "Prepare draft").props.disabled, false);
  assert.equal(app.find(tree, (n) => n.type === "section" && n.props.role === "alert"), undefined);
  assert.match(elementText(app.find(tree, (n) => n.type === "section" && n.props.role === "status")), /Cancelled AI preparation/);
});

test("ReviewWorkspace normal completion loads AI draft when not cancelled", async () => {
  const initialData = makeInitialData();
  const prepared = makePreparedPayload();
  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url) => {
      if (String(url).endsWith("/prepare")) {
        return { ok: true, status: 201, json: async () => prepared };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ...initialData, preparations: [prepared.preparation], drafts: [prepared.draft] }),
      };
    },
  });

  let tree = app.render();
  await app.button(tree, "Prepare draft").props.onClick();
  await flushMicrotasks();
  tree = app.render();

  assert.ok(app.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02"));
  assert.match(elementText(app.find(tree, (n) => n.type === "section" && n.props.role === "status")), /Prepared success draft/);
});

test("ReviewWorkspace unmounting aborts any still-in-flight preparation", async () => {
  const signals = [];
  const app = createWorkspaceHarness({
    initialData: makeInitialData(),
    fetchImpl: async (_url, init = {}) => {
      signals.push(init.signal);
      return await new Promise(() => {});
    },
  });

  const tree = app.render();
  void app.button(tree, "Prepare draft").props.onClick();
  app.render();
  assert.equal(signals[0].aborted, false);
  app.unmount();
  assert.equal(signals[0].aborted, true);
});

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

test("ReviewWorkspace loads the queue revision and its editor values together after prepare", async () => {
  const initialData = makeInitialData();
  const prepared = makePreparedPayload();
  const latestDraft = { ...prepared.draft, revision: 2, guidance: "Use the courtyard gate." };
  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url) => String(url).endsWith("/prepare")
      ? { ok: true, status: 201, json: async () => prepared }
      : { ok: true, status: 200, json: async () => ({ ...initialData, drafts: [latestDraft] }) },
  });

  await app.button(app.render(), "Prepare draft").props.onClick();
  await flushMicrotasks();
  const tree = app.render();
  const editor = app.find(tree, (node) => node.props["data-screen-id"] === "S18-02");
  assert.equal(app.find(editor, (node) => node.type === "textarea").props.value, "Use the courtyard gate.");
  assert.equal(app.button(editor, "Save edits").props.disabled, true);
});

test("ReviewWorkspace does not announce or open a prepared draft missing from the refreshed queue", async () => {
  const { noteA, noteB, draftB } = makeTwoNoteData();
  const initialData = { ...makeInitialData(), notes: [noteA, noteB], drafts: [draftB] };
  const prepared = makePreparedPayload();
  const latestDraftB = { ...draftB, revision: 2, guidance: "Use the new dock entrance." };
  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url) => String(url).endsWith("/prepare")
      ? { ok: true, status: 201, json: async () => prepared }
      : { ok: true, status: 200, json: async () => ({ ...initialData, drafts: [latestDraftB] }) },
  });

  await app.button(app.render(), "Prepare draft").props.onClick();
  await flushMicrotasks();
  const tree = app.render();
  const editor = app.find(tree, (node) => node.props["data-screen-id"] === "S18-02");
  assert.equal(app.find(editor, (node) => node.type === "textarea").props.value, draftB.guidance);
  assert.equal(app.button(editor, "Save edits").props.disabled, true);
  assert.match(elementText(app.find(tree, (node) => node.props.role === "alert")), /no longer in the review queue/);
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

function makeTwoNoteData() {
  const noteA = {
    id: "note-a",
    hubId: "hub-a",
    location: "Synthetic Building A",
    addressKey: "synthetic building a",
    authorId: "rider-1",
    rawText: "North gate is open during shifts.",
    clientRequestId: "req-note-a",
    createdAt: "2026-12-15T00:00:00.000Z",
  };
  const noteB = {
    id: "note-b",
    hubId: "hub-a",
    location: "Synthetic Building B",
    addressKey: "synthetic building b",
    authorId: "rider-1",
    rawText: "South dock check-in at lobby.",
    clientRequestId: "req-note-b",
    createdAt: "2026-12-15T00:00:30.000Z",
  };
  const draftB = {
    id: "draft-manual-b",
    hubId: "hub-a",
    noteId: "note-b",
    addressKey: "synthetic building b",
    location: "Synthetic Building B",
    origin: "MANUAL",
    visibility: "dispatcher-review",
    status: "UNAPPROVED",
    title: "Existing Manual Draft B",
    guidance: "Use south dock entrance.",
    facts: [],
    uncertainty: [],
    uncertaintyFlags: [],
    revision: 1,
    createdById: "disp-1",
    createdAt: "2026-12-15T00:01:00.000Z",
    updatedAt: "2026-12-15T00:01:00.000Z",
    rejectionReason: null,
  };
  return { noteA, noteB, draftB };
}

function draftWriteScenario(mode, refresh) {
  const { noteB, draftB } = makeTwoNoteData();
  const initialData = { ...makeInitialData(), notes: [noteB], drafts: mode === "create" ? [] : [draftB] };
  const saved = { ...draftB, revision: mode === "create" ? 1 : 2, guidance: "My saved guidance" };
  const newer = {
    ...saved,
    revision: saved.revision + 1,
    guidance: "Use the courtyard gate.",
    uncertaintyFlags: [{ field: "parking", kind: "ambiguous", sourceExcerpt: "near the gate, possibly across the street" }],
  };
  const writes = [];
  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (_url, init = {}) => {
      if (init.method) {
        writes.push({ method: init.method, body: JSON.parse(init.body) });
        if (refresh === "conflict") return { ok: false, status: 409, json: async () => ({}) };
        return { ok: true, status: init.method === "POST" ? 201 : 200, json: async () => ({ draft: saved }) };
      }
      return refresh({ initialData, draftB, saved, newer, signal: init.signal });
    },
  });
  const manualForm = (tree) => app.find(tree, (node) => node.type === "form" && node.props["data-screen-id"] === "S18-07");
  const editor = (tree) => app.find(tree, (node) => node.type === "div" && ["S18-02", "S18-13"].includes(node.props["data-screen-id"]));
  const editForm = (tree) => app.find(editor(tree), (node) => node.type === "form");
  return {
    app,
    editor,
    manualForm,
    writes,
    submit() {
      if (mode === "create") app.button(app.render(), "Draft manually").props.onClick();
      const form = mode === "create" ? manualForm : editForm;
      app.find(form(app.render()), (node) => node.type === "textarea").props.onChange({ target: { value: saved.guidance } });
      return form(app.render()).props.onSubmit({ preventDefault() {} });
    },
    async changeTitle() {
      app.find(editForm(app.render()), (node) => node.type === "input").props.onChange({ target: { value: "Title only change" } });
      await editForm(app.render()).props.onSubmit({ preventDefault() {} });
    },
  };
}

function queueResponse(initialData, drafts) {
  return { ok: true, status: 200, json: async () => ({ ...initialData, drafts }) };
}

for (const mode of ["create", "save"]) {
  test(`ReviewWorkspace sends only the title after ${mode} refresh returns a newer draft revision`, async () => {
    const scenario = draftWriteScenario(mode, ({ initialData, newer }) => queueResponse(initialData, [newer]));
    const { app, editor, writes } = scenario;
    await scenario.submit();
    const current = editor(app.render());
    const guidance = app.find(current, (node) => node.type === "textarea").props.value;
    const excerpt = app.find(current, (node) => node.props["aria-label"] === "Uncertainty source excerpt 1")?.props.value;
    const pristine = app.button(current, "Save edits").props.disabled;

    await scenario.changeTitle();
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[1], {
      method: "PATCH",
      body: { expectedRevision: mode === "create" ? 2 : 3, title: "Title only change" },
    });
    assert.equal(guidance, "Use the courtyard gate.");
    assert.equal(excerpt, "near the gate, possibly across the street");
    assert.equal(pristine, true);
  });

  test(`ReviewWorkspace preserves the acknowledged ${mode} snapshot when queue refresh fails`, async () => {
    const scenario = draftWriteScenario(mode, () => {
      if (mode === "save") throw new Error("offline");
      return { ok: false, status: 503 };
    });
    const { app, editor, manualForm, writes } = scenario;
    await scenario.submit();
    const tree = app.render();
    assert.equal(writes.length, 1);
    assert.ok(app.find(tree, (node) => node.props.role === "alert"));
    assert.equal(app.find(tree, (node) => node.type === "section" && node.props.role === "status"), undefined);
    assert.equal(manualForm(tree), undefined);
    assert.equal(app.find(editor(tree), (node) => node.type === "textarea").props.value, "My saved guidance");
    assert.equal(app.button(editor(tree), "Save edits").props.disabled, true);

    await scenario.changeTitle();
    assert.deepEqual(writes[1]?.body, { expectedRevision: mode === "create" ? 1 : 2, title: "Title only change" });
  });

  test(`ReviewWorkspace leaves no editor selected when the ${mode} draft is missing from a successful refresh`, async () => {
    const otherDraft = { ...makeTwoNoteData().draftB, id: "other-draft" };
    const scenario = draftWriteScenario(mode, ({ initialData }) => queueResponse(initialData, [otherDraft]));
    const { app, editor, manualForm, writes } = scenario;
    await scenario.submit();
    const tree = app.render();
    assert.equal(writes.length, 1);
    assert.match(elementText(app.find(tree, (node) => node.props.role === "alert")), /no longer in the review queue/);
    assert.equal(app.find(tree, (node) => node.type === "section" && node.props.role === "status"), undefined);
    assert.ok(app.button(tree, "other-draft"));
    assert.match(elementText(tree), /Verbatim raw note \(note-b\)/);
    assert.equal(editor(tree), undefined);
    assert.equal(manualForm(tree), undefined);
  });
}

test("ReviewWorkspace keeps the acknowledged revision when queue GET predates PATCH", async () => {
  const scenario = draftWriteScenario("save", ({ initialData, draftB }) => queueResponse(initialData, [draftB]));
  const { app, editor, writes } = scenario;
  await scenario.submit();
  const tree = app.render();
  assert.equal(app.find(editor(tree), (node) => node.type === "textarea").props.value, "My saved guidance");
  assert.match(elementText(editor(tree)), /UNAPPROVED · rev 2/);
  assert.ok(app.find(tree, (node) => node.props.role === "alert"));
  await scenario.changeTitle();
  assert.deepEqual(writes[1]?.body, { expectedRevision: 2, title: "Title only change" });
});

test("ReviewWorkspace shows a concurrent rejection read-only after saving", async () => {
  const scenario = draftWriteScenario("save", ({ initialData, newer }) => queueResponse(initialData, [
    { ...newer, status: "REJECTED", rejectionReason: "Needs source clarification." },
  ]));
  const { app, editor } = scenario;
  await scenario.submit();
  const current = editor(app.render());
  const guidance = app.find(current, (node) => node.type === "textarea");
  assert.equal(guidance.props.value, "Use the courtyard gate.");
  assert.equal(guidance.props.disabled, true);
  assert.equal(app.button(current, "Save edits"), undefined);
  assert.equal(app.button(current, "Approve & publish"), undefined);
  assert.equal(app.button(current, "Reject draft"), undefined);
});

test("ReviewWorkspace ignores the post-write queue response after unmount", async () => {
  let resolveRefresh;
  let refreshSignal;
  const scenario = draftWriteScenario("create", ({ initialData, saved, signal }) => new Promise((resolve) => {
    refreshSignal = signal;
    resolveRefresh = () => resolve(queueResponse(initialData, [saved]));
  }));
  const { app, editor } = scenario;
  const submission = scenario.submit();
  await flushMicrotasks();
  assert.equal(refreshSignal.aborted, false);
  app.unmount();
  assert.equal(refreshSignal.aborted, true);
  resolveRefresh();
  await submission;
  const tree = app.render();
  assert.equal(editor(tree), undefined);
  assert.equal(app.find(tree, (node) => node.type === "section" && node.props.role === "status" && elementText(node).includes("saved for review")), undefined);
});

test("ReviewWorkspace preserves local edits and offers comparison when PATCH returns 409", async () => {
  const scenario = draftWriteScenario("save", "conflict");
  const { app, editor, writes } = scenario;
  await scenario.submit();
  const tree = app.render();
  assert.equal(writes.length, 1);
  assert.equal(app.find(editor(tree), (node) => node.type === "textarea").props.value, "My saved guidance");
  assert.ok(app.button(tree, "Reload latest & compare"));
  assert.equal(app.find(tree, (node) => node.type === "section" && node.props.role === "status"), undefined);
});

for (const enterRejectionFirst of [false, true]) {
  test(`ReviewWorkspace preserves the rejection reason when preparation starts ${enterRejectionFirst ? "after" : "before"} opening Reject`, async () => {
    const { noteA, noteB, draftB } = makeTwoNoteData();
    const initialData = { ...makeInitialData(), notes: [noteA, noteB], drafts: [draftB] };
    const prepared = makePreparedPayload();
    prepared.draft = { ...prepared.draft, noteId: noteA.id, location: noteA.location, addressKey: noteA.addressKey };
    let resolvePrepare;
    let signal;
    const app = createWorkspaceHarness({
      initialData,
      fetchImpl: async (url, init) => {
        if (String(url).endsWith("/prepare")) {
          signal = init.signal;
          return new Promise((resolve) => { resolvePrepare = resolve; });
        }
        return { ok: true, status: 200, json: async () => ({ ...initialData, drafts: [draftB, prepared.draft] }) };
      },
    });

    if (enterRejectionFirst) app.button(app.render(), "Reject draft…").props.onClick();
    app.button(app.render(), "Prepare draft").props.onClick();
    if (!enterRejectionFirst) {
      app.button(app.render(), "Reject draft…").props.onClick();
      assert.equal(signal.aborted, true, "Opening Reject must abort preparation before typing");
    }
    const rejectionForm = (tree) => app.find(tree, (node) => node.props["data-screen-id"] === "S18-11");
    const reasonInput = (tree) => app.find(rejectionForm(tree), (node) => node.type === "textarea");
    reasonInput(app.render()).props.onChange({ target: { value: "The draft omits the dock check-in." } });
    resolvePrepare({ ok: true, status: 201, json: async () => prepared });
    await flushMicrotasks();

    const tree = app.render();
    assert.ok(rejectionForm(tree), "Late preparation must not dismiss the rejection form");
    assert.equal(reasonInput(tree).props.value, "The draft omits the dock check-in.");
    assert.equal(signal.aborted, true);
  });
}

test("Finding 1A: switching to another note's draft invalidates in-flight prepare and preserves unsaved edits", async () => {
  const { noteA, noteB, draftB } = makeTwoNoteData();
  const initialData = {
    ...makeInitialData(),
    notes: [noteA, noteB],
    drafts: [draftB],
  };
  const prepareSignals = [];
  const queueRequests = [];
  let resolvePrepareA;

  const workspaceApp = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url, init = {}) => {
      if (String(url).endsWith("/prepare")) {
        prepareSignals.push(init.signal);
        return await new Promise((resolve) => {
          resolvePrepareA = resolve;
        });
      }
      queueRequests.push(String(url));
      return { ok: true, status: 200, json: async () => initialData };
    },
  });

  let tree = workspaceApp.render();
  // Enter manual mode on Note A first so draft-manual-b is unselected, then start Prepare draft on Note A.
  workspaceApp.button(tree, "Draft manually").props.onClick();
  tree = workspaceApp.render();
  assert.equal(workspaceApp.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02"), undefined);

  workspaceApp.button(tree, "Prepare draft").props.onClick();
  tree = workspaceApp.render();
  assert.equal(prepareSignals.length, 1);
  assert.equal(prepareSignals[0].aborted, false);

  workspaceApp.button(tree, "draft-manual-b").props.onClick();
  tree = workspaceApp.render();
  assert.equal(prepareSignals[0].aborted, true, "Switching draft must abort active preparation");

  const editor = workspaceApp.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02");
  assert.ok(editor);
  const guidanceArea = workspaceApp.find(editor, (n) => n.type === "textarea");
  guidanceArea.props.onChange({ target: { value: "Unsaved manual edit for Note B" } });
  tree = workspaceApp.render();

  const lateDraftA = {
    ...makePreparedPayload().draft,
    id: "draft-ai-a",
    noteId: "note-a",
    addressKey: "synthetic building a",
    location: "Synthetic Building A",
  };
  resolvePrepareA({
    ok: true,
    status: 201,
    json: async () => ({
      preparation: { ...makePreparedPayload().preparation, noteId: "note-a", draftId: "draft-ai-a" },
      draft: lateDraftA,
      manualFallbackRequired: false,
    }),
  });
  await flushMicrotasks();
  tree = workspaceApp.render();

  assert.equal(queueRequests.length, 0, "Late resolution from aborted prepare must not reload queue");
  const editorAfter = workspaceApp.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02");
  assert.equal(workspaceApp.find(editorAfter, (n) => n.type === "textarea").props.value, "Unsaved manual edit for Note B");
  assert.equal(workspaceApp.find(editorAfter, (n) => n.type === "input").props.value, "Existing Manual Draft B");
  assert.match(elementText(editorAfter), /UNAPPROVED · rev 1/);
  assert.match(elementText(editorAfter), /Origin: MANUAL/);
  assert.equal(workspaceApp.find(tree, (n) => n.type === "section" && n.props.role === "alert"), undefined);
});

test("Finding 1B: editing open Draft B while Note A is preparing invalidates Note A prepare", async () => {
  const { noteA, noteB, draftB } = makeTwoNoteData();
  const initialData = {
    ...makeInitialData(),
    notes: [noteA, noteB],
    drafts: [draftB],
  };
  const prepareSignals = [];
  let resolvePrepareA;

  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url, init = {}) => {
      if (String(url).endsWith("/prepare")) {
        prepareSignals.push(init.signal);
        return await new Promise((resolve) => {
          resolvePrepareA = resolve;
        });
      }
      return { ok: true, status: 200, json: async () => initialData };
    },
  });

  let tree = app.render();
  // Draft B is already active initially; start Prepare draft on Note A, then edit Draft B guidance.
  app.button(tree, "Prepare draft").props.onClick();
  tree = app.render();
  assert.equal(prepareSignals[0].aborted, false);

  const editor = app.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02");
  app.find(editor, (n) => n.type === "textarea").props.onChange({ target: { value: "Edited B guidance while A ran" } });
  tree = app.render();
  assert.equal(prepareSignals[0].aborted, true);

  resolvePrepareA({ ok: true, status: 201, json: async () => makePreparedPayload() });
  await flushMicrotasks();
  tree = app.render();

  const editorAfter = app.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02");
  assert.equal(app.find(editorAfter, (n) => n.type === "textarea").props.value, "Edited B guidance while A ran");
  assert.equal(app.find(tree, (n) => n.type === "section" && n.props.role === "alert"), undefined);
});

test("Finding 2A: cancelling during delayed queue refresh and saving manual draft ignores stale GET response", async () => {
  const initialData = makeInitialData();
  const prepared = makePreparedPayload();
  const savedManualDraft = {
    ...prepared.draft,
    id: "draft-manual-new",
    origin: "MANUAL",
    title: "Saved Manual Draft",
    guidance: "Manual fallback guidance persisted.",
  };

  let getCount = 0;
  const getSignals = [];
  let resolveFirstGet;

  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith("/prepare")) {
        return { ok: true, status: 201, json: async () => prepared };
      }
      if (target.endsWith("/drafts")) {
        return { ok: true, status: 201, json: async () => ({ draft: savedManualDraft }) };
      }
      getCount += 1;
      getSignals.push(init.signal);
      if (getCount === 1) {
        return await new Promise((resolve) => {
          resolveFirstGet = resolve;
        });
      }
      return { ok: true, status: 200, json: async () => ({ ...initialData, drafts: [savedManualDraft] }) };
    },
  });

  let tree = app.render();
  app.button(tree, "Prepare draft").props.onClick();
  await flushMicrotasks();
  tree = app.render();

  assert.equal(getCount, 1);
  assert.equal(getSignals[0].aborted, false);

  // Switch to Draft manually while GET #1 is still pending, then save manual draft (GET #2).
  app.button(tree, "Draft manually").props.onClick();
  tree = app.render();
  assert.equal(getSignals[0].aborted, true, "Switching to Draft manually must abort pending preparation GET");

  const manualForm = app.find(tree, (n) => n.type === "form" && n.props["data-screen-id"] === "S18-07");
  app.find(manualForm, (n) => n.type === "input").props.onChange({ target: { value: "Saved Manual Draft" } });
  app.find(manualForm, (n) => n.type === "textarea").props.onChange({ target: { value: "Manual fallback guidance persisted." } });
  tree = app.render();

  await app.find(tree, (n) => n.type === "form" && n.props["data-screen-id"] === "S18-07").props.onSubmit({ preventDefault() {} });
  await flushMicrotasks();
  tree = app.render();
  assert.equal(getCount, 2);
  assert.ok(app.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02"));

  // Late stale GET #1 resolves with empty drafts: must NOT clear the newly saved manual draft.
  resolveFirstGet({ ok: true, status: 200, json: async () => ({ ...initialData, drafts: [] }) });
  await flushMicrotasks();
  tree = app.render();

  const editorAfter = app.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02");
  assert.ok(editorAfter, "Stale GET #1 must not remove newly saved manual draft from editor");
  assert.equal(app.find(editorAfter, (n) => n.type === "input").props.value, "Saved Manual Draft");
  assert.equal(app.find(tree, (n) => n.type === "section" && n.props.role === "alert"), undefined);
});

test("Finding 2B: cancelling during delayed queue refresh then retrying prepare ignores stale GET #1", async () => {
  const initialData = makeInitialData();
  const prep1 = makePreparedPayload();
  const draft2 = {
    ...prep1.draft,
    id: "draft-ai-2",
    title: "Second Attempt Draft Title",
    guidance: "Second attempt guidance.",
  };
  const prep2 = {
    ...prep1,
    preparation: { ...prep1.preparation, id: "prep-2", requestId: "prep-req-2", draftId: "draft-ai-2" },
    draft: draft2,
  };

  let prepCount = 0;
  let getCount = 0;
  const getSignals = [];
  let resolveFirstGet;

  const app = createWorkspaceHarness({
    initialData,
    fetchImpl: async (url, init = {}) => {
      const target = String(url);
      if (target.endsWith("/prepare")) {
        prepCount += 1;
        return { ok: true, status: 201, json: async () => (prepCount === 1 ? prep1 : prep2) };
      }
      getCount += 1;
      getSignals.push(init.signal);
      if (getCount === 1) {
        return await new Promise((resolve) => {
          resolveFirstGet = resolve;
        });
      }
      return { ok: true, status: 200, json: async () => ({ ...initialData, preparations: [prep2.preparation], drafts: [draft2] }) };
    },
  });

  let tree = app.render();
  app.button(tree, "Prepare draft").props.onClick();
  await flushMicrotasks();
  tree = app.render();
  assert.equal(getCount, 1);

  app.button(tree, "Cancel preparation").props.onClick();
  tree = app.render();
  assert.equal(getSignals[0].aborted, true, "Cancel preparation must abort delayed GET #1");

  app.button(tree, "Prepare draft").props.onClick();
  await flushMicrotasks();
  tree = app.render();
  assert.equal(getCount, 2);

  // Stale GET #1 finally settles with draft 1 / empty list; draft-ai-2 from attempt #2 must remain active.
  resolveFirstGet({ ok: true, status: 200, json: async () => ({ ...initialData, drafts: [prep1.draft] }) });
  await flushMicrotasks();
  tree = app.render();

  const editorAfter = app.find(tree, (n) => n.type === "div" && n.props["data-screen-id"] === "S18-02");
  assert.ok(editorAfter);
  assert.equal(app.find(editorAfter, (n) => n.type === "input").props.value, "Second Attempt Draft Title");
  assert.equal(app.find(tree, (n) => n.type === "section" && n.props.role === "alert"), undefined);
});

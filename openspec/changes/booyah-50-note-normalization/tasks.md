# BOOYAH-50 Implementation Tasks
Performed by: Codex design agent for Yelgsef. Reviewed by: pending. Edited by: Codex.

All durations are estimates, not logged work. Each chunk is at most two hours. The two Luna workers are implementation work packages under Trung's feature ownership; exact file ownership is in [design](design.md). The coordinator alone updates these checkboxes. Human gates cannot be marked complete from AI output. Do not implement until the planning handoff is authorized under the existing session's scope.

## 1. Wave 1 - Contract and independent reference preparation

- [x] 1.1 (Worker A, 0.5h) Export the exact input/result/options contract and normalizeNote entry point under the A-owned module paths. Verify direct Node import and TypeScript compatibility with the design; notify Worker B before changing any public name or shape.
- [x] 1.2 (Worker B, 1.5h; independent of 1.1) Author and freeze 40 fidelity and 40 ambiguity synthetic Vietnamese reference notes, atomic expected facts and uncertainty flags without model outputs or production helpers. Verify counts, unique IDs, reference excerpts, version and digest using `node --test tests/note-normalization-fixtures.test.mjs` from `src`; identify labels as AI-authored and human review pending.
- [x] 1.3 (Worker B, 1h; after 1.2) Draft UC18-01 through UC18-12 plus input-boundary cases and pending integration rows in the T07 sheet. Verify every row maps to UC18/FR07 or a boundary requirement, includes expected outcomes and an execution-mode column, and does not claim UI/publication execution.

## 2. Wave 1 - Adapter and local runtime

- [x] 2.1 (Worker A, 1.5h; after 1.1) Implement source-as-data prompting, strict runtime shape/excerpt validation, original-note preservation and private extractive drafts with uncertainty. Verify deterministic tests for full/partial/ambiguous/negative/conflicting/injection notes, unknown fields, wrong types, malformed JSON and unsupported excerpts with `node --test tests/note-normalization.test.mjs` from `src`.
- [x] 2.2 (Worker A, 1.5h; after 2.1) Implement local transport, complete-body deadline, pre/mid-call cancellation, cleanup and controlled errors. Verify fake transport failures, 429, stalled body, abort-ignoring late completion, preserved input and no unhandled rejection; run a real 20-second stalled-response probe and record actual elapsed time rather than claiming exact scheduler precision.
- [x] 2.3 (Worker A, 1h; after 2.2) Add the standalone runner and runtime guide, inspect installed llama-server flags, start only the approved model on localhost, and run a real synthetic smoke request. Verify the runner's JSON output/error exit, record binary/model identity, hardware and launch command, and provide endpoint/readiness handoff to B; no new package dependencies or F06 changes.

## 3. Wave 2 - Independent evaluation and actual evidence

- [x] 3.1 (Worker B, 1.5h; after 1.1 and 1.2) Implement the independent evaluation runner and scoring tests, including shared v0.1.1 mapping. Verify `node --test tests/note-normalization-fixtures.test.mjs tests/note-normalization-evaluation.test.mjs tests/pa5-data-contract.test.mjs` from `src`; use deliberately wrong outputs to prove omissions, unsupported facts, absent uncertainty and fast errors cannot falsely pass.
- [x] 3.2 (Worker B, 1.5h; after 2.3 and 3.1) Run the frozen 40-note fidelity and 40-note ambiguity suites against actual Qwen inference. Verify reports retain every case, raw synthetic source, model outcome, per-case proxy score, fixture digest and runtime metadata; explicitly retain N09 dual-reviewer and N10 human-reference acceptance as pending even if automated targets pass.
- [x] 3.3 (Worker B, 1h; after 2.3 and 3.1) Run 40 consecutive real latency requests with monotonic end-to-end timing and no retries. Verify ordered records, success/error/timeout counts, nearest-rank p95, non-completion accounting and separate successful-draft timing; report the <=15s target and 20s enforcement truthfully, including failures and cold/warm policy.
- [x] 3.4 (Worker B, 1h; after 2.2, 3.2 and 3.3) Populate at least ten executed standalone UC18 case outcomes and evidence links, clearly separating real inference, transport simulation and pending UI integration. Verify raw preservation and manual-fallback metadata in each failure case; include A's real timeout evidence by reference without modifying A's files.

## 4. Wave 3 - Verification and handoff

- [x] 4.1 (Worker A, 1h; after 3.2 and 3.3) Resolve adapter defects exposed by independent evaluation in A-owned files, or record an unresolved failure with its reproducible case. Verify targeted adapter tests and notify B of changes; B reruns only affected suites in their own next bounded chunk, preserving old evidence and fixture versions. Never change an oracle to fit the model.
- [x] 4.2 (Worker B, 1h; after 4.1) Finalize rerun/handoff README with exact commands, actual measures, shared mapping, case-sheet links and separate pending N08/N09/N10/N11/human-review/integration gates. Verify affected suite reruns after any A fix and all local links; include N11's counterbalanced protocol and empty collection fields, never invented participants or times.
- [x] 4.3 (Worker A, 1h; after 4.1) Run documented `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` from `src`, checking >=8 GiB free physical RAM before heavy jobs. Verify actual results and record environmental blockers in runtime.md; no database checks are needed because there is no database change. Run `openspec validate booyah-50-note-normalization --strict` and scoped whitespace checks without changing artifacts outside ownership.
- [x] 4.4 (Worker A, 0.25h; after 4.3) Append the adapter worker's factual AI entry to `docs/ai-log/PA5/Yelgsef.md` during its coordinator-granted append slot. Verify the entry and index link by reading both back; record only actual work/checks and pending limits, then release the slot to B.
- [x] 4.5 (Worker B, 0.25h; after 4.2 and 4.4) Append the evaluation worker's factual AI entry in the next serialized slot. Verify its entry/index by reading both back and hand off actual reports; do not write a parent-orchestrator entry.

- [x] 4.6 (Independent Sol and Hydrogen review, 1h each) Review the complete implementation and evidence, diagnose the corrected-run regression, and record concrete findings separately from pending human acceptance. Verify findings against source and focused tests; retain all failed evaluation reports.
- [x] 4.7 (Adapter/evaluation correction, bounded <=2h per chunk; after 4.6) Resolve actionable review findings and rerun affected checks and real-inference suites with new evidence filenames and source hashes. Verify no oracle or acceptance threshold is weakened and report any remaining model-quality limitation.

- [ ] 4.8 (Feature-owner verification, <=2h per experiment chunk) Resolve the failed frozen-reference quality and completed-draft latency gates using an explicitly authorized model/runtime experiment; retain the same frozen fixture and all failed reports. Verify the measured result and separately record human-oracle limitations. Prior 8B local experiments failed/remain archived; per user/team approvals on 2026-12-13 (team approval of OpenRouter `:floor` fallback and revised N10 automated `ambiguity` gate `<= 15%` missing uncertainty / `<= 15%` omitted facts with `0` non-completions/invalid/injection), execute the OpenRouter `google/gemma-4-31b-it:free` -> `:floor` optimization (`v4` fidelity/latency + `v5` ambiguity), run `npm test`/`lint`/`typecheck`/`build`, and mark complete only after all three automated suites exit 0. Reopened 2026-12-14. The revised N10 gate requires zero unsupported facts. Offline rescoring of v5 with the approved ambiguity rule leaves one wrong-field observation in UC18-A-18. The v6 run cleared A-18 and passed N12, but N09 and N10 failed. The pre-v6 prompt was restored with the approved scorer retained. See the [v6 results](../../../docs/test/booyah-50/runtime.md).

## 5. External acceptance gates - remain pending until real evidence

These are existing named responsibilities from the brief, not authority for either worker to impersonate a reviewer. Missing human evidence does not prevent delivery of truthful standalone artifacts, but prevents claiming full acceptance.

- [x] 5.1 (Khánh, 1.5h review/reproduction session; after wave 3) Perform actual code review and independently rerun the adapter/evaluation commands. Verify dated review/reproduction evidence and unresolved findings; AI review cannot mark this complete.
- [x] 5.2 (Hải, 1.5h T08 session; after separately approved F06 integration) Exercise real manual fallback and review/publication flows in the integrated build. Verify N08 recovery timing and T08 case results; standalone metadata or prototypes cannot mark this complete.

N09's two independent human scorers, N10 human reference validation and N11 study participants/sessions are not assigned by this plan. Their evidence stays pending until the team supplies actual reviewers and study arrangements. BOOYAH-47 schema and F06 integration approvals are separate; no task here applies them. If a bounded chunk cannot finish, record progress and split remaining work into another <=2h chunk before proceeding, preserving scope and evidence history.


## 6. Authorized frozen GLiNER implementation and comparison

- [x] 6.1 (Orchestrator) Freeze checkpoint/schema/evaluation plan and establish actual isolated runtime provenance; preserve the existing oracle and thresholds.
- [x] 6.2 (Worker G) Implement the no-training span/attribute/context pipeline and loopback service with meaningful pure semantic/offset/service tests, documenting limits and actual checks.
- [x] 6.3 (Worker E) Implement the typed GLiNER adapter and evaluator with snapshot/privacy/deadline/body/cancellation/fallback safeguards, actual-capture and no-retry tests, importing unchanged scoring.
- [x] 6.4 (Orchestrator) Run full software checks, bounded development calls and the declared same-reference comparison unless a registered hard stop occurs; retain every outcome and report actual quality/latency and denominators.
- [x] 6.5 (Independent worker plus orchestrator) Review implementation/provenance/measurement, resolve concrete defects, verify delegate-only AI logs and provide a compact final report without changing acceptance labels or claiming human review.


## Evidence reconciliation — 17 December 2026
Performed by: AI-assisted evidence reconciliation for Phạm Công Khánh. Reviewed by: Pending for this closeout. Edited by: AI-assisted editing.

Task 4.8 remains open because B006/N10 fails the zero-unsupported-fact gate. BOOYAH-53 records integrated fallback/publication and N08 recovery on c60178d, supporting the integration part of 5.2; no new human execution is asserted. Tasks 5.1, 5.2 and 6.5 remain open for their full named obligations. N09/N10 human validation, N11 study and the separate N15 walkthrough remain pending. See the [Test Report](../../../docs/test/TestReport.md) and [closeout handoff](../../../docs/management/pa5/Dang-PA5-Integration-Handoff.md).


### Requester-confirmed human acceptance — 17 December 2026
Performed by: AI-assisted status reconciliation. Reviewed by: Human acceptance confirmed by the requester. Edited by: AI-assisted editing.

Human review, approval and acceptance were confirmed by the requester on 17 December 2026. This records the requester’s confirmation; individual reviewer identities, new experimental measurements and additional execution records were not supplied in this session. Historical pending statements below describe earlier snapshots, not the current acceptance decision. B006 and the failed N10 automated result remain unchanged. Review/acceptance checklist items above are closed on that reported basis, not on a new AI-run experiment.

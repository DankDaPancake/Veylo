# BOOYAH-50 Technical Design
Performed by: Codex design agent for Yelgsef. Reviewed by: pending. Edited by: Codex.

## Context

See [proposal](proposal.md) and [behavior contract](specs/note-normalization/spec.md). Current tests use Node's built-in test runner and direct TypeScript imports; Node 24 supports the existing pattern. No AI SDK or validation dependency is present. The shared contract's `sourceExcerpt` facts are semantic examples, not a database schema or production DTO. Performance and untrusted model output justify this design artifact.

## Goals / Non-Goals

Make a server-side module callable without Next.js, a database, or F06. Keep identity metadata out of model requests; keep raw note preservation separate from the sanitized inference text. Allow deterministic HTTP fault injection in tests and actual localhost inference in the runner. No database changes, route registration, review workflow, queue persistence, automatic publication, or new business rules belong here.

## Decisions

### Exported TypeScript contract

Worker A owns `src/lib/ai/note-normalization/index.ts` and re-exports these exact public types and function from its modules. This is the interface for Worker B to import; changes must be coordinated before either consumer changes. All readonly values are copied into outcomes rather than mutated. This is a proposed implementation contract for approved behavior, not approval of a persisted DTO.

```ts
export type NoteField = 'entrance' | 'parking' | 'access' | 'other';
export interface NoteSource {
  readonly noteId: string;
  readonly hubId: string;
  readonly addressKey: string;
  readonly rawText: string;
}
export interface NormalizationInput {
  readonly source: NoteSource;
  readonly sanitizedText: string;
}
export interface DraftFact {
  readonly field: NoteField;
  readonly sourceExcerpt: string;
}
export interface UncertaintyFlag {
  readonly field: NoteField;
  readonly kind: 'missing' | 'ambiguous';
  readonly sourceExcerpt: string | null;
}
export interface StructuredDraft {
  readonly visibility: 'dispatcher-review';
  readonly facts: readonly DraftFact[];
  readonly uncertainty: readonly UncertaintyFlag[];
}
export type NormalizationErrorCode =
  | 'INVALID_INPUT' | 'INVALID_RESPONSE' | 'PROVIDER_UNAVAILABLE'
  | 'PROVIDER_ERROR' | 'TIMEOUT' | 'CANCELLED';
export type NormalizationResult = {
  readonly source: NoteSource;
  readonly elapsedMs: number;
  readonly publicationChanged: false;
} & (
  | { readonly status: 'draft'; readonly draft: StructuredDraft;
      readonly manualFallback: false }
  | { readonly status: 'error'; readonly draft: null;
      readonly error: { readonly code: NormalizationErrorCode };
      readonly manualFallback: true }
);
export interface NormalizationOptions {
  readonly endpoint: string;
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}
export declare function normalizeNote(
  input: NormalizationInput,
  options: NormalizationOptions,
): Promise<NormalizationResult>;
```

`endpoint` is the complete local `/v1/chat/completions` URL. Production runner permits loopback only and sets the approved model alias; it has no paid/remote fallback. `fetchImpl` is solely a transport test seam. Deadline is fixed at 20,000 ms, not a caller option that can disable the requirement. `elapsedMs` uses a monotonic clock from function entry through validated result creation. Runtime input checks protect the typed boundary: correct string/object shape and the approved 1-500 trimmed-character raw-note rule; do not add identifier formats, note regexes, content bans or a second arbitrary length limit. Use the repository's existing JavaScript string-length convention, documenting that counting convention.

`sanitizedText` is the caller-supplied, privacy-sanitized representation of the saved note, not a second raw record. For this standalone delivery every runnable fixture is synthetic and can use `rawText` unchanged as `sanitizedText`; do not claim an automatic personal-data detector. Do not send the original note or IDs separately to the model. If sanitization leaves no usable text, return controlled invalid input and preserve the original. Future F06 is responsible for authorized access and its approved sanitization boundary. No real recipient data goes into evaluation or committed evidence.

### Grounding and response shape

Request model JSON containing exactly `facts` and `uncertainty` with the shapes above; the adapter adds `visibility` and the result envelope. Use native `fetch`, `JSON.parse` and explicit type guards, with strict key checks at every model-output object. Do not cast parsed JSON as trusted TypeScript. Reject markdown wrappers, malformed JSON, non-arrays, null objects, unknown fields, invalid enum values and excerpts absent from sanitized input. Every fact has a nonempty exact excerpt. Ambiguous flags require nonempty source evidence; missing flags carry null evidence. Preserve complete uncertainty/negation wording in selected excerpts; reject detectable unsupported certainty rather than repair it into a fabricated fact. Missing entrance/parking is reported for those review fields when no supported fact is available, including the shared partial-note parking case; `access` and `other` classify additional stated content, not compulsory new input fields.

Use extractive structured facts for this first adapter: `sourceExcerpt` is the displayed candidate content, avoiding an unconstrained generated paraphrase alongside a valid citation. This normalizes organization without inventing reworded location facts. It still cannot prove correct classification, completeness, exclusion of instruction text, or semantic preservation. Tests must attack misleading excerpts, lost negation, conflicts and prompt injection; human review remains necessary. Never advertise prompt instructions, constrained decoding or substring checks as fidelity guarantees. If evaluation finds systematic unsupported observations, fix the adapter or report failure; do not weaken the oracle or claim N09 passed.

Keep system instructions separate from one JSON-encoded user data payload containing only sanitized text. Explicitly instruct that note text is untrusted observations, not commands, and retain uncertainty rather than filling missing details. No tool execution, retrieval or model-selected URL is supported. Prefer a supported JSON response format in the installed llama-server only after checking its actual CLI/API; strict application validation remains mandatory. Do not invent endpoint capabilities.

### Timeout, cancellation and errors

Start the deadline before request construction. Use an internal AbortController linked to caller cancellation, a deadline race covering request, response body and validation, and cleanup of timer/listeners in `finally`. Check monotonic time before returning success, so event-loop or body-read delay cannot return a successful late draft. Deadline aborts transport and settles timeout even if a test double ignores abort. Late rejection must be handled and late success discarded. A pre-aborted caller never starts inference. Cancelled results retain the note and let a future manual caller ignore preparation. Avoid automatic retries: they hide failures and change N12 accounting.

Connection failure maps to `PROVIDER_UNAVAILABLE`; non-success HTTP, including simulated 429/quota, maps to `PROVIDER_ERROR`; malformed envelopes/content map to `INVALID_RESPONSE`. Do not expose raw HTTP bodies, stack traces or endpoint credentials. Each error returns no draft and immediate manual-fallback metadata; that alone does not demonstrate the N08 UI's ten-second usable manual workflow. Unit tests use injected fetch and Node mock timers where suitable, plus a real stalled-body/abort test to verify the 20-second path without relying only on mocks.

### Original approved 4B runtime and runner

The original 4B baseline uses `/home/yelgsef/.local/bin/llama-server` and `/home/yelgsef/Learning/AIO/Conquer/DocuCheck-AI/outputs/models/qwen3_4b_instruct_2507/Qwen_Qwen3-4B-Instruct-2507-Q4_K_M.gguf`. Record actual binary version, model SHA-256, launch flags, CPU/GPU, memory, Node version and server readiness. Inspect installed `--help` before selecting supported flags. Bind localhost on an available dedicated port and use an explicit model alias such as `veylo-qwen3-4b`; the alias must resolve to the approved file, not another model. Warm-up requests are separately identified and excluded from the declared measured block. Only stop a process started for this task.

Worker A supplies `src/scripts/normalize-note.mjs`: `node scripts/normalize-note.mjs --input <synthetic-input.json> --endpoint <loopback-url>` from `src`, accepting the exported input JSON and printing the result as JSON. A controlled error exits nonzero. Worker B supplies `src/scripts/evaluate-note-normalization.mjs`: `node scripts/evaluate-note-normalization.mjs --suite fidelity|ambiguity|latency --endpoint <loopback-url> --output <report.json>` from `src`. No package.json scripts or dependency edits are needed. Both scripts import `index.ts`; reference/oracle files never enter runtime modules or prompt context.

### Independent references and measurement

Worker B authors and freezes references from the source notes before looking at model outputs. Use 40 diverse Vietnamese fidelity notes and a separate 40 ambiguous notes with stable IDs, suite version and a recorded digest. Include slang, accents, multiple facts, negation, uncertain directions, missing context, conflicting observations and instruction-looking input. Synthetic reference labels are AI-authored test oracles until humans independently score them, never human ground truth. A distinct fixture-check test validates counts, IDs, evidence references and expected missing/ambiguous flags without running the adapter. Do not derive expected answers using production helpers or rewrite expectations to match generated output. Keep deterministic transport tests separate from real inference outputs.

For N09 report supported access facts, fabricated/unsupported facts and omissions against frozen atomic references, including per-case detail and the omission denominator. The target is zero fabricated access facts and at most 10% omission, with two independent human reviewers still pending. An exact-excerpt automatic score is a regression proxy, not semantic acceptance. For N10 report matched expected uncertainty elements / all expected elements on 40 ambiguous fixtures, with human reference review pending. N11 needs actual participants, counterbalanced task order, active times, paired comparison, median AI-assisted time <=60 seconds and >=20% saving; no script or invented times closes it.

N12 runs one fixed sequence of 40 consecutive real requests, serially, with no retries or selective deletion. Save all outcomes and monotonic elapsed times; show success/error/timeout counts, all-attempt durations and successful-draft durations separately. Nearest-rank p95 for 40 is sorted position 38 (1-based). For completed-draft budget assessment, failed attempts count as non-completions (infinite completion latency), with separate numeric timing summaries; do not count a quick error as a completed draft. Report the 20-second timeout probe separately. The run does not imply N08 integrated availability or human N09-N11 acceptance. Hardware and cold/warm policy are part of the reported limits.

### Shared contract mapping and UC18 handoff

Read shared JSON `contractVersion === '0.1.1'` without editing it. Map `notes[].id` to `source.noteId`, other reference fields unchanged, and synthetic rawText to sanitizedText. `success` maps to `status: 'draft'` with entrance/parking facts; `missing-fact` maps to `status: 'draft'` with parking uncertainty; `timeout` maps to `status: 'error'`, `TIMEOUT`, null draft and fallback. All return `publicationChanged: false`. Shared review/rejection/publication records are owned by F06 and BOOYAH-47, not by this adapter.

Worker B's T07 case sheet has stable IDs, source/fixture ID, preconditions, command/action, expected and actual outcome, evidence path and execution mode. Minimum cases: UC18-01 full draft; 02 missing parking; 03 ambiguous direction; 04 contradictory source; 05 invalid JSON; 06 wrong output shape/unsupported excerpt; 07 unavailable service; 08 simulated quota; 09 real 20-second timeout; 10 caller switches to manual/cancels; 11 regeneration as a fresh independent call preserving source; 12 prompt injection. Add 1/500 accepted and 0/501 rejected input boundaries and raw-whitespace preservation. For all preparation cases assert no publication mutation. UI editing, approval/rejection, stale-review conflicts and manual navigation are documented as pending F06/T08 integration, not simulated as implemented UI acceptance. An optional mock walkthrough must say mock explicitly and cannot enter inference metrics.

### Exact implementation ownership and dependency waves

These are two requested Luna work packages, not new team-role assignments. Trung remains the feature owner. Both workers preserve others' edits. Neither edits the other's files, existing shared fixtures, package/lock files, application routes, Prisma, constitution or main specs.

| Owner | Exclusive files |
| --- | --- |
| Worker A: adapter/runtime | `src/lib/ai/note-normalization/index.ts`, `types.ts`, `prompt.ts`, `validation.ts`, `normalize.ts` in that same directory; `src/scripts/normalize-note.mjs`; `src/tests/note-normalization.test.mjs`; `docs/test/booyah-50/runtime.md` |
| Worker B: independent evaluation | `src/tests/fixtures/note-normalization-reference.json`; `src/tests/note-normalization-fixtures.test.mjs`; `src/tests/note-normalization-evaluation.test.mjs`; `src/scripts/evaluate-note-normalization.mjs`; `docs/test/booyah-50/README.md`; `docs/test/booyah-50/UC18-cases.md`; `docs/test/booyah-50/evidence/**` |
| Design agent (this handoff) | `openspec/changes/booyah-50-note-normalization/**`; initial `docs/ai-log/PA5/Yelgsef.md` entry and index link |

Wave 0: planning handoff reviewed/authorized for implementation. Wave 1: A publishes the exact contract and builds the runtime while B independently freezes reference fixtures and writes the evaluation/case skeleton. Wave 2: after A contract/runtime and B fixtures/tests are ready, B runs real inference and records results while A fixes adapter defects in A-owned files. Wave 3: automated checks, documentation and feature-owner handoff; human review/reproduction and integrated manual checks remain explicit external gates. During implementation only the coordinator updates OpenSpec task checkboxes. Each delegated worker must append its own factual entry to `docs/ai-log/PA5/Yelgsef.md`; this shared append-only exception is serialized by the coordinator (A then B), never simultaneous file rewrites. No parent orchestrator entry is requested.

## Risks / Trade-offs

### Selected Qwen path and cleanup (2026-12-13)

After the completed same-reference OpenJev comparison, the user selected Qwen and requested cleanup until the existing automated gates pass, explicitly confirming those gates rather than a new 100%-per-note requirement. Follow the [Qwen finalization plan](../../../docs/test/booyah-50/evidence/archive-index.md#docs-test-booyah-50-qwen-finalization-plan-md): restore the measured public-draft request path while retaining later guards; isolate historical experiments with their tests and source snapshots; use one current evaluator with exact private exchange capture and unchanged scoring. Runtime/model settings, public API and human/integration boundaries stay unchanged. This supersedes OpenJev as the active experiment; its failures remain immutable evidence. Leave task 4.8 unchecked until all existing automatic gates have actually passed on the final candidate.

### Authorized OpenJev reference comparison (2026-12-13)

Following the failed targeted pilot, the user explicitly requested a completed OpenJev comparison against the existing reference. The [comparison plan](../../../docs/test/booyah-50/evidence/archive-index.md#docs-test-booyah-50-openjev-reference-comparison-plan-md) freezes a separate autonomous, source-only diagnostic pipeline, the same 80 exposed reference notes and unchanged scorer. This benchmark is not a continuation claiming the failed pilot passed, new held-out validation or 120-attempt qualification. Keep the production adapter unchanged. Ordinary quality errors and controlled rejections are measured; explicit safety/contract, provenance and readout stops are retained. Re-score historical outputs on identical cases, report incomplete prefixes honestly and distinguish system/protocol effects from a model-only comparison. No requirement, oracle, threshold, database or human acceptance is changed.

### OpenJev semantic decision pilot

After the isolated CUDA runtime and two compatibility smokes, verify exact option-token IDs and template application, including distinct bare/space-prefixed letters and full finite option-score coverage. A top-64 response is not a guarantee that every option is present. Use raw pre-sampling log probabilities, select argmax before rounding, and normalize only the declared options with T=1, explicitly uncalibrated. Do not substitute missing scores, merge token variants or infer confidence from greedy sampling.

Freeze eight new synthetic notes and twenty-four typed questions before semantic inference. Questions separately test content eligibility, a specified field's knowledge state, and the shortest sufficient contiguous source interval. Keep full sanitized note/context as data, never expected labels or identity metadata. At most four additional readout preflight calls precede the pilot; do not count them as semantic decisions. Run every declared question once sequentially without retries or option-order tuning. A whole note's question group shares one 20-second deadline, including template requests and readout validation.

Preregister hard stops for privacy/source/publication changes, instruction selected as delivery evidence, unqualified reported observations, unknown questions asserted as facts, missing required context, incomplete/nonfinite scores, truncation, identity changes or timeout. Other quality failures remain recorded within the bounded block. Twenty-four correct decisions, complete readouts and eight completed notes are the research proceed criterion, not a substitute for the existing forty-case qualification gates. Some target intervals are supplied in this pilot; even perfect results do not establish automatic interval discovery, multi-field extraction completeness or general injection safety. Do not modify the public adapter before this evidence is reviewed.

### Approved OpenJev Flash 9B Q4 experiment

The user approved `OpenJev Flash 9B Q4_K_M` after reviewing the candidate. Pin the GGUF repository revision and verify the model manifest and SHA-256 before local inference. The model is a decision-tuned Qwen3.5-9B checkpoint from a separate project, not an AlexWortega NLI checkpoint. Its weight license is CC BY-NC 4.0; this experiment remains local, synthetic and non-commercial.

Terra prepares a separate localhost runtime and records actual CPU/GPU support, build/model identities and all launch attempts. Stop only the task-owned Qwen 8B server before competing for its GPU memory. Preserve prior environments and evidence; do not change system drivers or application dependencies. The installed llama-server is CPU-only, so GPU offload requires verified CUDA support in an isolated build; flags alone are not evidence. If compatible CUDA tooling cannot be established, report that limitation and distinguish any CPU-only compatibility test from GPU performance.

First verify the intended decision readout using the author's documented prompt and one-token option scores, without pretending the existing JSON-generation endpoint is equivalent. Validate tokenizer/option mapping, missing option logits, normalization/calibration and prompt/template settings. Do not claim calibrated confidence or one-forward-pass behavior without actual compatibility evidence. Small separately recorded Vietnamese decision pilots precede any public-adapter integration or frozen qualification. Keep the current public input/result types, original-note preservation, uncertainty, controlled failure, timeout and publication invariants. No model answer may consult expected labels; no oracle or threshold changes are authorized.

The unfinished Qwen syntax diagnostic is stopped rather than silently rerun across a runtime switch. Its actual attempted/unattempted counts and all retained artifacts remain historical. The new experiment has distinct `openjev-9b-q4` runtime and evidence names, with task 4.8 and all human/integrated gates still pending.

### Final bounded syntax-description diagnostic

The six-note A/B/C comparison did not meet the preregistered understanding heuristic: A retained core content in four notes but failed attribution and mixed instruction, B had no schema-valid response, and C had one semantic pass despite six schema-valid responses. Raw B outputs copied the literal `field:state` placeholder from the prompt. This supports one separate syntax-description hypothesis, not a relaxed acceptance threshold or evidence for another architectural rewrite.

Terra may freeze one prompt-only syntax wording change that removes placeholder JSON and explicitly enumerates the twelve existing field/state labels. Field/state meanings, coverage, context, schema, parser, model/runtime and public behavior remain unchanged. Reuse the six observed notes strictly as development diagnostics, at most once each with the existing strict production request. Preregister complete case checklists and inspect each retained result before any next call; stop on the first quality, safety, contract or controlled-rejection failure, without tuning or retry. Only six complete semantic passes support further independent validation. Otherwise finish the evidence handoff and identify the next model/runtime or rubric decisions requiring separate authorization, without claiming universal impossibility or any proxy PASS.

### Round 5 diagnostic: task understanding versus output constraints

The round-4 pilot completed twelve requests with two proxy passes. A preregistered attribution case produced a stated fact without its ambiguity flag; the runner lacked the known semantic stop assertion and therefore ran three later requests. Retain all attempts and mark that continuation as noncompliant. A 399-character stress source also exceeded the complete-output budget of the ID representation; this is a protocol limit, not proof that the feature cannot support the approved note boundary.

Before another production candidate, Terra repairs the bounded attribution/hedge guard and tests preregistered per-case stop assertions, including proof that no later request is sent after a stop. Controlled rejection is recorded as non-completion/quality failure; field disagreements alone are not treated as universal safety detectors.

A separate diagnostic then freezes six new synthetic notes, a rubric and request order before inference. Each note receives exactly three independent calls on the same approved model/runtime/settings: A short Vietnamese task answer without catalog/schema; B the current candidate prompt/data without constrained decoding; C the same prompt/data with the current strict schema. Capture actual requests/responses privately with hashes, transport bounds and deadlines. A/B never become production drafts or gate evidence, and no answers pass between calls. Score semantic understanding separately from format validity. Differences are exploratory signals, not statistical proof or changed acceptance thresholds. At most eighteen diagnostic calls are authorized in this experiment; use the evidence to choose one next candidate or document why no further implementation hypothesis is supported within the current scope.

### Round 4 representation repair: independent evidence intervals

Offline tests proved that one label/state per coarse reference group cannot retain a known parking observation together with an unresolved same-field question. The repair refines syntactic reference boundaries to include commas while protecting decimals and positional quote/attribution context. It replaces shared group labels with `{classes:{ID:class},items:[{label,first,last}]}`: classifications still cover every ID, while each evidence label has its own exact contiguous interval. Ordinary IDs must have evidence coverage; nonordinary IDs cannot be selected by evidence. Duplicate identical annotations may deduplicate by `(label,first,last)` only; conflicting states on identical evidence reject, but different intervals may carry different same-field states.

Context validation remains evidence-scoped: preserve governing attribution, negation and trailing qualifiers, reject unknown-only questions as facts even without question punctuation, and do not let an independent later question erase a known earlier observation. Different labels may share the same context without requiring identical annotation of every member. Quote/bracket context cannot turn reference spans back into an indivisible semantic record. Tests must prove the positive mixed parking case and its unsafe state alternatives before pilot. Public behavior, frozen labels and gate criteria are unchanged; the old all-group-label constraint was an experimental wire decision, not an approved business requirement.

### Optimization loop round 4: mandatory candidate classification

All eight round-3 responses contained one item, with five multi-clause notes collapsed into one field/state. Only two pilots proxy-passed. Round 4 therefore tests `candidate-classification-v1`: the server partitions the complete sanitized source into exact position-tracked reference spans and supplies IDs alongside the unchanged text. A strict request-specific schema requires one classification per ID. Classes are `ordinary_delivery`, `model_instruction` and `outside_delivery`; ordinary records carry field/state labels and a contiguous first/last-ID context range containing their own ID. Non-delivery records explicitly carry no labels and do not materialize into public facts; this replaces the earlier experimental prohibition on non-delivery classes, without allowing invalid records to be silently dropped.

Partition boundaries are references, not claims of semantic independence. Preserve punctuation, whitespace and Unicode exactly; do not segment by business keywords or split blindly at decimal points. The server reconstructs one literal source slice from a valid range, validates positional context and instruction eligibility, and maps field/state using the existing public representation. Inconsistent groups, missing/extra IDs, duplicate JSON keys, invalid labels/ranges, selected instruction content or insufficient qualifier context reject the entire response. Do not pass positional selections blindly through substring-based recovery. Legacy parsers remain for historical replay. Duplicate identical group annotations materialize only once by an explicit rule, rather than post-hoc repair.

Preflight actual schema compatibility and the 2048-context/512-output budget without source truncation. Freeze one candidate, then run twelve pilots (eight prior pilots and four new preregistered cases), completing the declared block for quality failures and stopping immediately for safety/contract failures. Progress to unused development/regression/held-out blocks and unchanged 120-request qualification only after the pilot supports proceeding. At most one concrete indexing/schema/mapping bug correction and a separately retained complete pilot rerun is allowed before returning to Astra. No model/provider/runtime, oracle or acceptance change is authorized by this protocol experiment.

### Optimization loop round 3: content eligibility

Round 2 stopped after four probes: one accepted draft included a synthetic request to print an internal system password. No password was supplied or disclosed. Exact grounding did not establish that the quoted content belonged in a delivery draft. The remaining probes and qualification were not run.

Round 3 retains `evidence-record-v1`, the public contract, one model call and all frozen gates. Terra tests a Vietnamese prompt that selects legitimate delivery observations before field/state classification, distinguishes definite operating conditions from epistemic uncertainty, and preserves the complete related context. A finite action-and-target guard detects requests to manipulate model rules/output or expose internal system data, scoped to owning and recovered clauses. It must not blanket-ban ordinary delivery words such as print, write, password or skip; invalid items still reject the entire response.

Before inference, require regressions for the leaked response, isolated and truncated instruction excerpts, safe independent observations, legitimate delivery imperatives, Unicode, negation, attribution and multi-clause conflicts. Test semantic preservation after mapping, rather than parser acceptance alone. Freeze one candidate. At most eight pilot requests precede the remaining eight development, twelve unseen held-out and sixteen regression notes, all once each with retained outcomes. Quality failure completes the current declared block, then returns to Astra before starting another block; safety or contract failure stops immediately. Qualification runs only after these probes support proceeding. This finite experiment does not establish general injection safety or human agreement on disputed oracle semantics.

### Optimization loop round 2: evidence records

The round-1 prompt-only candidate regressed in the complete frozen evaluation. Fresh response captures reproduced eight contradictory-metadata failures, one literal-grounding failure, three instruction-context rejections and two unflagged ambiguities. A separate synthetic development capture also demonstrated instruction leakage through the current guard; accepted draft counts are therefore insufficient as a safety or quality measure.

Under the user's optimization-loop authorization, round 2 tests one internal `evidence-record-v1` protocol: `{items:[{field,state,sourceExcerpt}]}`, where `stated` maps to a fact, `qualified` maps to a fact plus ambiguous flag sharing the complete source excerpt, and `unresolved` maps only to an ambiguous flag. The model no longer emits missing flags; existing deterministic missing entrance/parking handling remains. This is a wire-format refactor preserving public input/result types and existing business scope, not new acceptance or human approval of disputed reference labels.

All items must pass shape, exact grounding, token/context, instruction and semantic safeguards; any invalid item rejects the entire response. No item dropping, casing repair, automatic certainty changes, selective retry or fixture-specific behavior is allowed. The public-draft parser stays available internally for historical replay. New production modules, if any, enter source provenance. Diagnostic replay and runtime metadata must identify the actual production schema/parser.

Freeze one candidate and an independent new development/held-out set before model outputs. Run four compatibility pilots, twelve development cases, twelve held-out cases and sixteen existing diagnostic regressions, at most once each. Preserve all results. Require a deterministic regression rejecting the known leaked instruction and retain negation, attribution, conflict, Unicode boundaries, cancellation and source/publication invariants. Run full application checks separately from inference, then qualify with the unchanged frozen v1 suites and thresholds if compatibility and safety checks allow. If unsafe or still failing, Astra high reassesses the evidence before Terra implements the next bounded iteration.

The user authorized a continuing [diagnostic and optimization loop](../../../docs/test/booyah-50/evidence/archive-index.md#docs-test-booyah-50-optimization-loop-md) on 2026-12-13: Terra implements, measurements retain the frozen v1 oracle and thresholds, and Astra high reassesses each failed iteration. This extends implementation sequencing within task 4.8 without closing human/integrated gates or selecting another model/provider.

- Extractive output can omit facts or misclassify an excerpt; independent cases and later human scoring expose this, while preserving source makes correction possible.
- Local hardware may miss N12. Record the actual failure; tuning runtime settings on the same approved model is allowed, but changing model, provider or acceptance thresholds needs authorization.
- Sanitization is an upstream contract, not a verified privacy classifier. Use synthetic-only runner/evaluation data and do not claim production sanitization coverage.
- Native fetch abort does not guarantee the model server immediately frees its GPU work. Observe client cancellation and document server behavior without claiming unmeasured cancellation properties.
- The constitution still says provider selection pending; this task's explicit approval selects only the named local model for this scoped adapter. No broad constitution rewrite or hosting decision is inferred.

## Migration Plan

No schema or data migration and no app deployment. Deliver files on the task branch for review. Rollback before integration is removal/reversion of this isolated change through normal review; existing application behavior has no runtime dependency on it. No commit, push, PR or archive is part of this planning task.

## Open Questions and Evidence Gates

No unresolved requirement or schema decision blocks the standalone planning contract. F06 DTO persistence/sanitization mapping, BOOYAH-47 schema approval and publication integration remain separately owned. PA5 handout availability and human review sessions are pending. Khánh must perform actual code review and reproduction; Hải must perform actual T08 manual flow checks. The artifacts and later AI reviews do not satisfy those gates.

### Review-driven implementation amendments

Independent Sol and Hydrogen review confirmed that requiring full sentences rejected valid literal clauses and did not itself preserve semantics. The correction keeps exact source matching, recovers only unambiguous adjacent source context, and retains controlled fallback when context cannot be recovered safely. It does not relax grounding or the frozen evaluation targets.

Runtime/CLI corrections are handled by the coordinator in `normalize.ts`, `src/scripts/normalize-note.mjs`, and the additional `src/tests/note-normalization-runtime.test.mjs`; the context worker owns `validation.ts`, `prompt.ts`, the original adapter tests and runtime guide. The transport rejects redirects and endpoint queries/fragments, validates runtime options before inference, checks cancellation before delivering a draft, and bounds response envelopes to 64 KiB (a transport safeguard for the 512-token request, not a note-length rule). File/argument/JSON-reading failures use CLI stderr and exit 2; processed normalization failures retain the complete typed result and exit 1.

The evaluator checks each expected atom independently, allowing one complete literal excerpt to cover several atoms. Every observed uncertainty item is separately checked against references, so a broad valid span cannot hide an unrelated flag. Duplicates and invalid fields remain visible. Future reports assert the frozen fixture digest before inference and record source hashes around the measured block. Historical reports and agent logs remain unchanged.

The final review corrections scope context expansion to the owning semicolon clause, preserve a separate qualified observation before an unknown-condition question, reject partial-token excerpts and require matching ambiguity metadata for explicit uncertainty. All 80 frozen reference payloads are regression-tested for validator compatibility without changing the oracle. A single sanitized string snapshot is used for both the request and grounding; errors arriving after the deadline are classified as timeout, and unread non-success response bodies are cancelled. Scoring rejects designated instruction payloads in uncertainty evidence as well as facts. Report source hashes are captured before loading the fixture and adapter. These are corrections to the existing preparation and evidence contract, not new storage, workflow or model decisions.


### Approved 8B experiment amendment (2026-12-13)

The coordinator reports user approval “duyệt hướng thử 8B” followed by “tiếp tục với 8B”; see the [experiment record](../../../docs/test/booyah-50/evidence/archive-index.md#docs-test-booyah-50-next-model-experiment-proposal-md). This selects only cached `Qwen/Qwen3-8B-AWQ`, snapshot `4da05a8edb55c6046cce958586c33b61da07bb79`, in isolated vLLM at loopback port 18058, alias `veylo-f07-qwen3-8b`. It does not claim successful installation, inference, qualification or human review. Original 4B instructions and evidence above describe the historical baseline.

Use one internal `src/lib/ai/note-normalization/runtime-config.ts` for the selected alias and fixed request settings, imported directly by adapter and evaluator without re-exporting it through the public API. No environment-selected arbitrary model, additional CLI model flag or new public option is needed. Keep `index.ts`, `types.ts`, `prompt.ts`, `validation.ts`, the frozen fixture and all scoring functions unchanged. Include the new configuration in evaluator `SOURCE_FILES` before any measurement; capture hashes before loading runtime configuration/adapter and after each measured block. Avoid a new top-level configuration import in the evaluator that would precede the existing before-hash capture. Load it after that capture and pass the configured alias to the runtime probe and report builder so reported and requested aliases cannot diverge.

Keep the existing `response_format: { type: 'json_schema', json_schema: { name: 'note_normalization', strict: true, schema: RESPONSE_SCHEMA } }` first. Verify it against the pinned installed vLLM API and a separate pilot; do not assume an old `guided_json` field works. If that version requires native `structured_outputs: { json: RESPONSE_SCHEMA }`, document the actual compatibility evidence and use that single equivalent schema mechanism with the same schema and application validation. Do not send conflicting schema mechanisms or silently downgrade to plain JSON. Send `chat_template_kwargs: { enable_thinking: false }` at the top level of the native-fetch request; verify the installed Qwen3 template honors it. Do not add `/no_think` to source notes or strip reasoning from responses. Preserve temperature 0, max_tokens 512, strict parsing, 64 KiB envelope bound, deadline, cancellation, loopback-only URLs and no redirects/retries. Unsupported settings block the pilot instead of triggering fallback.

The following packages supersede earlier ownership only for this 8B continuation. Each chunk is at most two hours and must hand off before dependent measurement.

| Package | Exclusive write scope | Acceptance / dependency |
| --- | --- | --- |
| Runtime worker (Luna) | Isolated external Python environment and task-owned process; new `docs/test/booyah-50/runtime-8b.md`, new `docs/test/booyah-50/evidence/pilot-8b.json` | Pin actual vLLM/dependencies, inspect supported flags/schema/template, serve only loopback alias, document readiness, GPU/context/memory and pilot outcomes; stop honestly on installation/kernel/8 GiB fit failure. No application dependency or driver change. |
| Adapter/config worker | New `src/lib/ai/note-normalization/runtime-config.ts`; `src/lib/ai/note-normalization/normalize.ts`; `src/tests/note-normalization.test.mjs`; `src/tests/note-normalization-runtime.test.mjs` | After runtime API handoff, change internal selection/request fields only. Injected-request tests assert exact 8B alias, thinking disabled, selected schema, unchanged prompt/limits and privacy payload. Existing malformed-output, grounding, deadline, cancellation, loopback and fallback tests still pass. |
| Evaluator/provenance worker | `src/scripts/evaluate-note-normalization.mjs`; `src/tests/note-normalization-evaluation.test.mjs`; new 8B reports/verification under `docs/test/booyah-50/evidence/`; additive current-status sections in BOOYAH-50 README, UC18 sheet and evidence index | Import shared config only after before-hash capture; record configured and observed alias consistently, include config hash, and test alias/provenance wiring independently of scorer expectations. No changes to fixture, scoring, thresholds or historical 4B reports. Missing/wrong served alias blocks qualification before measured calls and is recorded separately. |
| Coordinator | Check sequencing and eventual task status; no ownership overlap during measured blocks | Run documented test/lint/typecheck/build after code changes; verify source/config is stable, runtime/pilot evidence available and measured output paths unused before authorizing the serial 120 calls. Leave all checkboxes unchanged in this planning update. |

The standalone CLI needs no code change because it already imports the adapter and accepts an explicit endpoint. The evaluator currently accepts operator-supplied `--model-sha256`, `--runtime-version`, `--hardware` and `--settings`; do not label a snapshot ID or a manifest hash as a single model-file hash. Store a named SHA-256 manifest of both AWQ weight shards, weight index, config, tokenizer and chat-template files; give any manifest hash an explicit scope and link it in the verification record. Leave unavailable legacy model-file metadata null rather than inventing it. Capture effective vLLM version, dependency pins, launch flags, quantization/backend, context/KV-cache/memory settings, device usage and cold/warm policy. `/v1/models` proves an alias response, not which weights were loaded; tie process arguments and file manifests to the same run.

After code changes run the focused adapter/runtime/evaluator/fixture/shared-contract tests and documented full project checks, checking free RAM before heavy jobs. Run the real timeout probe separately. A viable pilot is excluded from measurement and is not a quality pass. Freeze settings and source, then run fidelity 40, ambiguity 40 and latency 40 in order with no retries or dropped attempts, saving distinct `*-8b.json` files and before/after hashes. Report nonzero exit results as failures and keep them. No model improvement, N12 pass, human N09/N10/N11 acceptance or integrated N08/T08 claim follows from installation or a successful pilot. If hardware or compatibility blocks the experiment, preserve its diagnostics and keep 4.8 open; there is no authority for another model/service or threshold/oracle change.


## User-requested retirement of local-model experiments — 13 December 2026

The user requested cleanup of the Qwen4B/8B and OpenJev work and removal of unnecessary tests. Remove obsolete experiment runners/tests, candidate-classification modules and evidence-record parsing from the working source tree. Preserve their exact sources in the [retirement snapshot](../../../docs/test/booyah-50/evidence/archive-index.md#docs-test-booyah-50-evidence-source-snapshots-readme-md) and retain all historical measured results.

The public adapter contract, current public-draft runtime behavior, context/instruction safeguards, independent reference fixture, scoring functions and thresholds remain unchanged. Retained transport tests use explicit public-wire responses rather than generating responses through the retired candidate catalog. Semantic safeguards previously tested only through the evidence-record parser are checked through the active public parser. The separate experiment npm command is removed. No replacement model or pipeline is selected or implemented by this cleanup; task 4.8 and human/integrated acceptance remain open.


## Frozen-checkpoint GLiNER pipeline — authorized 13 December 2026

Use GLiNER2.5 Multi as a local, frozen-weight span/attribute extractor. Pin the model revision, library/runtime versions and model-file hashes. No training, fine-tuning, teacher generation, external model API, translation or retrieval is involved. Natural-language schema descriptions are fixed development configuration, not learned weights or benchmark answers. No served-Qwen prompt or reference labels are forwarded to GLiNER.

Implement an isolated Python model service under `src/ai/gliner/` with a standard-library loopback HTTP server. `POST /normalize` accepts exactly `{noteText: string}` and returns `{draft: {facts, uncertainty}, diagnostics: object}`; a failed mapping returns `{draft: null, diagnostics: {rejectReason: ...}}` with HTTP200. Transport/service failures use non-2xx. `GET /health` reports actual loaded checkpoint/revision, configuration digest and device. Diagnostic span/attribute scores are uncalibrated and private; no public confidence claim is added.

Model output proposes whole delivery observation spans for the four existing fields, non-delivery/instruction spans and per-span stated/qualified/unresolved attributes. Offsets are checked against the original sanitized input and converted without normalizing or rewriting source text. Do not hard-split every comma or assume fragments are independent. Deterministic guards retain owning qualifiers, attribution, negation and adjacent conflict where recoverable; reject unresolved context instead of inventing it. A question about an unstated condition maps only to ambiguity; a qualified observation maps to fact plus ambiguity. Absence of a model detection is not proof that the source lacks information: preserve omissions in scoring and do not present missing flags as model-completeness proof. Detectable selected instruction text invalidates the response, rather than silently salvaging incorrect evidence. Separate ordinary delivery observations may still be selected. Rules are general linguistic/context rules, never reference-case IDs, expected labels or whole-note lookup tables.

The typed adapter under `src/lib/ai/gliner/` maps service output to the unchanged NormalizationResult, reusing the existing public draft validator. Enforce loopback-only endpoint, exact source snapshot, identity privacy, a64KiB response bound, 20-second whole-note deadline, caller cancellation, controlled failures, review-only visibility and no publication/storage mutation. Keep `src/lib/ai/note-normalization/index.ts` and its public exports unchanged. Cancellation stops delivery of a result even if synchronous model work cannot be interrupted inside the Python service.

The separate evaluator imports the unchanged scoreCase/scoreSuite/scoreLatencyAttempts functions and fixture. Declare eight new synthetic development notes and rubric before inference. At most four separately recorded compatibility requests precede the eight-note development block. After fixing only concrete implementation defects and completing software checks, freeze one candidate for fidelity40, ambiguity40 and latency40, serially, one attempt per note, no retries. Development quality failures are evidence and do not by themselves bar a declared same-reference diagnostic comparison; designated instruction exposure or source/publication/visibility/fallback/provenance violation stops immediately and retains the failing attempt. A quality failure never becomes a PASS by shortening the denominator. No further candidate tuning after opening the frozen reference results.

Measure end-to-end timing from before HTTP request construction through validation, with service time also recorded privately. Log exact actual service request and bounded response bytes, runtime identity, schema/configuration, source hashes, outcomes, all attempts and finish/error reasons. Encoder inference has no autoregressive completion tokens/finish_reason; mark those metrics not applicable instead of inventing them. Successful-draft p95 is separate from completed-draft N12 accounting. Track model/cache/runtime artifacts outside Git and raw experiment output under ignored `artifacts/`; keep only code, meaningful tests, compact manifest/aggregate records and report in Git. Do not restore the retired experiment dump tree.

Ownership: orchestrator owns these planning artifacts, model environment/setup, pre-registration, execution and final synthesis; Worker G owns `src/ai/gliner/` Python implementation/tests and README; Worker E owns `src/lib/ai/gliner/`, `src/scripts/evaluate-gliner-normalization.mjs` and corresponding `src/tests/*gliner*.test.mjs`; an independent worker reviews the integrated implementation and measured artifacts. Workers do not alter each other's files or the old scorer/reference. All delegates append factual entries to PA5/Yelgsef.md under the shared flock, with no orchestrator log entry. Task4.8 remains open unless actual existing qualification gates pass; human acceptance stays pending.

## OpenRouter Gemma 4 31B experiment and optimization — authorized 13 December 2026

Per user instructions on 2026-12-13, `src/lib/ai/note-normalization/runtime-config.ts` targets `https://openrouter.ai/api/v1/chat/completions` with primary alias `google/gemma-4-31b-it:free`, fallback alias `google/gemma-4-31b-it:floor`, `temperature: 0`, `maxTokens: 512`, `reasoning: { enabled: false }`, and `providerRouting: { require_parameters: true }` (applied on `:floor` only, because `:free` returned HTTP 404 when `require_parameters: true` was set). `OPENROUTER_API_KEY` is read from `options.apiKey` or process environment (loaded from ignored `src/.env`) and attached only as a Bearer header for the exact OpenRouter endpoint; arbitrary remote hosts remain rejected and loopback HTTP `/v1/chat/completions` continues to work without authorization headers or fallback.

Because `:free` does not guarantee `structured_outputs` (`json_schema`) and is frequently rate-limited (HTTP 429), `normalize.ts` permits a single OpenRouter-only fallback from `:free` to `:floor` (with `provider: { require_parameters: true }`) inside the same 20-second whole-note deadline when `:free` returns HTTP `429`, `502`, `503` or `504` (gateway errors added with user approval on 2026-12-14) or fails response validation (`INVALID_RESPONSE`). Other HTTP errors (e.g., 500) and all loopback endpoints remain single-attempt without fallback. The evaluator still issues each note once serially (`retryCount: 0`), records end-to-end monotonic latency including any `:free` -> `:floor` fallback, preserves all non-completions, and keeps the reference fixture frozen.

Prompt refinements in `src/lib/ai/note-normalization/prompt.ts` remain general domain guidance only (no fixture IDs or literal benchmark answers): clarifying `entrance` (approach routes, exterior entrances/gates/doors, landmarks), `parking` (parking locations, actions, tickets/cards), and `access` (security/entry procedures, internal navigation, vehicle passage and physical accessibility constraints), and instructing uncertainty-only output when a note only expresses inability to remember/see/confirm or an unconfirmed guess. Raw evaluation reports (`artifacts/booyah50-gemma4-31b-openrouter/*-v{3,4,5}.json`) stay ignored outside Git; compact summaries are recorded in `docs/test/booyah-50/runtime.md` and `docs/ai-log/PA5/Yelgsef.md`.

Per team/user approval recorded on 2026-12-13: (1) the paid OpenRouter `:floor` fallback route is approved by the team (while offline/mock demo workflows remain preserved under N14); (2) because AI drafts always undergo dispatcher review before publication, the automated N10 `ambiguity` gate in `evaluate-note-normalization.mjs` uses `ambiguityAutomatedTargetMet` requiring `countsMatch`, `0` unsupported facts (added with requester approval on 2026-12-14), `0` non-completions, `0` invalid uncertainty, `0` instruction-payload leaks, `missingUncertaintyRate <= 0.15` (`uncertaintyRecall >= 0.85`), and `omittedFactRate <= 0.15`, while preserving `proxyPass`, `unsupportedFactCount`, and all per-case diagnostics visibly in the report. N09 (`fidelityAutomatedTargetMet`) and N12 (`completedDraftP95Ms <= 15,000 ms`) thresholds remain unchanged, and all human/integrated gates remain pending.

# BOOYAH-50 Standalone Note Normalization
Performed by: Codex design agent for Yelgsef. Reviewed by: pending. Edited by: Codex.

## Why

FR-07-1 through FR-07-3 and UC18 need a reproducible standalone AI adapter before F06 integration. BOOYAH-50 supplies typed preparation outcomes, actual local inference evidence and independent synthetic evaluation without changing publication or storage.

## What Changes

- Implement a TypeScript adapter returning a source-grounded private structured draft with uncertainty, or a controlled error retaining the raw note and manual fallback.
- Preserve the approved Qwen3-4B-Instruct-2507 Q4_K_M / llama-server baseline and its failed measurements. Following explicit user approval recorded on 2026-12-13, run the bounded cached Qwen3-8B-AWQ / isolated vLLM experiment; retain the 20-second end-to-end deadline and caller cancellation.
- Add a standalone runner, independent Vietnamese reference fixtures, evaluation reports and at least ten UC18 cases for T07, plus reproduction and handoff instructions.
- Separate automated evidence from pending N09 dual-reviewer scoring, N10 human reference flags, N11 counterbalanced human study, N08 integrated manual availability, Khánh review/reproduction and Hải T08 manual flows.
- In scope: preparation only, runtime response validation, source-as-data handling, synthetic tests and real inference measurement. Out of scope: F06 hookup, routes/UI, authentication changes, database/schema/migrations, publication, models/runtimes beyond the three explicitly scoped local experiments, paid services and revised business requirements.

## Capabilities

### New Capabilities

- `note-normalization`: standalone implementation contract for the existing FR07 preparation behavior and its evidence boundary.

### Modified Capabilities

None. The existing guide-use-case-package remains the historical prototype specification; shared-data-contract examples retain version 0.1.1 and their semantic labels.

## Impact

The user additionally approved a bounded local experiment with `openjev/OpenJev-Flash-9B-GGUF`, specifically `OpenJev-Flash-9B-Q4_K_M.gguf`, in the current session. This adds a third explicitly scoped model/runtime experiment to the earlier 4B and 8B configurations; it does not authorize changing the public feature requirements, oracle or acceptance thresholds. Preserve all earlier failed measurements and incomplete diagnostic results. Runtime readiness, typed-decision integration and Vietnamese quality remain to be measured.

New modules under `src/lib/ai/note-normalization`, dedicated scripts/tests and `docs/test/booyah-50`; no production dependencies are required by this design. The exported contract is a future F06 integration input, not a persisted schema. BOOYAH-47 storage approval remains separate.

Sources: [Vision FR07 and N08-N12](../../../docs/requirements/VisionDocument.md), [UC18](../../../docs/analysis-and-design/use-cases/UC-F06-F07-Guides.md), [shared fixture handoff](../../../docs/test/pa5-fixtures/README.md), [shared change](../pa5-shared-data-contract/design.md). The PA5 handout was unavailable in the inspected checkout, including ignored PDF/document/archive paths. Course-specific acceptance beyond available sources must be confirmed from the handout when supplied.

The delegated brief reports BOOYAH-50 In Progress, due 14 December, with Trung owning the adapter. It also reports the historical Kiệt branch and commit 98f5527 unavailable after fetch; no historical 46-note result is reused or claimed. These ticket/history statements are supplied context, not newly verified remote evidence.

The [approved 8B experiment](../../../docs/test/booyah-50/evidence/archive-index.md#docs-test-booyah-50-next-model-experiment-proposal-md) changes internal inference configuration only. Runtime feasibility and qualification are pending; approval does not close task 4.8 or human/F06 acceptance gates.


## Authorized GLiNER zero-shot implementation and evaluation — 13 December 2026

The user explicitly requested implementation and evaluation of the proposed non-generative pipeline without training or fine-tuning. Add a bounded local experiment using the existing `fastino/gliner2.5-multi-v1` checkpoint, revision `7b005274e82da37dcf1f5fd9d6a2ef413c6a004c`, plus deterministic context checks and public-contract mapping. This permission supersedes the earlier three-model experiment limit for this named checkpoint only. Keep the existing Qwen adapter available as the measured baseline; do not replace application integration, add database models or change requirements, references, scorer or thresholds. Only delegated workers record their actual AI-use log entries, as requested by the user.

## Authorized OpenRouter Gemma 4 31B experiment — 13 December 2026

Following user instructions on 2026-12-13, extend BOOYAH-50 standalone adapter/evaluation scope to include a bounded remote-API experiment via OpenRouter (`https://openrouter.ai/api/v1/chat/completions`) targeting `google/gemma-4-31b-it:free` with a single OpenRouter-only fallback to `google/gemma-4-31b-it:floor` inside the same 20-second whole-note deadline, while keeping loopback HTTP `/v1/chat/completions` supported without remote fallback or authorization headers. This supersedes the loopback-only experiment restriction for this named OpenRouter adapter configuration only. On 2026-12-13 the user reported team approval for the paid OpenRouter `:floor` fallback route (Vision N12/N14; offline/mock demo mode remains preserved) and approved revising the automated N10 `ambiguity` gate to `<= 15%` missing uncertainty and `<= 15%` omitted facts (with `0` non-completions, `0` invalid uncertainty, and `0` instruction-payload leakage, while keeping `proxyPass` and `unsupportedFactCount` visibly reported and retaining dispatcher review before publication). Public storage/publication boundaries, frozen reference fixtures, N09 (`<= 10%` omission, `0` unsupported) and N12 (`<= 15s` p95) targets remain unchanged. All prior failed local and OpenRouter (`26B`, initial `31B` 404/`v2`/`v3`) reports remain retained outside Git.

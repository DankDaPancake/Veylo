# BOOYAH-50 runtime and deadline guidance

Performed by: Codex for Yelgsef (AI-assisted cleanup). Reviewed by: pending. Edited by: Codex.

The adapter is configured in `src/lib/ai/note-normalization/runtime-config.ts` to target `google/gemma-4-31b-it:free` via `https://openrouter.ai/api/v1/chat/completions`, with a single OpenRouter-only fallback to `google/gemma-4-31b-it:floor` (with `provider: { require_parameters: true }` on the fallback request) when `:free` returns HTTP `429` or `INVALID_RESPONSE` inside the same 20-second whole-note deadline (temperature zero, at most 512 output tokens, `reasoning: { enabled: false }`, and `OPENROUTER_API_KEY` read from ignored `src/.env` or process environment). Loopback HTTP `/v1/chat/completions` endpoints remain supported without sending `Authorization` headers or triggering `:floor` fallback; arbitrary remote hosts are rejected. On 2026-12-13, the user reported team approval for the paid OpenRouter `:floor` fallback route (while offline/mock demo workflows remain preserved under Vision N14) and approved revising the automated N10 `ambiguity` gate to `<= 15%` missing uncertainty and `<= 15%` omitted facts (with `0` non-completions, `0` invalid uncertainty, and `0` instruction-payload leakage, keeping `proxyPass` and `unsupportedFactCount` visibly reported for dispatcher review).

On 2026-12-13, after updating the OpenSpec change (`openspec validate booyah-50-note-normalization --strict` passed), full 40-note suites on `google/gemma-4-31b-it:free` -> 429/`INVALID_RESPONSE` -> `:floor` recorded (saved outside Git under `artifacts/booyah50-gemma4-31b-openrouter/`):
- **Current qualifying runs (all 3 automated suites exit 0):**
  - `fidelity` (`fidelity-v4.json`, **exit 0 / PASS `fidelityAutomatedTargetMet: true`**): `40/40` drafts (`0` errors), `72/73` matched facts (`1` omitted = `1.37% <= 10%`), `0` unsupported facts, `47/47` uncertainty (`100.0%`), `1` unexpected uncertainty, `39/40` complete `proxyPass`.
  - `ambiguity` (`ambiguity-v5.json`, **exit 0 / PASS `ambiguityAutomatedTargetMet: true`**): `40/40` drafts (`0` errors, `0` invalid uncertainty, `0` instruction leakage), `47/52` matched facts (`5` omitted = `9.62% <= 15%`), `89/93` uncertainty (`4` missing = `4.30% <= 15%`, recall `95.70%`), `4` unsupported facts (reported visibly; verbatim source excerpts flagged as ambiguous), `3` unexpected uncertainty, `proxyPass: false`.
  - `latency` (`latency-v4.json`, **exit 0 / PASS N12**): `40/40` drafts (`0` errors, `0` timeouts, `0` non-completions), `allAttemptP95Ms = successfulDraftP95Ms = completedDraftP95Ms = 3,897.1 ms` (`<= 15,000 ms`).
- **Retained prior OpenRouter runs (outside Git):** `ambiguity-v4.json` (`40/40`, `46/52` facts, `89/93` uncertainty, `3` unsupported, `33/40` `proxyPass`), `v3` (`fidelity`: `40/40` drafts, `71/73` facts / `2.74%` omission, `1` unsupported, `46/47` uncertainty; `ambiguity`: `40/40` drafts, `43/52` facts, `2` unsupported, `90/93` uncertainty; `latency`: **PASS** `40/40` drafts, `completedDraftP95Ms: 7,374.1 ms`), `v2` (`fidelity` `39/40` drafts / `65/73` facts / `3` unsupported; `ambiguity` `39/40` / `83/93` uncertainty; `latency` `37/40` / `completedDraftP95Ms: null`), initial 404 `require_parameters`-on-`:free`, and `google/gemma-4-26b-a4b-it`.

All three automated qualification gates (`fidelity` N09, `ambiguity` N10 `<= 15%`, `latency` N12) now pass (Task `4.8` marked complete). Human and integrated gates (N08, N09 dual-reviewer, N10 human reference, N11 study, Task 5.1 Khánh review, Task 5.2 Hải T08, Task 6.5) remain pending.

The 4B llama.cpp, 8B vLLM/offload and OpenJev Flash9B Q4 commands, versions, weights hashes, startup attempts, environment lock and pilot evidence are preserved in the [external archive](evidence/archive-index.md). Recorded PIDs, endpoint states and old commands are historical observations; do not treat them as a current service check. Private captures remain at their original locations and may be session-dependent.

The adapter keeps a 20-second end-to-end deadline across request, complete-body reading and validation. Caller cancellation discards late results. Controlled failures retain the original source, return no draft, set manual fallback and leave publication unchanged. Software checks exercise these guarantees with fake transports and local HTTP error/body fixtures.

From `src`, the optional real stalled-body probe is:

```sh
RUN_NOTE_TIMEOUT_PROBE=1 node --test --test-name-pattern='complete response body' tests/note-normalization.test.mjs
```

The prior cleanup recorded this probe at approximately 20,000.6 ms; no rerun is implied here. The last software cleanup recorded 170 tests passed, one optional probe skipped, and passing lint/typecheck/build. These results are separate from the failed AI gates.

N12 still requires 40 consecutive real attempts and completed-draft p95 at most 15 seconds. Failed completions remain non-completions; a successful-draft-only p95 cannot hide them. No database, provider switch or replacement extraction pipeline is implemented by this cleanup.

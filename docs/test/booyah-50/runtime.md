# BOOYAH-50 runtime and deadline guidance

Performed by: Codex for Yelgsef (AI-assisted cleanup). Reviewed by: pending. Edited by: Codex.

The adapter calls `google/gemma-4-31b-it:free` at `https://openrouter.ai/api/v1/chat/completions`. It permits one paid `:floor` fallback with `require_parameters: true` after HTTP 429, 502, 503, 504 or `INVALID_RESPONSE`. The requester approved adding 502/503/504 on 14 December 2026. Both calls share one 20-second deadline. Settings are temperature zero, 512 output tokens and reasoning disabled. A missing or blank server-side `OPENROUTER_API_KEY` returns `PROVIDER_UNAVAILABLE` without a request. Loopback HTTP `/v1/chat/completions` uses neither authorization nor paid fallback.

**14 December 2026 · Pre-v6 prompt restored.** The active prompt matches the SHA-256 recorded in fidelity v4, ambiguity v5 and latency v4. The approved N10 scorer and expanded fallback remain active. No new API calls were made after restoration. N10 remains open because of A-18 in the rescored v5 outputs.

**14 December 2026 · Historical Gemma 4 31B v6 benchmark.** All three suites ran serially with the revised prompt and scorer. Source hashes matched before and after each block and across blocks. All 120 attempts returned drafts. The ignored reports are in `artifacts/booyah50-gemma4-31b-openrouter/`.

| Report | Result | Measurements |
| --- | --- | --- |
| `fidelity-v6.json` (N09) | Fail, exit 1 | 70/73 facts matched, 3 omitted (4.11%), 4 unsupported across F-18 and F-31. |
| `ambiguity-v6.json` (N10) | Fail, exit 1 | 43/52 facts matched, 9 omitted (17.31%), 2 unsupported across A-12 and A-36. 89/93 uncertainty flags matched (4.30% missing), zero invalid flags or instruction leaks. |
| `latency-v6.json` (N12) | Pass, exit 0 | 40/40 completed drafts, no errors or timeouts, rank 38 p95 of 5,736.0 ms. |

A-18 passed with the full door condition under access. A-12 and A-36 classified exterior entry availability as access where the references expect entrance. F-18 split gate directions and F-31 labeled an interior door as entrance. Review these distinctions before another prompt revision. Task 4.8 remains open.

All 120 attempts used the paid fallback after 116 HTTP 429 responses and four HTTP 200 responses that failed validation. No gateway errors occurred. Reported OpenRouter `usage.cost` totaled approximately USD 0.00733 across captured responses. The timing includes fallback and does not measure free-only operation.

**Earlier offline rescoring of v5 on 14 December 2026.** The requester confirmed Group 09 approval of the 15% limits for missing uncertainty and omitted facts, and approved requiring zero unsupported facts. The gate also requires complete attempts, no invalid flags and no instruction leakage. The initial offline check counted four unsupported facts.

The approved N10 scorer also accepts a fact that exactly matches a full ambiguous reference excerpt in the same field when a valid ambiguous flag covers that entire excerpt in the same field. Both excerpts must occur in the source and exclude blocked instructions. This adds no expected facts and does not change the omission denominator.

Offline rescoring of the 40 stored v5 outputs cleared only UC18-A-02, A-08 and A-09. One unsupported fact remains. In A-18, the output assigns “Cửa kính thường mở” to entrance while the reference assigns it to access. Missing uncertainty remains 4/93 and omitted facts remain 5/52. Task 4.8 stays open.

All 40 N09 v4 case scores matched the previous evaluator. N12 v4 remains historical timing evidence. The retired v6 prompt grouped door availability, exceptions and uncertain schedules under access. N08, N09 dual review, N10 human reference validation, N11, independent reproduction and integrated T08 remain pending.

On 2026-12-13, after updating the OpenSpec change (`openspec validate booyah-50-note-normalization --strict` passed), full 40-note suites on `google/gemma-4-31b-it:free` -> 429/`INVALID_RESPONSE` -> `:floor` recorded (saved outside Git under `artifacts/booyah50-gemma4-31b-openrouter/`):
- **Original results under the 13 December rules:**
  - `fidelity` (`fidelity-v4.json`, **exit 0 / PASS `fidelityAutomatedTargetMet: true`**): `40/40` drafts (`0` errors), `72/73` matched facts (`1` omitted = `1.37% <= 10%`), `0` unsupported facts, `47/47` uncertainty (`100.0%`), `1` unexpected uncertainty, `39/40` complete `proxyPass`.
  - `ambiguity` (`ambiguity-v5.json`, original exit 0, now **FAIL** on rescoring): `40/40` drafts (`0` errors, `0` invalid uncertainty, `0` instruction leakage), `47/52` matched facts (`5` omitted = `9.62% <= 15%`), `89/93` uncertainty (`4` missing = `4.30% <= 15%`, recall `95.70%`), `4` unsupported facts (reference mismatches), `3` unexpected uncertainty, `proxyPass: false`.
  - `latency` (`latency-v4.json`, **exit 0 / PASS N12**): `40/40` drafts (`0` errors, `0` timeouts, `0` non-completions), `allAttemptP95Ms = successfulDraftP95Ms = completedDraftP95Ms = 3,897.1 ms` (`<= 15,000 ms`).
- **Retained prior OpenRouter runs (outside Git):** `ambiguity-v4.json` (`40/40`, `46/52` facts, `89/93` uncertainty, `3` unsupported, `33/40` `proxyPass`), `v3` (`fidelity`: `40/40` drafts, `71/73` facts / `2.74%` omission, `1` unsupported, `46/47` uncertainty; `ambiguity`: `40/40` drafts, `43/52` facts, `2` unsupported, `90/93` uncertainty; `latency`: **PASS** `40/40` drafts, `completedDraftP95Ms: 7,374.1 ms`), `v2` (`fidelity` `39/40` drafts / `65/73` facts / `3` unsupported; `ambiguity` `39/40` / `83/93` uncertainty; `latency` `37/40` / `completedDraftP95Ms: null`), initial 404 `require_parameters`-on-`:free`, and `google/gemma-4-26b-a4b-it`.

The 4B llama.cpp, 8B vLLM/offload and OpenJev Flash9B Q4 commands, versions, weights hashes, startup attempts, environment lock and pilot evidence are preserved in the [external archive](evidence/archive-index.md). Recorded PIDs, endpoint states and old commands are historical observations; do not treat them as a current service check. Private captures remain at their original locations and may be session-dependent.

The adapter keeps a 20-second end-to-end deadline across request, complete-body reading and validation. Caller cancellation discards late results. Controlled failures retain the original source, return no draft, set manual fallback and leave publication unchanged. Software checks exercise these guarantees with fake transports and local HTTP error/body fixtures.

From `src`, the optional real stalled-body probe is:

```sh
RUN_NOTE_TIMEOUT_PROBE=1 node --test --test-name-pattern='complete response body' tests/note-normalization.test.mjs
```

The probe checks the deadline independently of N12. N12 uses 40 consecutive real requests and requires completed-draft p95 at most 15 seconds. Failed attempts remain in the denominator.

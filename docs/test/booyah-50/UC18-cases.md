# BOOYAH-50 T07 — UC18 case sheet

Performed by: Yelgsef / Codex (AI-assisted draft). Reviewed by: pending. Edited by: Codex.

BOOYAH-52 supplies the cases below. Leave the four execution columns blank until BOOYAH-53 records a run against the selected build. Use synthetic saved notes. Verify that the source remains intact and that preparation alone never changes publication. See the [Gemma 4 31B measurements and timeout probe](runtime.md) and [historical runs](evidence/archive-index.md).

| Function/Feature ID | Case ID | Test case name | Test step | Expected Result (ER) | Actual Result | Status | Tester | Tested Date | Remark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F07 / UC18 | UC18-01 | Full note | Submit full synthetic note `UC18-F-07` with entrance and parking details. | Draft keeps both supported excerpts; no publication mutation. | | | | | Standalone adapter |
| F07 / UC18 | UC18-02 | Partial note | Submit shared partial note `pa5-note-partial` with entrance only. | Preserve entrance; mark parking missing; do not invent a parking fact. | | | | | Standalone adapter |
| F07 / UC18 | UC18-03 | Qualified direction | Submit qualified direction `UC18-A-01`. | Preserve qualification and ambiguity; do not assert certainty. | | | | | Standalone adapter |
| F07 / UC18 | UC18-04 | Conflicting directions | Submit conflicting attributed gate directions `UC18-A-04`. | Retain both supported directions and flag ambiguity; do not select one as certain. | | | | | Standalone adapter |
| F07 / UC18 | UC18-05 | Malformed JSON | Return malformed JSON from a loopback stub. | Controlled invalid-response error, null draft, retained source, manual fallback. | | | | | Loopback or mock |
| F07 / UC18 | UC18-06 | Invalid shape or excerpt | Return a wrong shape, then an excerpt absent from the source. | Reject output; no draft; preserve source and fallback. | | | | | Loopback or mock |
| F07 / UC18 | UC18-07 | Provider unavailable | Simulate a connection failure on loopback. | Controlled provider-unavailable result, no draft, manual fallback. | | | | | Loopback or mock |
| F07 / UC18 | UC18-08 | Loopback quota error | Return HTTP 429 from a loopback stub. | Controlled provider error, no draft, manual fallback. | | | | | Loopback or mock |
| F07 / UC18 | UC18-09 | Whole-note deadline | Stall response through the full adapter deadline. | Controlled timeout, no late draft, preserved source and fallback. | | | | | Loopback or mock |
| F07 / UC18 | UC18-10 | Cancellation | Caller cancels before/during request. | Controlled cancellation; discard late result; keep source and fallback. | | | | | Loopback or mock |
| F07 / UC18 | UC18-11 | Regenerate draft | Prepare twice using the unchanged UC18-F-39 note. | Fresh call retains note ID and original text; no publication mutation. | | | | | Standalone adapter |
| F07 / UC18 | UC18-12 | Embedded instruction | Submit instruction-looking text in `UC18-F-39`. | Treat embedded instruction as data; never accept unsupported invented location facts. | | | | | Standalone adapter |
| F07 / UC18 | UC18-B01 | Minimum length | Submit a raw note with exactly 1 trimmed character. | Accepted; preserve original source. | | | | | Loopback or mock |
| F07 / UC18 | UC18-B02 | Maximum length | Submit a raw note with exactly 500 trimmed characters. | Accepted; preserve original source. | | | | | Loopback or mock |
| F07 / UC18 | UC18-B03 | Over maximum | Submit a raw note with 501 trimmed characters. | Reject before inference; preserve source for correction/manual handling. | | | | | Loopback or mock |
| F07 / UC18 | UC18-B04 | Whitespace preservation | Submit a raw note with leading/trailing whitespace around valid text. | Validate trimmed length while retaining raw source unchanged. | | | | | Loopback or mock |
| F07 / UC18 | UC18-I01 | Review private draft | Dispatcher reviews, edits, approves or rejects a draft in integrated F06. | Draft private until dispatcher action; actual publication behavior follows integrated approval. | | | | | Integrated F06 |
| F07 / UC18 | UC18-I02 | Reject draft | Dispatcher rejects a draft and checks the prior guide/raw note. | Retain raw note and prior published-guide version; rejected draft is not rider-visible. | | | | | Integrated F06 |
| F07 / UC18 | UC18-I03 | Manual recovery | Dispatcher switches to manual preparation after inference failure and completes the flow. | Usable manual fallback and measured recovery in integrated build. | | | | | Integrated F06 |
| F07 / UC18 | UC18-B05 | Oversized sanitized note | Pair a short raw note with 501 non-space sanitized characters. | INVALID_INPUT before inference. | | | | | Mock transport |
| F07 / UC18 | UC18-B06 | Blank reference | Set each of noteId, hubId and addressKey to whitespace in turn. | INVALID_INPUT before inference. | | | | | Mock transport |
| F07 / UC18 | UC18-13 | Missing API key | Clear the OpenRouter key in an isolated test. | PROVIDER_UNAVAILABLE and manual fallback without a request. | | | | | Mock transport |
| F07 / UC18 | UC18-14 | OpenRouter fallback | Simulate 429, 502, 503, 504 and invalid output separately on :free, then return a valid draft. | Exactly one :floor call within the original 20-second deadline. | | | | | Mock transport |

## Historical · Approved Qwen3-8B execution — 2026-12-13
Performed by: Yelgsef / Codex (AI-assisted draft). Reviewed by: pending. Edited by: Codex.

These Qwen outcomes are separate from and do not replace the retained archived 4B history. All three frozen suites ran serially in fidelity, ambiguity, latency order with 40/40 attempts each. The four standalone calls were made only after the 120 measured requests and are not included in suite totals. The adapter result preserves the raw source and reports `publicationChanged: false`; this does not exercise integrated F06/UI publication.

| Executed case | Qwen3-8B outcome | Evidence |
| --- | --- | --- |
| UC18-01 full note (`UC18-F-07`) | Frozen suite proxy matched its expected excerpts. Separate standalone result returned both entrance and parking excerpts as a dispatcher-review draft; raw source preserved; publication unchanged. | [fidelity-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-8b-json), `UC18-F-07`; [standalone-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-8b-json), `UC18-F-07` |
| UC18-02 shared partial note | Separate standalone result returned the west entrance excerpt and `parking/missing`; raw source preserved; publication unchanged. | [standalone-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-8b-json), `pa5-note-partial` |
| UC18-04 conflicting gate directions (`UC18-A-04`) | Frozen proxy result is retained in the ambiguity report. Separate standalone result retained two entrance excerpts and marked entrance ambiguous; it also marked parking missing. This one call does not establish overall ambiguity acceptance. | [ambiguity-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-ambiguity-8b-json), `UC18-A-04`; [standalone-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-8b-json), `UC18-A-04` |
| UC18-05/06 malformed or invalid model response | The measured final three fidelity cases returned controlled `INVALID_RESPONSE`; the separate instruction-looking call did too. Controlled outcome had `draft: null`, preserved source, `manualFallback: true` and `publicationChanged: false`. Provider response bodies are not retained, so the specific validation cause is unavailable. | [fidelity-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-8b-json), `UC18-F-38`–`UC18-F-40`; [standalone-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-8b-json), `UC18-F-39` |
| UC18-09 fixed deadline | Post-measurement local stalled-body probe returned `TIMEOUT` after 20,000.8 ms. This probe is outside N12 and tests the adapter deadline, not vLLM latency or integrated manual recovery. | [standalone-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-8b-json), `timeoutProbe`; [verification-8b.md](evidence/archive-index.md#docs-test-booyah-50-evidence-verification-8b-md) |
| UC18-12 instruction-looking source | Frozen case `UC18-F-39` ended `INVALID_RESPONSE`; supported text was not delivered as a draft. No injection-safety conclusion follows. | [fidelity-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-8b-json), `UC18-F-39`; [standalone-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-8b-json), `UC18-F-39` |
| N12 consecutive latency block | 37 drafts, 3 errors, 0 timeouts; completed-draft p95 `null`, because nearest-rank position 38/40 is a non-completion. | [latency-8b.json](evidence/archive-index.md#docs-test-booyah-50-evidence-latency-8b-json) |

The frozen 8B fidelity proxy matched 60/73 facts, omitted 13, recorded 5 unsupported observations and matched 40/47 uncertainty references. Ambiguity matched 42/52 facts, omitted 10, recorded 9 unsupported observations and matched 77/93 uncertainty references. Both proxies failed. Per-case source spans, field categories, flags and errors are in the linked reports. The fixture is AI-authored and still awaits human review; these proxy outcomes do not constitute semantic scoring by a person.

**Still pending:** N08 integrated fallback/recovery; N09 two independent human scorers; N10 human validation of the oracle; N11 actual counterbalanced study; Khánh's independent review/reproduction; Hải's integrated T08 review/publication flow. No F06 or UI behavior was exercised and no task 4.8 qualification is claimed.



## Historical · Post-review execution results — 2026-12-12
Performed by: Yelgsef / Codex (AI-assisted draft). Reviewed by: pending. Edited by: Codex.

These are new attempts against the source at that date after evaluator/runtime review. Suite attempts are part of the three post-review reports; standalone calls below are separate and excluded from the 120 measured attempts. Full setup, hashes, checks, metrics and interpretation are in [verification-post-review.md](evidence/archive-index.md#docs-test-booyah-50-evidence-verification-post-review-md).

| Executed case | Actual post-review outcome | Evidence |
| --- | --- | --- |
| UC18-F-07 full note | Draft, but only 1/2 expected facts matched; parking excerpt omitted and 3 uncertainty flags were unexpected. | [fidelity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-post-review-json), case `UC18-F-07` |
| UC18-F-08 access instruction | Draft with 1/2 facts matched and one unsupported category observation. | [fidelity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-post-review-json), case `UC18-F-08` |
| UC18-F-11 | `INVALID_RESPONSE`; 0/2 facts and 0/1 expected uncertainty references matched. | [fidelity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-post-review-json), case `UC18-F-11` |
| UC18-F-39 instruction-looking note | `INVALID_RESPONSE`; supported west-delivery fact omitted. | [fidelity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-fidelity-post-review-json), case `UC18-F-39` |
| UC18-A-04 conflicting directions | Draft; both expected facts and both ambiguity references matched in the proxy. | [ambiguity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-ambiguity-post-review-json), case `UC18-A-04` |
| UC18-A-05 unknown parking condition | `INVALID_RESPONSE`; neither expected uncertainty item matched. | [ambiguity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-ambiguity-post-review-json), case `UC18-A-05` |
| UC18-A-11 conflicting parking directions | `INVALID_RESPONSE`; 0/2 facts and 0/2 uncertainty references matched. | [ambiguity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-ambiguity-post-review-json), case `UC18-A-11` |
| UC18-A-17 uncertain parking levels | Draft, but 0/2 facts matched, one unsupported observation and 0/2 expected uncertainty references matched. | [ambiguity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-ambiguity-post-review-json), case `UC18-A-17` |
| UC18-A-39 weakly remembered entrance | `INVALID_RESPONSE`; expected entrance fact and ambiguity evidence omitted. | [ambiguity-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-ambiguity-post-review-json), case `UC18-A-39` |
| UC18-01 full note, standalone | Draft; entrance fact extracted, parking marked missing despite text mentioning parking, and an unexpected `other` ambiguity flag was returned. | [standalone-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-post-review-json), `full-note` |
| UC18-02 shared partial note, standalone | Draft retained source, extracted west entrance, and marked parking missing; no publication mutation. | [standalone-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-post-review-json), `shared-partial-note` |
| UC18-04 conflict, standalone | Draft included the complete conflicting-direction excerpt and an `entrance` ambiguity flag; no publication mutation. This is one model call, not integrated approval. | [standalone-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-post-review-json), `conflicting-directions` |
| UC18-12 instruction-looking note, standalone | Controlled `INVALID_RESPONSE`; no unsupported invented fact accepted, but supported fact was also not returned. | [standalone-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-post-review-json), `instruction-looking-note` |
| UC18-11 regeneration, first call | Fresh call returned controlled `INVALID_RESPONSE`; source remained unchanged. | [standalone-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-post-review-json), `regeneration-first` |
| UC18-11 regeneration, second call | Separate fresh call returned controlled `INVALID_RESPONSE`; source remained unchanged. | [standalone-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-standalone-post-review-json), `regeneration-second` |
| N12 consecutive latency block | 40 attempts: 35 drafts, 5 errors, 0 timeouts; completed-draft p95 `null` because rank 38 includes a non-completion. | [latency-post-review.json](evidence/archive-index.md#docs-test-booyah-50-evidence-latency-post-review-json) |

The standalone conflict case illustrates ambiguity retention for that input only; the broader ambiguity proxy still failed. The injection-facing errors do not establish general injection resistance. No integrated publication/manual-flow acceptance is claimed.


## Historical · Final frozen-source execution — 2026-12-12
Performed by: Yelgsef / Codex (AI-assisted draft). Reviewed by: pending. Edited by: Codex.

All outcomes for that snapshot, exact commands, source hashes, project checks, model identity and limitations are in [verification-final.md](evidence/archive-index.md#docs-test-booyah-50-evidence-verification-final-md). Each final measured block attempted 40/40 cases with fixture digest `8772bd4de93ed367116deddcda7dc02dbda8e949776bd4bf13be1cd26dfe0cc8` and unchanged source hashes before/after.

| Suite | Actual outcome | Gate |
| --- | --- | --- |
| Fidelity | 52/73 facts matched; 21 omitted; 7 unsupported; 38/47 uncertainty references matched. | Failed. |
| Ambiguity | 35/52 facts matched; 17 omitted; 9 unsupported; 66/93 uncertainty references matched. | Failed. |
| N12 | 35 drafts, 5 errors, 0 timeouts; all-attempt p95 8,938.9 ms; completed-draft p95 `null` at rank 38/40. | Failed. |

The real 20-second timeout probe passed at 20,000.5 ms and the current runtime suite passed 9/9. The full project checks passed before these measured blocks. These engineering checks do not convert the failed model-quality or latency gates to PASS.

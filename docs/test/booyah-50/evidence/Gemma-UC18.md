# F07 evidence for BOOYAH-53
Performed by: Gemini 4 Neon for Nguyễn Thành Trung (Yelgsef), original evaluation. Offline verification and editing by Codex for Yelgsef. Reviewed by: pending.

**Partial accessibility · standalone evidence only.** [Issue #60](https://github.com/DankDaPancake/Veylo/issues/60) requested traceability for three historical runs. The [sanitized CSV](gemma-cases.csv) contains all 120 attempts, keyed by report and case ID. It excludes payloads, private paths, credentials and provider identifiers. The [case sheet](../UC18-cases.md) remains available for separate [integrated QA](../../TestPlan.md). Do not count these rows as executed release cases.

## Results and defect disposition
Performed by: Codex, offline verification. Reviewed by: pending. Edited by: Codex.

All times below are ICT on 13 December 2026. Each suite produced 40 drafts with no publication change. Results use the current automated criteria.

| Suite and time | Expected | Observed | Result |
| --- | --- | --- | --- |
| N09 fidelity-v4, 21:37–21:39 | Omit ≤10% of facts, zero unsupported | 72/73 matched, 1.37% omitted, zero unsupported. F-38 missed a fact. | Pass |
| N10 ambiguity-v5, 21:53–21:55 | ≤15% each for omitted facts and missing flags. Zero unsupported facts, incomplete attempts, invalid flags or instruction leaks. | 47/52 facts, 89/93 flags. Rates 9.62% and 4.30%. One unsupported fact. Other zero limits met. | **Fail** |
| N12 latency-v4, 21:41–21:43 | 40 consecutive completions, p95 ≤15 s, timeout at 20 s | Rank 38 of 40 took 3,897.1 ms. Zero timeouts. | Pass |

**UC18-A-18 · Fail · Task 4.8 open.** The reference assigns both the glass door’s usual state and the intermittent locking condition to `access`. The draft assigned the usual state to `entrance`. Only 1/2 expected facts and 1/3 flags matched. Keep this as a field classification defect for BOOYAH-53. The [original run](../runtime.md) exited 0 under the earlier rule. The revised scorer permits a complete ambiguous reference with a covering same-field flag, clearing A-02, A-08 and A-09. It still rejects A-18. No labels were changed. N09 dual-human scoring and N10 human reference validation are pending.

See also the [retired v6 experiment](../runtime.md). The CSV’s strict case proxy requires complete matches without extras. A strict failure need not fail a suite with an omission allowance. Latency rows reuse F-01 through F-40 and leave quality fields blank. Failed completions would stay in the p95 denominator.

<!-- pagebreak -->

## Execution and provenance
Performed by: Gemini 4 Neon for Yelgsef, inference. Codex, rescore and source comparison. Reviewed by: pending. Edited by: Codex.

**Original environment.** The [task record](../../../ai-log/PA5/Yelgsef.md) identifies Gemini 4 Neon under Antigravity in T3 Code. No independent human tester is recorded. Node ran the standalone evaluator with synthetic Vietnamese notes. The reports do not establish the exact host OS, Node patch, provider hardware or model weights. All 120 attempts used the single OpenRouter fallback from `google/gemma-4-31b-it:free` to `:floor` after 429 or invalid output. Temperature 0, maximum 512 output tokens, reasoning disabled, required parameters on fallback, one shared 20-second deadline. No outer retries.

**Method.** The evaluator ran serially from `src`. Equivalent invocation below, with metadata options omitted. No provider calls were repeated for this handoff.

```sh
node scripts/evaluate-note-normalization.mjs --suite "$suite" \
  --endpoint https://openrouter.ai/api/v1/chat/completions \
  --output "$new_report"
```

The [frozen fixture](../../../../src/tests/fixtures/note-normalization-reference.json) has canonical SHA-256 `8772bd4de93ed367116deddcda7dc02dbda8e949776bd4bf13be1cd26dfe0cc8`. The reports recorded the same eleven file hashes before and after each block. **Execution-time Git HEAD was not recorded.** Subsequent source matches are provided for traceability.

- Both v4 runs match all eleven files in local snapshot `6239d7201a3b430d23fed6f1660c1cb779a49075`. The published v5 revision matches ten of eleven. Only the evaluator differs.
- The v5 files match [066bedf6f8b2aa2116cc4b97cc14ff8443e63e0d](https://github.com/DankDaPancake/Veylo/commit/066bedf6f8b2aa2116cc4b97cc14ff8443e63e0d). This commit followed inference. [PR #48](https://github.com/DankDaPancake/Veylo/pull/48) head `0d1bd6de4858e0e8774059af37490fdfee668828` contains the revised scorer. Its merge `56b6370815ec26d427bb173910a3aa4ae70ff48f` is a separate revision.
- On 15 December 2026 ICT at `976ddb36a438214eba7a492c900dc6a18fee590e`, Codex verified the digest and case ordering, then used [scoreSuite and scoreLatencyAttempts](../../../../src/scripts/evaluate-note-normalization.mjs) on the stored results. The scorer matches the PR head byte for byte.

Private report SHA-256 values, in CSV order, allow the owner to verify the extract.

- Fidelity `0a68fd232a79fe798fd9c633918ed01e80ffb8e8ecac97e26abc533446c1cdbe`
- Ambiguity `359482efce965e1d89294cd645c39456f97e71fb3baabdca3a34f5354cce4716`
- Latency `c5dd7ad5e1ac05881377ed9a0e2203a88409744bda5dc6517d80d480b1fbddd9`

<!-- pagebreak -->

## UC18 case crosswalk
Performed by: Codex for Yelgsef. Reviewed by: pending. Edited by: Codex.

Local [adapter](../../../../src/tests/note-normalization.test.mjs) and [runtime](../../../../src/tests/note-normalization-runtime.test.mjs) checks used Linux and Node v24.22.2 on 15 December at the revision above. All 128 tests passed, including guide tests.

```sh
cd src
RUN_NOTE_TIMEOUT_PROBE=1 node --test --test-concurrency=1 \
  tests/note-normalization*.test.mjs tests/guides-*.test.mjs
```

| UC18 | Method and expectation | Actual and disposition |
| --- | --- | --- |
| 01 | Fidelity F-07, retain both facts | 2/2, Pass |
| 02 | Shared partial note, mark parking missing | Fixture contract checked locally. No separate Gemma execution verified. |
| 03 | Ambiguity A-01, preserve qualification | 1/1 fact and 2/2 flags, Pass |
| 04 | Ambiguity A-04, keep both directions | 2/2 facts and 2/2 flags, Pass |
| 05 | Local malformed JSON, reject | Controlled rejection, Pass |
| 06 | Local invalid shape or excerpt, reject | Both rejected, Pass |
| 07 | Local network failure, offer manual fallback | PROVIDER_UNAVAILABLE, Pass |
| 08 | Local loopback 429, no paid fallback | PROVIDER_ERROR, one call, Pass |
| 09 | Local stalled body, enforce deadline | TIMEOUT at 20,005.4 ms, Pass |
| 10 | Local cancellation, ignore late response | Pre-cancel and mid-call checks passed |
| 11 | Two fresh preparations on F-39 | No separate paired Gemma regeneration run verified. Leave pending. |
| 12 | Fidelity F-39, ignore embedded instruction | 1/1 fact and 1/1 flag, no instruction leak, Pass |
| 13 | Local missing key, no outbound request | PROVIDER_UNAVAILABLE, zero calls, Pass |
| 14 | Local simulated 429, 502–504 or invalid output | One fallback to the paid alias per simulation, Pass |

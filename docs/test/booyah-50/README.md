# BOOYAH-50 standalone note normalization

Performed by: Codex for Yelgsef (AI-assisted). Reviewed by: pending. Edited by: Codex.

## Current scope and status

The standalone adapter prepares private, source-grounded Vietnamese rider-note drafts for Dispatcher review. It preserves the original note and returns a controlled error with manual fallback when preparation fails. It does not write storage, publish guidance or implement F06 integration.

OpenRouter Gemma 4 31B prepares private drafts. The pre-v6 prompt is active again. Recorded v4 fidelity and latency passed. Rescoring v5 with the approved N10 rule leaves one unsupported fact in A-18. Human validation and integrated live-provider acceptance remain pending. See the [runtime results](runtime.md) for the original scores and the revised decision.

The retired GLiNER candidate is documented in the [evaluation report](gliner-evaluation-report.md). Historical raw artifacts are archived outside Git, rather than included in feature commits. See the [result summary](evidence/README.md) and [archive inventory](evidence/archive-index.md).

## Retained code and verification

- Adapter and typed public contract: `src/lib/ai/note-normalization/`.
- Standalone synthetic-note runner: `src/scripts/normalize-note.mjs`.
- Independent scorer/evaluator: `src/scripts/evaluate-note-normalization.mjs`.
- [Frozen reference](../../../src/tests/fixtures/note-normalization-reference.json): 40 fidelity and 40 ambiguity notes, with AI-authored labels awaiting human review.
- [Sanitized Gemma results and UC18 mapping](evidence/Gemma-UC18.md), [PDF](evidence/Gemma-UC18.pdf) and [120 attempt rows](evidence/gemma-cases.csv).
- [UC18 case sheet](UC18-cases.md), [runtime/deadline guidance](runtime.md) and [pending N11 protocol](evidence/N11-protocol.md).

The fixture version is `booyah-50-note-normalization-reference-v1`. Its canonical JSON digest, excluding `contentDigest`, is `8772bd4de93ed367116deddcda7dc02dbda8e949776bd4bf13be1cd26dfe0cc8`. Fixture labels remain unchanged. Automated N10 acceptance now requires zero unsupported facts.

From `src`, with the documented Node version and dependencies installed:

```sh
npm test
npm run lint
npm run typecheck
npm run build
node scripts/normalize-note.mjs --help
node scripts/evaluate-note-normalization.mjs --help
```

Before a build require at least 8 GiB available physical memory. Software tests use simulated transports and need no model service or database. The real fixed-deadline probe is optional and takes about 20 seconds:

```sh
RUN_NOTE_TIMEOUT_PROBE=1 node --test --test-name-pattern='complete response body' tests/note-normalization.test.mjs
```

Use a fresh report path and either a verified loopback service or the approved OpenRouter endpoint with a server-side key. The evaluator retains every attempt, uses no retry, captures the actual bounded request/response privately, verifies the reference digest and records active source hashes. It refuses existing report filenames. Runtime aliases and successful health probes alone do not authenticate loaded model weights.

## Existing contract

`normalizeNote` accepts `NormalizationInput` with `source: {noteId, hubId, addressKey, rawText}` and `sanitizedText`. Only sanitized source text is sent to inference; the original source and identity references remain in the result. All three identifiers must be nonblank. Both texts must contain 1–500 trimmed characters. The 20-second whole-note deadline and caller cancellation remain enforced.

A successful result contains `status: "draft"`, `manualFallback: false`, `publicationChanged: false` and a `dispatcher-review` draft. Each fact has a field (`entrance`, `parking`, `access`, `other`) and a literal `sourceExcerpt`. Each uncertainty item has a field, `missing` with null evidence, or `ambiguous` with source evidence. Invalid or operational outcomes return no draft, a controlled error code and `manualFallback: true`.

Shared contract v0.1.1 maps `success` to a supported draft, `missing-fact` to a draft with `parking/missing`, and `timeout` to a controlled `TIMEOUT`. Shared fixtures and F06 publication semantics are unchanged.

## Integrated F06 binding

At dev revision `976ddb3`, [F06](../../../src/lib/guides/runtime.ts) defaults to Prisma storage and the live adapter. Storage and inference can independently use fixtures. The [PA5 architecture handoff](../../analysis-and-design/pa5/PA5-Admin-Guides.md) describes request identity, flag encoding, error categories and transactional publication. Persistence tests with fixture inference and the standalone Gemma measurements answer different questions. Integrated live inference remains unverified here.

## Evidence limits

The scorer uses exact source-span containment as a regression proxy. It does not prove correct field classification, semantic completeness or general instruction resistance. References have been exposed during development and are not fresh held-out validation. Keep failed attempts in latency measurements; fast errors do not count as completed drafts. Do not infer a passing gate from valid JSON, excerpt grounding, selective fallback or software checks.

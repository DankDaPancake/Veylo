# BOOYAH-50 standalone note normalization

Performed by: Codex for Yelgsef (AI-assisted). Reviewed by: pending. Edited by: Codex.

## Current scope and status

The standalone adapter prepares private, source-grounded Vietnamese rider-note drafts for Dispatcher review. It preserves the original note and returns a controlled error with manual fallback when preparation fails. It does not write storage, publish guidance or implement F06 integration.

The last complete Qwen8B qualification failed fidelity, ambiguity and completed-draft latency. OpenJev and later Qwen diagnostics did not qualify a replacement. Passing software tests does not establish AI quality or human acceptance. Human reference review, N08/N11 studies, Khánh reproduction and Hải integration remain pending.

Obsolete model-specific pilot runners, alternative parsers and research tests have been removed. The retained adapter still has its last Qwen8B runtime configuration; no GLiNER or other replacement pipeline has been implemented. Historical raw artifacts are archived outside Git, rather than included in feature commits. See the [result summary](evidence/README.md) and [archive inventory](evidence/archive-index.md).

## Retained code and verification

- Adapter and typed public contract: `src/lib/ai/note-normalization/`.
- Standalone synthetic-note runner: `src/scripts/normalize-note.mjs`.
- Independent scorer/evaluator: `src/scripts/evaluate-note-normalization.mjs`.
- [Frozen reference](../../../src/tests/fixtures/note-normalization-reference.json): 40 fidelity and 40 ambiguity notes, with AI-authored labels awaiting human review.
- [UC18 case sheet](UC18-cases.md), [runtime/deadline guidance](runtime.md) and [pending N11 protocol](evidence/N11-protocol.md).

The fixture version is `booyah-50-note-normalization-reference-v1`. Its canonical JSON digest, excluding `contentDigest`, is `8772bd4de93ed367116deddcda7dc02dbda8e949776bd4bf13be1cd26dfe0cc8`. Fixture labels, scoring and thresholds are unchanged.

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

Actual inference requires a separately verified local runtime and a fresh output path. The evaluator retains every attempt, uses no retry, captures the actual bounded request/response privately, verifies the reference digest and records active source hashes. It refuses existing report filenames. Runtime aliases and successful health probes alone do not authenticate loaded model weights.

## Existing contract

`normalizeNote` accepts `NormalizationInput` with `source: {noteId, hubId, addressKey, rawText}` and `sanitizedText`. Only sanitized source text is sent to inference; the original source and identity references remain in the result. The existing 1–500 trimmed-character raw-note boundary, 20-second whole-note deadline and caller cancellation remain enforced.

A successful result contains `status: "draft"`, `manualFallback: false`, `publicationChanged: false` and a `dispatcher-review` draft. Each fact has a field (`entrance`, `parking`, `access`, `other`) and a literal `sourceExcerpt`. Each uncertainty item has a field, `missing` with null evidence, or `ambiguous` with source evidence. Invalid or operational outcomes return no draft, a controlled error code and `manualFallback: true`.

Shared contract v0.1.1 maps `success` to a supported draft, `missing-fact` to a draft with `parking/missing`, and `timeout` to a controlled `TIMEOUT`. Shared fixtures and F06 publication semantics are unchanged.

## Evidence limits

The scorer uses exact source-span containment as a regression proxy. It does not prove correct field classification, semantic completeness or general instruction resistance. References have been exposed during development and are not fresh held-out validation. Keep failed attempts in latency measurements; fast errors do not count as completed drafts. Do not infer a passing gate from valid JSON, excerpt grounding, selective fallback or software checks.

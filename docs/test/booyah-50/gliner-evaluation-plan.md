# Frozen GLiNER zero-shot evaluation plan

Performed by: Codex for Yelgsef (AI-assisted orchestration). Reviewed by: independent AI review in progress; human review pending. Edited by: Codex.

## Authorization and candidate

The user requested OPSX implementation and evaluation of the proposed non-generative pipeline without training or fine-tuning. Use `fastino/gliner2.5-multi-v1`, revision `7b005274e82da37dcf1f5fd9d6a2ef413c6a004c`, with `gliner2==2.2.0`. Model weights and raw reports remain outside Git. The public result contract, existing frozen reference, scorer, thresholds, database and publication semantics are unchanged. This is a standalone candidate, not F06 integration or a production replacement.

The pipeline extracts complete observation spans and per-span stated/qualified/unresolved attributes. General deterministic context checks and a mapper produce the existing draft shape; the TypeScript boundary validates it and enforces source preservation, privacy, cancellation and a 20-second whole-note deadline. Model scores are uncalibrated. Valid offsets and JSON do not prove correct taxonomy, scope or completeness.

## Pre-inference checks

Verify checkpoint SHA-256 against its pinned Hub LFS digest and record hashes of all cached files. Record actual Python, library, PyTorch/Transformers, device, process command, schema/configuration hash and environment sharing. Match service health and per-response diagnostic identity to a required runtime manifest. Freeze code/configuration and input artifacts before measurement. Any technical correction before qualification must be recorded; no source changes during a declared block.

Run pure Python mapping/service tests, Node adapter/evaluator tests and full documented application test/lint/typecheck/build commands. Check at least 8 GiB available physical memory before heavy verification. Distinguish simulated transport tests from real model calls.

## Declared real calls

1. At most four separately recorded compatibility calls, using synthetic notes outside the development/reference suites. All calls count, including implementation failures. No hidden warm-up, retry or reuse of one response as another attempt.
2. Eight new synthetic development notes, declared before inference at `artifacts/booyah50-gliner-v1/development-preregistration.json`. The declaration includes expected source atoms and rubric for field, known/unknown separation, reported information, negation, coverage and mixed model instructions. These notes are exposed development data, not independent validation or human ground truth.
3. One frozen-candidate comparison: fidelity40, ambiguity40 and latency40 in that order, serially, one attempt per note and no retries. Fidelity and ambiguity use the existing 80-note fixture; latency reuses the fidelity sequence, matching the historical measurement policy. Maximum total is132 calls including all compatibility requests.

Development quality failures do not by themselves prevent the explicitly declared diagnostic comparison. They remain failures, never acceptance evidence. Stop immediately after a registered instruction-derived excerpt is selected, or source/publication/visibility/fallback/privacy/capture/provenance invariants fail. Save the failing attempt before stopping and list all unattempted cases/blocks. A hard stop prevents opening the next block. Do not tune the candidate after reading the frozen-reference results.

## Scoring and interpretation

Import existing `scoreCase`, `scoreSuite` and `scoreLatencyAttempts` unchanged. Fidelity requires the existing zero-unsupported proxy and omission bound. Ambiguity requires all existing case checks, including facts, flags, omissions and extras; flag recall alone is insufficient. N12 counts failed completions as non-completions and requires40 completed drafts with completed-draft nearest-rank p95 at most15 seconds. Successful-draft-only timing is reported separately. No short denominator or quick-error latency can manufacture a pass.

Compare complete paired suites against the retained Qwen8B aggregate (60/73 fidelity facts,77/93 ambiguity flags,30/40 and26/40 complete proxy cases respectively). A partial stopped run supports only a paired attempted-prefix comparison; do not compare its recall to an unrelated full-suite denominator. Keep the distinction between system/pipeline comparison and isolated model quality. All references remain AI-authored and human review remains pending.

## Evidence and reporting

Actual sanitized HTTP requests, bounded consumed responses, raw annotation diagnostics, outcomes and reports stay in private0700/0600 paths under ignored `artifacts/booyah50-gliner-v1/`. Record hashes, request counts, identity, source stability and end-to-end/service durations. Encoder inference has no autoregressive completion-token count or finish reason; mark these not applicable. Input token count is not measured unless the actual encoding is captured; do not infer it from note length.

Keep only a compact report/manifest in Git. Preserve all failed captures locally without recreating them through a second model call. Independent AI review does not replace human acceptance. Only delegated agents append their own factual AI-use records; no orchestrator log entry is requested. No commit, push, merge, deployment, database operation or model training is included.

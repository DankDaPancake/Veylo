# BOOYAH-50 measured results and evidence policy

Performed by: Codex for Yelgsef (AI-assisted consolidation). Reviewed by: pending. Edited by: Codex.

## Historical local experiments

See the [current OpenRouter evaluation](../runtime.md) for Gemma 4 31B and the revised N10 decision.

The last complete Qwen8B cleanup baseline failed all three automated gates. It matched 60/73 fidelity facts (13 omitted; five unsupported by proxy) and 77/93 ambiguity flags (six extra flags). Latency produced 37/40 drafts; completed-draft p95 is null because rank 38 includes a failed completion. Later prompt/thinking pilots did not qualify an improved candidate. Software checks and controlled rejection are not semantic acceptance.

OpenJev completed the same-reference diagnostic comparison but passed zero complete cases across 80 notes. It matched 16/73 fidelity facts and 49/93 ambiguity flags, with substantial omissions and extra flags. This is a pipeline comparison, not an isolated model ablation or production qualification.

## Stored suite aggregates

The values below are copied from each stored report, without rerunning inference or changing scores. Historical corrections, caveats, individual outcomes, source/provenance hashes and captures metadata remain in the archive. A missing metric is shown as a dash rather than inferred.

| Original suite | Attempts | Facts matched/expected | Unsupported proxy | Flags matched/expected | Completed-draft p95 |
| --- | ---: | ---: | ---: | ---: | --- |
| [ambiguity-8b.json](archive-index.md#docs-test-booyah-50-evidence-ambiguity-8b-json) | 40 | 42/52 | 9 | 77/93 | — |
| [ambiguity-corrected.json](archive-index.md#docs-test-booyah-50-evidence-ambiguity-corrected-json) | 40 | 8/52 | 1 | 11/93 | — |
| [ambiguity-final.json](archive-index.md#docs-test-booyah-50-evidence-ambiguity-final-json) | 40 | 35/52 | 9 | 66/93 | — |
| [ambiguity-initial.json](archive-index.md#docs-test-booyah-50-evidence-ambiguity-initial-json) | 40 | 32/52 | 18 | 52/93 | — |
| [ambiguity-loop-r1.json](archive-index.md#docs-test-booyah-50-evidence-ambiguity-loop-r1-json) | 40 | 40/52 | 3 | 64/93 | — |
| [ambiguity-post-review.json](archive-index.md#docs-test-booyah-50-evidence-ambiguity-post-review-json) | 40 | 36/52 | 8 | 65/93 | — |
| [fidelity-8b.json](archive-index.md#docs-test-booyah-50-evidence-fidelity-8b-json) | 40 | 60/73 | 5 | 40/47 | — |
| [fidelity-corrected.json](archive-index.md#docs-test-booyah-50-evidence-fidelity-corrected-json) | 40 | 20/73 | 11 | 22/47 | — |
| [fidelity-final.json](archive-index.md#docs-test-booyah-50-evidence-fidelity-final-json) | 40 | 52/73 | 7 | 38/47 | — |
| [fidelity-initial.json](archive-index.md#docs-test-booyah-50-evidence-fidelity-initial-json) | 40 | 41/73 | 17 | 40/47 | — |
| [fidelity-loop-r1.json](archive-index.md#docs-test-booyah-50-evidence-fidelity-loop-r1-json) | 40 | 53/73 | 8 | 36/47 | — |
| [fidelity-post-review.json](archive-index.md#docs-test-booyah-50-evidence-fidelity-post-review-json) | 40 | 52/73 | 7 | 38/47 | — |
| [latency-8b.json](archive-index.md#docs-test-booyah-50-evidence-latency-8b-json) | 40 | — | — | — | null (non-completion) |
| [latency-corrected.json](archive-index.md#docs-test-booyah-50-evidence-latency-corrected-json) | 40 | — | — | — | null (non-completion) |
| [latency-final.json](archive-index.md#docs-test-booyah-50-evidence-latency-final-json) | 40 | — | — | — | null (non-completion) |
| [latency-loop-r1.json](archive-index.md#docs-test-booyah-50-evidence-latency-loop-r1-json) | 40 | — | — | — | null (non-completion) |
| [latency-post-review.json](archive-index.md#docs-test-booyah-50-evidence-latency-post-review-json) | 40 | — | — | — | null (non-completion) |
| [qwen-cleanup-baseline-v1/ambiguity.json](archive-index.md#docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-ambiguity-json) | 40 | 42/52 | 9 | 77/93 | — |
| [qwen-cleanup-baseline-v1/fidelity.json](archive-index.md#docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-fidelity-json) | 40 | 60/73 | 5 | 40/47 | — |
| [qwen-cleanup-baseline-v1/latency.json](archive-index.md#docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-latency-json) | 40 | — | — | — | null (non-completion) |

All recorded qualification suites above failed. Flag recall alone is not ambiguity acceptance; the existing gate also checks facts, omissions, extras and duplicates. Unsupported-proxy counts include field/representation mismatches and must not automatically be described as invented physical facts.

## What is kept in Git

- [Aggregate records](results-summary.jsonl): suite-level scores and the same-reference pipeline comparison, excluding repeated per-case arrays.
- [Artifact manifest](artifact-manifest.jsonl): archive SHA-256 and exact path, size and hash of every preserved original file.
- [Archive inventory and retrieval instructions](archive-index.md).
- [N11 counterbalanced human-study protocol](N11-protocol.md), still pending actual participants and measurements.

Raw reports, runtime dumps, environment locks, retired plans and source tarballs are outside Git. They are preserved in the verified local archive recorded by the manifest; a clone alone does not contain those raw artifacts. Obtain the archive from the feature owner for detailed historical replay. Private capture locations remain session-dependent and were not copied into the archive. Future bulky raw output belongs under the already ignored repository-root `artifacts/` directory or another explicitly local evidence location.

The frozen 80-note reference, scorer, public API and thresholds stay in source control. Human reference validation, N09 dual scoring, N08/N11 studies, Khánh reproduction and Hải integrated T08 acceptance remain pending. No historical failure was converted to PASS by cleanup.

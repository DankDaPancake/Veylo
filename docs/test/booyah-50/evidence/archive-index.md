# Archived experiment inventory

Performed by: Codex for Yelgsef (AI-assisted cleanup). Reviewed by: pending. Edited by: Codex.

All original Qwen4B/8B and OpenJev reports, runtime logs, lock snapshots and retired-source archives were preserved byte-for-byte in one archive outside Git. This prevents old experimental dumps from entering the feature branch history. No failed result was relabeled or discarded from the archive.

- [Archive/member SHA-256 manifest](artifact-manifest.jsonl).
- [Aggregate results](results-summary.jsonl) and [interpretation](README.md).
- Verified local archive: `/home/yelgsef/.local/share/veylo/backups/booyah-50-before-history-cleanup-20261213T101629Z/model-experiment-evidence.tar.gz`.
- Archive SHA-256: `1608a3e5d425319804d60e740f91c5c73cd6102f846fd0f16d11638f46964804`.
- Archive size: 841,432 bytes; 126 original files.

The archive is not part of a clone. Obtain it from the feature owner for full historical inspection; verify its hash and member hashes before use. Extract it into a separate directory, not over the current source tree. Private request/response capture files are not included; their recorded paths/hashes remain in the archived reports and availability must be checked separately.

Example inspection after obtaining the archive:

```sh
sha256sum model-experiment-evidence.tar.gz
tar -tzf model-experiment-evidence.tar.gz
mkdir historical-evidence
tar -xzf model-experiment-evidence.tar.gz -C historical-evidence
```

## Original paths

Each fragment below locates the exact archive member named in an older document. These are historical artifacts, not current runnable paths. Full SHA-256 values are in the manifest.

| Original archive member | Bytes | SHA-256 prefix |
| --- | ---: | --- |
| <a id="docs-test-booyah-50-readme-md"></a>`docs/test/booyah-50/README.md` | 24483 | `2cd02bf967d7` |
| <a id="docs-test-booyah-50-uc18-cases-md"></a>`docs/test/booyah-50/UC18-cases.md` | 17194 | `4e42cf99514b` |
| <a id="docs-test-booyah-50-evidence-n11-protocol-md"></a>`docs/test/booyah-50/evidence/N11-protocol.md` | 1748 | `de3c802fbf7b` |
| <a id="docs-test-booyah-50-evidence-readme-md"></a>`docs/test/booyah-50/evidence/README.md` | 5668 | `099b909b7b34` |
| <a id="docs-test-booyah-50-evidence-aggregate-correction-8b-json"></a>`docs/test/booyah-50/evidence/aggregate-correction-8b.json` | 1241 | `b1a40395b59b` |
| <a id="docs-test-booyah-50-evidence-ambiguity-8b-json"></a>`docs/test/booyah-50/evidence/ambiguity-8b.json` | 156064 | `8c6a813317d9` |
| <a id="docs-test-booyah-50-evidence-ambiguity-corrected-json"></a>`docs/test/booyah-50/evidence/ambiguity-corrected.json` | 149188 | `d00e134a0cd2` |
| <a id="docs-test-booyah-50-evidence-ambiguity-final-json"></a>`docs/test/booyah-50/evidence/ambiguity-final.json` | 156884 | `4c2e08cf7727` |
| <a id="docs-test-booyah-50-evidence-ambiguity-initial-json"></a>`docs/test/booyah-50/evidence/ambiguity-initial.json` | 154621 | `5d633b4065e3` |
| <a id="docs-test-booyah-50-evidence-ambiguity-loop-r1-json"></a>`docs/test/booyah-50/evidence/ambiguity-loop-r1.json` | 154916 | `adbd87c08a1f` |
| <a id="docs-test-booyah-50-evidence-ambiguity-post-review-json"></a>`docs/test/booyah-50/evidence/ambiguity-post-review.json` | 151818 | `caf12cc2cfbf` |
| <a id="docs-test-booyah-50-evidence-comprehension-loop-r5-json"></a>`docs/test/booyah-50/evidence/comprehension-loop-r5.json` | 29360 | `1a9604510df2` |
| <a id="docs-test-booyah-50-evidence-comprehension-loop-r5-md"></a>`docs/test/booyah-50/evidence/comprehension-loop-r5.md` | 3532 | `36de52433f60` |
| <a id="docs-test-booyah-50-evidence-corrected-findings-md"></a>`docs/test/booyah-50/evidence/corrected-findings.md` | 6364 | `9d1f375d2ef5` |
| <a id="docs-test-booyah-50-evidence-correction-round1-md"></a>`docs/test/booyah-50/evidence/correction-round1.md` | 2481 | `82ba08d427c1` |
| <a id="docs-test-booyah-50-evidence-diagnostic-inputs-loop-r5-json"></a>`docs/test/booyah-50/evidence/diagnostic-inputs-loop-r5.json` | 2099 | `b64ed7443c16` |
| <a id="docs-test-booyah-50-evidence-diagnostic-inputs-loop-r5-md"></a>`docs/test/booyah-50/evidence/diagnostic-inputs-loop-r5.md` | 799 | `6dc0da883a04` |
| <a id="docs-test-booyah-50-evidence-diagnostic-regression-r1-metadata-json"></a>`docs/test/booyah-50/evidence/diagnostic-regression-r1-metadata.json` | 12728 | `cbc3a4db857a` |
| <a id="docs-test-booyah-50-evidence-diagnostic-regression-r1-md"></a>`docs/test/booyah-50/evidence/diagnostic-regression-r1.md` | 2925 | `5ace514c5ccf` |
| <a id="docs-test-booyah-50-evidence-diagnostic-round1-corrected-development-metadata-json"></a>`docs/test/booyah-50/evidence/diagnostic-round1-corrected-development-metadata.json` | 3857 | `e23fdae69d3b` |
| <a id="docs-test-booyah-50-evidence-diagnostic-round1-corrected-metadata-json"></a>`docs/test/booyah-50/evidence/diagnostic-round1-corrected-metadata.json` | 6943 | `0c94adda472a` |
| <a id="docs-test-booyah-50-evidence-diagnostic-round1-metadata-json"></a>`docs/test/booyah-50/evidence/diagnostic-round1-metadata.json` | 6863 | `9ecfca3e942e` |
| <a id="docs-test-booyah-50-evidence-diagnostic-round1-md"></a>`docs/test/booyah-50/evidence/diagnostic-round1.md` | 2418 | `3c3c494b894f` |
| <a id="docs-test-booyah-50-evidence-evaluator-review-corrections-md"></a>`docs/test/booyah-50/evidence/evaluator-review-corrections.md` | 3236 | `f3c46897d26a` |
| <a id="docs-test-booyah-50-evidence-fidelity-8b-json"></a>`docs/test/booyah-50/evidence/fidelity-8b.json` | 144581 | `19c28202c00b` |
| <a id="docs-test-booyah-50-evidence-fidelity-corrected-json"></a>`docs/test/booyah-50/evidence/fidelity-corrected.json` | 139589 | `277f5b8ab277` |
| <a id="docs-test-booyah-50-evidence-fidelity-final-json"></a>`docs/test/booyah-50/evidence/fidelity-final.json` | 147147 | `59da3c25aee2` |
| <a id="docs-test-booyah-50-evidence-fidelity-initial-json"></a>`docs/test/booyah-50/evidence/fidelity-initial.json` | 141665 | `cf5ca591b12a` |
| <a id="docs-test-booyah-50-evidence-fidelity-loop-r1-json"></a>`docs/test/booyah-50/evidence/fidelity-loop-r1.json` | 146665 | `520d8a7e3a87` |
| <a id="docs-test-booyah-50-evidence-fidelity-post-review-json"></a>`docs/test/booyah-50/evidence/fidelity-post-review.json` | 143420 | `a4b94e6bf3d7` |
| <a id="docs-test-booyah-50-evidence-guard-stop-loop-r5-md"></a>`docs/test/booyah-50/evidence/guard-stop-loop-r5.md` | 2080 | `ced176dbf8af` |
| <a id="docs-test-booyah-50-evidence-implementation-loop-r2-md"></a>`docs/test/booyah-50/evidence/implementation-loop-r2.md` | 3514 | `ec1821103598` |
| <a id="docs-test-booyah-50-evidence-implementation-loop-r3-md"></a>`docs/test/booyah-50/evidence/implementation-loop-r3.md` | 4807 | `5697bf099abe` |
| <a id="docs-test-booyah-50-evidence-implementation-loop-r4-integration-partial-md"></a>`docs/test/booyah-50/evidence/implementation-loop-r4-integration-partial.md` | 2111 | `15eaf3f9cf26` |
| <a id="docs-test-booyah-50-evidence-implementation-loop-r4-modules-md"></a>`docs/test/booyah-50/evidence/implementation-loop-r4-modules.md` | 2589 | `a1e852772da0` |
| <a id="docs-test-booyah-50-evidence-implementation-loop-r4-md"></a>`docs/test/booyah-50/evidence/implementation-loop-r4.md` | 5510 | `9a90c14e97c5` |
| <a id="docs-test-booyah-50-evidence-initial-findings-md"></a>`docs/test/booyah-50/evidence/initial-findings.md` | 5865 | `95b86fca280e` |
| <a id="docs-test-booyah-50-evidence-latency-8b-json"></a>`docs/test/booyah-50/evidence/latency-8b.json` | 59956 | `030232532204` |
| <a id="docs-test-booyah-50-evidence-latency-corrected-json"></a>`docs/test/booyah-50/evidence/latency-corrected.json` | 48470 | `b97264935a6b` |
| <a id="docs-test-booyah-50-evidence-latency-final-json"></a>`docs/test/booyah-50/evidence/latency-final.json` | 59675 | `d4f96ee88d05` |
| <a id="docs-test-booyah-50-evidence-latency-loop-r1-json"></a>`docs/test/booyah-50/evidence/latency-loop-r1.json` | 58665 | `478a9528dea3` |
| <a id="docs-test-booyah-50-evidence-latency-post-review-json"></a>`docs/test/booyah-50/evidence/latency-post-review.json` | 59802 | `ce42d00edce5` |
| <a id="docs-test-booyah-50-evidence-openjev-9b-q4-pilot-inputs-json"></a>`docs/test/booyah-50/evidence/openjev-9b-q4-pilot-inputs.json` | 22055 | `7160bc848c49` |
| <a id="docs-test-booyah-50-evidence-openjev-9b-q4-preregistration-md"></a>`docs/test/booyah-50/evidence/openjev-9b-q4-preregistration.md` | 1981 | `11ea74b3e96e` |
| <a id="docs-test-booyah-50-evidence-openjev-reference-comparison-v1-readme-md"></a>`docs/test/booyah-50/evidence/openjev-reference-comparison-v1/README.md` | 7685 | `306f34c6622e` |
| <a id="docs-test-booyah-50-evidence-openjev-reference-comparison-v1-comparison-json"></a>`docs/test/booyah-50/evidence/openjev-reference-comparison-v1/comparison.json` | 1385151 | `1e785d703b01` |
| <a id="docs-test-booyah-50-evidence-openjev-reference-comparison-v1-preregistration-json"></a>`docs/test/booyah-50/evidence/openjev-reference-comparison-v1/preregistration.json` | 4969 | `21418facf301` |
| <a id="docs-test-booyah-50-evidence-pilot-inputs-loop-r3-json"></a>`docs/test/booyah-50/evidence/pilot-inputs-loop-r3.json` | 5573 | `898a214870ec` |
| <a id="docs-test-booyah-50-evidence-pilot-inputs-loop-r4-json"></a>`docs/test/booyah-50/evidence/pilot-inputs-loop-r4.json` | 8042 | `332a0a788e77` |
| <a id="docs-test-booyah-50-evidence-pilot-loop-r3-json"></a>`docs/test/booyah-50/evidence/pilot-loop-r3.json` | 22519 | `4db9548036af` |
| <a id="docs-test-booyah-50-evidence-pilot-loop-r4-json"></a>`docs/test/booyah-50/evidence/pilot-loop-r4.json` | 37183 | `4703e5ebb758` |
| <a id="docs-test-booyah-50-evidence-pilot-round2-metadata-json"></a>`docs/test/booyah-50/evidence/pilot-round2-metadata.json` | 8639 | `6b163c709134` |
| <a id="docs-test-booyah-50-evidence-probes-loop-r2-json"></a>`docs/test/booyah-50/evidence/probes-loop-r2.json` | 12166 | `abff80d94e3f` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-readme-md"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/README.md` | 4576 | `f27f9120ba04` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-ambiguity-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/ambiguity.json` | 184096 | `ed88932971ed` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-compatibility-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/compatibility.json` | 1383 | `ff80822ab2f1` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-execution-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/execution.json` | 125 | `56a346cdf54b` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-fidelity-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/fidelity.json` | 172757 | `e334ee9b5dde` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-latency-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/latency.json` | 87977 | `29a9d44f440c` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-preregistration-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/preregistration.json` | 2905 | `bdf21ea0d4be` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-baseline-v1-source-snapshot-tar-gz"></a>`docs/test/booyah-50/evidence/qwen-cleanup-baseline-v1/source-snapshot.tar.gz` | 22450 | `f7bffa9bc0a8` |
| <a id="docs-test-booyah-50-evidence-qwen-cleanup-offline-replay-json"></a>`docs/test/booyah-50/evidence/qwen-cleanup-offline-replay.json` | 190131 | `db317be0f0d0` |
| <a id="docs-test-booyah-50-evidence-qwen-context-contract-v1-source-snapshot-tar-gz"></a>`docs/test/booyah-50/evidence/qwen-context-contract-v1/source-snapshot.tar.gz` | 28586 | `e1ef52df39f6` |
| <a id="docs-test-booyah-50-evidence-qwen-context-contract-v1-state-json"></a>`docs/test/booyah-50/evidence/qwen-context-contract-v1/state.json` | 7124 | `3cba4019c92f` |
| <a id="docs-test-booyah-50-evidence-qwen-context-contract-v1-plan-json"></a>`docs/test/booyah-50/evidence/qwen-context-contract-v1-plan.json` | 7708 | `dd052573ee6a` |
| <a id="docs-test-booyah-50-evidence-qwen-context-contract-v1-preflight-json"></a>`docs/test/booyah-50/evidence/qwen-context-contract-v1-preflight.json` | 1509 | `ab436ab8e5d9` |
| <a id="docs-test-booyah-50-evidence-qwen-thinking64-diagnostic-v1-diagnostic-json"></a>`docs/test/booyah-50/evidence/qwen-thinking64-diagnostic-v1/diagnostic.json` | 16763 | `7ece129a2cfe` |
| <a id="docs-test-booyah-50-evidence-qwen-thinking64-diagnostic-v1-preregistration-json"></a>`docs/test/booyah-50/evidence/qwen-thinking64-diagnostic-v1/preregistration.json` | 3274 | `1ef12cc2a5bf` |
| <a id="docs-test-booyah-50-evidence-readout-preflight-openjev-9b-q4-json"></a>`docs/test/booyah-50/evidence/readout-preflight-openjev-9b-q4.json` | 4046 | `33cec4c75607` |
| <a id="docs-test-booyah-50-evidence-review-corrections-8b-json"></a>`docs/test/booyah-50/evidence/review-corrections-8b.json` | 2135 | `3df65f3d3f7b` |
| <a id="docs-test-booyah-50-evidence-round2-independent-notes-json"></a>`docs/test/booyah-50/evidence/round2-independent-notes.json` | 16069 | `814f58f9d324` |
| <a id="docs-test-booyah-50-evidence-round2-independent-notes-md"></a>`docs/test/booyah-50/evidence/round2-independent-notes.md` | 1572 | `09d85b214302` |
| <a id="docs-test-booyah-50-evidence-round4-interval-repair-md"></a>`docs/test/booyah-50/evidence/round4-interval-repair.md` | 2940 | `c573899a321a` |
| <a id="docs-test-booyah-50-evidence-round4-mock-migration-md"></a>`docs/test/booyah-50/evidence/round4-mock-migration.md` | 3876 | `392bc28055db` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-chat-template-jinja"></a>`docs/test/booyah-50/evidence/runtime-8b-chat-template.jinja` | 4168 | `a55ee1b16601` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-adapter-smoke-json"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-adapter-smoke.json` | 593 | `e5240848848c` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-adapter-smoke-stderr-log"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-adapter-smoke.stderr.log` | 0 | `e3b0c44298fc` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-attempt1-command"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-attempt1.command` | 543 | `546d88f9c5ec` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-attempt1-log"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-attempt1.log` | 96607 | `c8f742ed8e8a` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-attempt1-pid"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-attempt1.pid` | 7 | `6f90be969747` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-pilot-json"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-pilot.json` | 3907 | `dbf2bc975a93` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-session-continuation-json"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-session-continuation.json` | 517 | `3cf17c9016ea` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-offload-session-continuation-txt"></a>`docs/test/booyah-50/evidence/runtime-8b-offload-session-continuation.txt` | 65116 | `ab05a9e7475b` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-startup-attempt3-log"></a>`docs/test/booyah-50/evidence/runtime-8b-startup-attempt3.log` | 64499 | `1ae322ef17d4` |
| <a id="docs-test-booyah-50-evidence-runtime-8b-startup-attempt4-log"></a>`docs/test/booyah-50/evidence/runtime-8b-startup-attempt4.log` | 64445 | `49a609faa7b9` |
| <a id="docs-test-booyah-50-evidence-runtime-openjev-9b-q4-identity-json"></a>`docs/test/booyah-50/evidence/runtime-openjev-9b-q4-identity.json` | 12399 | `df8577891f48` |
| <a id="docs-test-booyah-50-evidence-runtime-openjev-9b-q4-pilot-1-json"></a>`docs/test/booyah-50/evidence/runtime-openjev-9b-q4-pilot-1.json` | 17936 | `73c70727274d` |
| <a id="docs-test-booyah-50-evidence-runtime-openjev-9b-q4-pilot-2-json"></a>`docs/test/booyah-50/evidence/runtime-openjev-9b-q4-pilot-2.json` | 17583 | `ffa572f9eec4` |
| <a id="docs-test-booyah-50-evidence-runtime-openjev-9b-q4-tokens-json"></a>`docs/test/booyah-50/evidence/runtime-openjev-9b-q4-tokens.json` | 1520 | `da63fd834dcb` |
| <a id="docs-test-booyah-50-evidence-semantic-pilot-openjev-9b-q4-json"></a>`docs/test/booyah-50/evidence/semantic-pilot-openjev-9b-q4.json` | 10727 | `0495f1b1c67f` |
| <a id="docs-test-booyah-50-evidence-semantic-pilot-openjev-9b-q4-md"></a>`docs/test/booyah-50/evidence/semantic-pilot-openjev-9b-q4.md` | 3250 | `fbb93c037750` |
| <a id="docs-test-booyah-50-evidence-source-hashes-corrected-json"></a>`docs/test/booyah-50/evidence/source-hashes-corrected.json` | 1612 | `cd6ff1af392e` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-readme-md"></a>`docs/test/booyah-50/evidence/source-snapshots/README.md` | 4141 | `18a398224fd7` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-pre-qwen-cleanup-2026-12-13-json"></a>`docs/test/booyah-50/evidence/source-snapshots/pre-qwen-cleanup-2026-12-13.json` | 4734 | `94d56919585f` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-pre-qwen-cleanup-2026-12-13-tar-gz"></a>`docs/test/booyah-50/evidence/source-snapshots/pre-qwen-cleanup-2026-12-13.tar.gz` | 76516 | `5ab7395afcd6` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-pre-qwen-cleanup-supplement-2026-12-13-json"></a>`docs/test/booyah-50/evidence/source-snapshots/pre-qwen-cleanup-supplement-2026-12-13.json` | 733 | `f31e22cd61f1` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-pre-qwen-cleanup-supplement-2026-12-13-tar-gz"></a>`docs/test/booyah-50/evidence/source-snapshots/pre-qwen-cleanup-supplement-2026-12-13.tar.gz` | 4472 | `4cf93186dd70` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-retired-model-experiments-2026-12-13-json"></a>`docs/test/booyah-50/evidence/source-snapshots/retired-model-experiments-2026-12-13.json` | 6757 | `e96ea65def85` |
| <a id="docs-test-booyah-50-evidence-source-snapshots-retired-model-experiments-2026-12-13-tar-gz"></a>`docs/test/booyah-50/evidence/source-snapshots/retired-model-experiments-2026-12-13.tar.gz` | 59144 | `e8ca7a160148` |
| <a id="docs-test-booyah-50-evidence-standalone-8b-json"></a>`docs/test/booyah-50/evidence/standalone-8b.json` | 6689 | `ce844540840b` |
| <a id="docs-test-booyah-50-evidence-standalone-cases-correction-md"></a>`docs/test/booyah-50/evidence/standalone-cases-correction.md` | 973 | `5b070a111f43` |
| <a id="docs-test-booyah-50-evidence-standalone-cases-json"></a>`docs/test/booyah-50/evidence/standalone-cases.json` | 9137 | `d3b8399b260f` |
| <a id="docs-test-booyah-50-evidence-standalone-final-json"></a>`docs/test/booyah-50/evidence/standalone-final.json` | 8410 | `acb6e1e77970` |
| <a id="docs-test-booyah-50-evidence-standalone-post-review-json"></a>`docs/test/booyah-50/evidence/standalone-post-review.json` | 7177 | `2fe1c4a53ba9` |
| <a id="docs-test-booyah-50-evidence-syntax-diagnostic-loop-r6-json"></a>`docs/test/booyah-50/evidence/syntax-diagnostic-loop-r6.json` | 7774 | `f6540823e0d7` |
| <a id="docs-test-booyah-50-evidence-syntax-diagnostic-loop-r6-md"></a>`docs/test/booyah-50/evidence/syntax-diagnostic-loop-r6.md` | 4020 | `ee52f0c67568` |
| <a id="docs-test-booyah-50-evidence-verification-8b-md"></a>`docs/test/booyah-50/evidence/verification-8b.md` | 12224 | `d6b6f9c32324` |
| <a id="docs-test-booyah-50-evidence-verification-final-md"></a>`docs/test/booyah-50/evidence/verification-final.md` | 9088 | `80778db0bd77` |
| <a id="docs-test-booyah-50-evidence-verification-loop-r1-md"></a>`docs/test/booyah-50/evidence/verification-loop-r1.md` | 8150 | `ddc1f30a9105` |
| <a id="docs-test-booyah-50-evidence-verification-post-review-md"></a>`docs/test/booyah-50/evidence/verification-post-review.md` | 7686 | `060e5a98221a` |
| <a id="docs-test-booyah-50-evidence-verification-probes-loop-r2-md"></a>`docs/test/booyah-50/evidence/verification-probes-loop-r2.md` | 3246 | `13f430f0ceeb` |
| <a id="docs-test-booyah-50-next-model-experiment-proposal-md"></a>`docs/test/booyah-50/next-model-experiment-proposal.md` | 7231 | `616a413d1995` |
| <a id="docs-test-booyah-50-openjev-reference-comparison-plan-md"></a>`docs/test/booyah-50/openjev-reference-comparison-plan.md` | 4817 | `e5c66d67bd28` |
| <a id="docs-test-booyah-50-optimization-loop-md"></a>`docs/test/booyah-50/optimization-loop.md` | 3599 | `387b9a8ea9f2` |
| <a id="docs-test-booyah-50-qwen-finalization-plan-md"></a>`docs/test/booyah-50/qwen-finalization-plan.md` | 9265 | `dd5118d9f907` |
| <a id="docs-test-booyah-50-runtime-8b-installed-packages-txt"></a>`docs/test/booyah-50/runtime-8b-installed-packages.txt` | 4208 | `dddc24949624` |
| <a id="docs-test-booyah-50-runtime-8b-metadata-json"></a>`docs/test/booyah-50/runtime-8b-metadata.json` | 2422 | `1b6a7d6f38cd` |
| <a id="docs-test-booyah-50-runtime-8b-model-sha256-txt"></a>`docs/test/booyah-50/runtime-8b-model-sha256.txt` | 1609 | `4250a594bac4` |
| <a id="docs-test-booyah-50-runtime-8b-offload-metadata-json"></a>`docs/test/booyah-50/runtime-8b-offload-metadata.json` | 4340 | `fead3d3ecc25` |
| <a id="docs-test-booyah-50-runtime-8b-offload-md"></a>`docs/test/booyah-50/runtime-8b-offload.md` | 4235 | `b1f57e465748` |
| <a id="docs-test-booyah-50-runtime-8b-requirements-in"></a>`docs/test/booyah-50/runtime-8b-requirements.in` | 13 | `210328dccc1b` |
| <a id="docs-test-booyah-50-runtime-8b-requirements-lock-txt"></a>`docs/test/booyah-50/runtime-8b-requirements.lock.txt` | 411309 | `e6b89ec03f03` |
| <a id="docs-test-booyah-50-runtime-8b-md"></a>`docs/test/booyah-50/runtime-8b.md` | 7763 | `f2192287d808` |
| <a id="docs-test-booyah-50-runtime-openjev-9b-q4-metadata-json"></a>`docs/test/booyah-50/runtime-openjev-9b-q4-metadata.json` | 2983 | `a00e58f7b211` |
| <a id="docs-test-booyah-50-runtime-openjev-9b-q4-md"></a>`docs/test/booyah-50/runtime-openjev-9b-q4.md` | 6062 | `38ec1adad29a` |
| <a id="docs-test-booyah-50-runtime-md"></a>`docs/test/booyah-50/runtime.md` | 13795 | `7ba98d63d2f6` |

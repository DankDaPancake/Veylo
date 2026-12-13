# BOOYAH-50 runtime and deadline guidance

Performed by: Codex for Yelgsef (AI-assisted cleanup). Reviewed by: pending. Edited by: Codex.

The retained adapter targets the last local Qwen8B alias recorded in `src/lib/ai/note-normalization/runtime-config.ts`: `veylo-f07-qwen3-8b`, temperature zero, at most 512 output tokens and thinking disabled. It accepts only an explicit loopback HTTP chat-completions endpoint. No runtime readiness is asserted by this document.

The 4B llama.cpp, 8B vLLM/offload and OpenJev Flash9B Q4 commands, versions, weights hashes, startup attempts, environment lock and pilot evidence are preserved in the [external archive](evidence/archive-index.md). Recorded PIDs, endpoint states and old commands are historical observations; do not treat them as a current service check. Private captures remain at their original locations and may be session-dependent.

The adapter keeps a 20-second end-to-end deadline across request, complete-body reading and validation. Caller cancellation discards late results. Controlled failures retain the original source, return no draft, set manual fallback and leave publication unchanged. Software checks exercise these guarantees with fake transports and local HTTP error/body fixtures.

From `src`, the optional real stalled-body probe is:

```sh
RUN_NOTE_TIMEOUT_PROBE=1 node --test --test-name-pattern='complete response body' tests/note-normalization.test.mjs
```

The prior cleanup recorded this probe at approximately 20,000.6 ms; no rerun is implied here. The last software cleanup recorded 170 tests passed, one optional probe skipped, and passing lint/typecheck/build. These results are separate from the failed AI gates.

N12 still requires 40 consecutive real attempts and completed-draft p95 at most 15 seconds. Failed completions remain non-completions; a successful-draft-only p95 cannot hide them. No database, provider switch or replacement extraction pipeline is implemented by this cleanup.

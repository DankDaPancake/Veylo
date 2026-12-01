## 1. Freeze the shared contract

- [x] 1.1 Coordinator (maximum 1 hour): create the exported contract from design.md in `src/lib/rider/recommendation.ts`, confirm no schema/dependency changes, then hand that file exclusively to the engine worker. Verify both worker briefs use the exact candidate/result/reason types and full-shift-only additive service result. Do not mark this task complete merely because planning contains the contract.

## 2. Pure engine and reproducible oracle

- [x] 2.1 Engine worker (maximum 2 hours; depends on 1.1): implement `rankNextStops` in `src/lib/rider/recommendation.ts` and `src/tests/next-stop.test.mjs`. Verify every comparator/reason code, boundary time, overdue/unknown grouping, priority, null/invalid coordinates, Haversine extremes, one/zero candidates, contract validation, permutation invariance and immutability with `node --test tests/next-stop.test.mjs` from `src`.
- [x] 2.2 Engine worker (maximum 2 hours; depends on 2.1): add `src/tests/fixtures/next-stop-100.mjs` and `src/scripts/benchmark-next-stop.mjs` using the independent construction and oracle in design.md. Verify all 100 expected IDs and winning reason from the unit suite; run the engine-only benchmark with 100 warmups/1000 measurements and return actual environment, command and p95 evidence to the coordinator. A threshold breach remains a failure to resolve, not a completed performance task.

## 3. Authorized server read and Rider view

- [x] 3.1 Server/UI worker (maximum 2 hours; depends on 1.1, parallel with 2.1): extend `src/lib/rider/service.ts` for full-shift recommendation reads using existing authorization and a consistent snapshot, exact Start eligibility, qualifying completion history and unavailable hub fallback. Own `src/tests/next-stop.integration.mjs` as well. Verify reads do not change database counts/sequence and exclude active, failed, successful, cancelled, closed, released or unauthorized work. Include abort eligibility, new redispatch stop, completion-time ordering, failed-before-arrival, older coordinate-bearing completion, released reference history, equal completion timestamp and cross-Rider/hub/shift exclusion cases. The focused test may wait for 2.1 to execute; no temporary fake engine is acceptable verification.
- [x] 3.2 Server/UI worker (maximum 2 hours; depends on 3.1 and 2.1): annotate `src/app/rider/shifts/[shiftId]/page.tsx` with Suggested and native View reason disclosure; touch existing `src/app/delivery.module.css` only if necessary. Verify first-deciding-signal text, missing/reference explanations, sole/empty/unavailable states, unchanged list order, alternate stop navigation and no accidental attempt creation. Test keyboard access and 360x800 plus desktop against a real authorized local instance; report actual observations, not inferred screenshots. Preserve stop-specific reads and existing F04 resume/Start flows.

## 4. Integrated checks and evidence

- [x] 4.1 Coordinator (maximum 2 hours; depends on 2.2 and 3.2): review combined diff and run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` from `src` after checking at least 8 GiB free physical memory. Start the verified build with `npm run start` and perform a smoke check. Resolve failures in owned files with workers; record actual command outputs and avoid simultaneous heavy jobs.
- [x] 4.2 Coordinator (maximum 2 hours; depends on 4.1): on a dedicated localhost UTC `veylo_demo` database only, run documented Prisma generation/validation, approved existing `npm run db:migrate`, opt-in demo/Rider seeds as needed, `npm run db:check`, and `node --env-file=.env scripts/probe-foundation.mjs`. Run `node --env-file=.env --test --test-concurrency=1 tests/orders.integration.mjs tests/shifts.integration.mjs tests/rider-start.integration.mjs tests/delivery-resolution.integration.mjs tests/next-stop.integration.mjs`. Confirm target guards and fixture compatibility first; never print private connection strings or reset shared data. Preserve actual failures as blockers until resolved.
- [x] 4.3 Coordinator (maximum 1 hour; depends on 4.2): create `docs/test/booyah-41/README.md` with source revision/dirty-state context, fixture/oracle rationale, exact commands, measured environment/p95/sample count, API/database/UI results and limitations. Run `src/node_modules/.bin/openspec validate booyah-41-next-stop-recommendations --strict`, relative-link/untracked-text inspection and `git diff --check`; append/read back factual PA4 AI usage entries. Hand back the concrete implementation for the parent's authorized independent reviews and sync/archive workflow; do not claim human review or PA4 acceptance.

## Dependency Graph and Edit Ownership

```text
1.1 --> 2.1 --> 2.2 ---------+
  |       |                 |
  |       +------> 3.2 -----+--> 4.1 --> 4.2 --> 4.3
  +-----> 3.1 -----^
```

The table is authoritative where the simplified graph groups edges:

| Owner | Exclusive files/responsibility | Dependencies |
| --- | --- | --- |
| Coordinator | Initial contract only, then handoff; tasks/evidence/AI-log append coordination; integrated verification | 1.1 before parallel work; 2.2 and 3.2 before 4.1 |
| Engine worker | `src/lib/rider/recommendation.ts`, `src/tests/next-stop.test.mjs`, `src/tests/fixtures/next-stop-100.mjs`, `src/scripts/benchmark-next-stop.mjs` | 1.1; internal 2.1 then 2.2 |
| Server/UI worker | `src/lib/rider/service.ts`, canonical shift `page.tsx`, optional `delivery.module.css`, `src/tests/next-stop.integration.mjs` | 1.1 for implementation; 2.1 before executing engine-dependent checks and 3.2 |

Workers must preserve each other's edits and return log facts to the coordinator or arrange serialized append operations; they must not concurrently rewrite this task list or the shared member log. No team responsibility assignment is implied by these temporary AI work partitions. Khánh's independent human review, restored PA4 handout comparison and BOOYAH-45 integration are external pending gates, not automated implementation checkboxes.

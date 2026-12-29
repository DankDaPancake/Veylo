# BOOYAH-47 — Shared Fixture Handoff
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

This handoff uses PA4 baseline `00556691af0f452676cb9c3e1e127d00807b80d1` and the [v0.1.1 contract examples](pa5-shared-data-contract-v0.1.json). All identities and notes are synthetic. The JSON is suitable for isolated in-memory tests. Integration code should map each relevant scenario to its actual DTOs and approved schema. The identifiers in the examples are fixture keys, not application credentials.

## Consumers and expected outcomes
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

| Consumer | Input | Expected outcome |
| --- | --- | --- |
| BOOYAH-48 (F01) | Active and inactive Administrators, active Dispatcher, and Riders with varying hub and activity | Deny staff administration for the inactive Administrator. Deny the Dispatcher order list to the active Administrator and allow the same-hub Dispatcher. Audit examples identify the actor, time, action and resource. The stop-transfer event points to the destination stop of a separate `NEW` Order with no attempt history. |
| BOOYAH-49 (F06) | Full note, partial note, timeout and a Dispatcher rejection | Expect a private draft on success, a missing-parking flag on the partial note, and manual fallback on timeout. On rejection, retain the raw note and published guide version and deny Rider access to the rejected draft. |
| BOOYAH-51 (F08) | One Order with a failed attempt by Rider A on 21 Dec and a successful retry by Rider B on 22 Dec | At the first local midnight cutoff, the Order remains in the cohort and the delivered count is zero. Across both dates, count one delivered Order and two attempt outcomes with 50% attempt success and a 15-minute average. Filtering by the first shift or Rider A keeps the delivered Order and shows only the failed attempt. Filtering by the retry shift or Rider B gives zero first-Start Orders, one successful attempt and a 10-minute average. Replaying attempt IDs preserves these totals. |
| BOOYAH-53 (QA) | All fixtures, an empty date window and an incomplete historical projection | Empty scope has zero counts and unavailable rates and duration. The null legacy outcome time cannot enter the outcome window or duration average. The legacy projection is a read-model test input. |

Check the JSON's `contractVersion` when importing cases. Version 0.1.1 keeps the existing file path and fixture IDs and assigns the retry to the second Rider. The reporting examples use UTC+07:00 and express midnight boundaries in UTC. Compare the F06 preparation mapping with the typed contract supplied by Nguyễn Thành Trung in BOOYAH-50 during integration. The outcome and audit action names in JSON are example labels. Production DTOs and action names have their own review.

## Run the fixture checks
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

From the repository root:

```powershell
cd src
node --test tests/pa5-data-contract.test.mjs
```

The test exercises the fixtures and computes deterministic reporting counts. Delivery proof is represented by metadata; the integrated QA run needs a valid synthetic image. Runtime authorization, actual AI inference, migrations and browser flows have their own integration evidence.

## Database verification procedure
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

### Observed PA4 baseline
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

On 11 December 2026, a disposable local PostgreSQL 18.6 cluster applied all four PA4 migrations from `00556691af0f452676cb9c3e1e127d00807b80d1`. Prisma generation, schema validation, connection check and all three seed commands succeeded. Re-deployment had zero pending migrations. Clean seed and replay returned the same selected row counts and the same digest of selected identifiers and relationships.

| Hub | User | Account | Order | Shift | ShiftStop | PublishedGuide | DeliveryAttempt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3 | 11 | 11 | 57 | 2 | 2 | 1 | 0 |

The original PA4 seed created zero attempts. The [13 December PA5 verification](PA5-storage-verification.md) added a synthetic Attempt and StartReceipt on the isolated upgrade database before applying the approved migration.

### Setup
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

Use two separate disposable local PostgreSQL clusters or ports, each with a fresh `veylo_demo` database and UTC timezone. Keep a private `DATABASE_URL` and synthetic Rider password in the process environment. Set `VEYLO_ENABLE_DEMO_SEED=1` and use a non-production environment. Before each lane, run `SELECT current_database(), current_setting('TimeZone')` and confirm it returns the intended local test database and UTC.

### Clean lane
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

1. Prepare the repository revision under test and install its locked dependencies with `npm ci` in `src`.
2. Set the private test environment and run `node node_modules/prisma/build/index.js generate`, `node node_modules/prisma/build/index.js validate`, `npm run db:migrate` and `npm run db:check`.
3. Run `npm run db:seed`, `npm run db:seed:pa4` and `npm run db:seed:rider` in that order. On the local PA5 candidate run `npm run db:seed:pa5` with the [private environment variables](PA5-storage-verification.md#reproduction).
4. Record the migration history and expected identity and business-row counts. Replay the migrations and seed sequence and compare stable IDs, relationships and counts. Any change to prior rows requires an explanation and a matching requirement.

### PA4 upgrade lane
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

1. On the separate cluster, run the clean preparation steps at PA4 `0055669` through the existing PA4 seeds. Add a known retained delivery attempt using the accepted PA4 API or integration fixture if the seed itself creates none.
2. Snapshot the PA4 Order IDs and hub/status mapping, Shift IDs with rider and hub, Stop IDs with Order and Shift, and Attempt IDs with Order, Shift and Stop. For a nonempty attempt fixture, preserve attempt state and recorded timestamps as well.
3. With the same isolated database, switch the verification checkout to the approved PA5 candidate, regenerate the Prisma client, run `npm run db:migrate` and apply the approved PA5 seed. Read back the old identifiers and state and compare with the pre-migration snapshot. Verify the new PA5 identities in isolation and replay the seed.
4. Record both exact SHAs, migration names, observed results and any gaps. PA4 baseline evidence covers the current migrations and seed only. PA5 clean and upgrade acceptance requires the approved PA5 change.

## Handoff and approval
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

See the [OpenSpec design](../../../openspec/changes/pa5-shared-data-contract/design.md) for the schema proposal and the [plan](../../management/pa5/BOOYAH-47-Implementation-Plan.md) for milestones. T02 hands off examples on 12 December. Đăng approved the local schema and seed on 13 December. Integration runs on 14–15 December, with shared navigation and T02 due on 15 December. The final ZIP is due on 17 December.

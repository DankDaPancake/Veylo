# BOOYAH-47 · Local storage verification, 13 December 2026 ICT
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Both disposable PostgreSQL databases passed the [approved storage checks](../../management/pa5/BOOYAH-47-Storage-Proposal.md). The upgrade preserved all 89 baseline rows compared across nine tables. Replaying the four seed scripts left all 19 application tables unchanged in each database.

## Inputs and isolation
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

- PA4 reference `00556691af0f452676cb9c3e1e127d00807b80d1`. Git comparison confirmed identical Prisma inputs, package manifest and PA4 fixture on development base `1440d06cbb1e4fa095e9a118bb275012080120f6`. The post-review upgrade rerun used the archived PA4 inputs and a separately generated PA4 client.
- Tested the [migration](../../../src/prisma/migrations/20261213000100_pa5_shared_storage/migration.sql) on that development base before commit. Its post-review SHA-256 was `46bc2b6785aa6a283a419b3a7fdd1e410baf8680506e7eda316d6cb8a42bd843`. Independent human review remains pending.
- Native PostgreSQL 18.6, Node 24.21.0 and Prisma 7.10.1. Two separate UTC clusters on loopback used ports 52551 (clean) and 52550 (upgrade) for the rerun. Each had its own `veylo_demo` database and synthetic data.
- The four unchanged migrations were `20261120000100_f02_shared`, `20261130000100_rider_start`, `20261130000200_delivery_resolution` and `20261130000300_f03_shift_planning`. The fifth was `20261213000100_pa5_shared_storage`.

## Reproduction
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Follow the [two-database setup](README.md#setup) with locked dependencies. Run commands from `src`. Use private process variables in a non-production shell. Set `DATABASE_URL` directly to the intended disposable loopback database without query parameters. Verify the host, port, database name and UTC before migration. Set `VEYLO_ENABLE_DEMO_SEED=1`. Use separate synthetic `VEYLO_PA4_DEMO_PASSWORD` and `VEYLO_PA5_DEMO_PASSWORD` values of at least 12 characters each and keep them unchanged for replay.

For clean installation, run the entire sequence with the candidate.

```powershell
node node_modules/prisma/build/index.js generate
node node_modules/prisma/build/index.js validate
npm run db:migrate
npm run db:check
npm run db:seed
npm run db:seed:pa4
npm run db:seed:rider
npm run db:seed:pa5
```

For upgrade, start with the four PA4 migrations and run through `db:seed:rider` on the separate cluster. The stock seeds create zero attempts. This run used the following synthetic SQL integration fixture before taking the baseline snapshot. It exercised persistence directly and did not invoke the Rider HTTP endpoint.

```sql
BEGIN;
INSERT INTO "DeliveryAttempt" (id, "hubId", "riderId", "shiftId", "stopId", "orderId", state, "startedAt")
SELECT 'qa-pa4-retained', s."hubId", s."riderId", s.id, t.id, t."orderId", 'STARTED', '2026-12-01T07:10:00Z'
FROM "Shift" s JOIN "ShiftStop" t ON s.id = t."shiftId" WHERE t.id = 'stop-pa4-a01';
INSERT INTO "StartReceipt" ("riderId", "orderId", "clientRequestId", "attemptId")
SELECT "riderId", "orderId", 'qa-t02-pa4-start', id FROM "DeliveryAttempt" WHERE id = 'qa-pa4-retained';
COMMIT;
```

Capture sorted keys and per-row digests for the nine tables below using the PA4 columns. Exclude passwords and token fields. With the candidate, regenerate the client, run `npm run db:migrate` and `npm run db:seed:pa5`. Compare the original keys and digests against the upgraded set before replay. Exclude the new nullable columns from this comparison.

For both databases, rerun migrations and all four seeds in order. Then verify the result with the [storage suite](../../../src/tests/pa5-storage.integration.mjs). The suite writes synthetic fixtures and must only run on the dedicated test databases.

```powershell
node node_modules/prisma/build/index.js migrate status
node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
node --test tests/pa5-storage.integration.mjs
```

## Observed results
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Stage | Hub | User | Account | Order | Shift | ShiftStop | DeliveryAttempt | StartReceipt | PublishedGuide |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| PA4 with retained attempt | 3 | 11 | 11 | 57 | 2 | 2 | 1 | 1 | 1 |
| Clean PA5 after replay | 3 | 13 | 13 | 57 | 2 | 2 | 0 | 0 | 2 |
| Upgraded PA5 after replay | 3 | 13 | 13 | 57 | 2 | 2 | 1 | 1 | 2 |

Both databases returned five applied migrations, no pending migration, no Prisma schema difference and 10/10 passing storage tests after review. Each contained three raw notes, three preparations, four drafts, two decisions, one publication version and one audit event. The [fixture mapping](../../management/pa5/BOOYAH-47-Storage-Proposal.md#proposed-fixture-mapping-for-both-lanes) adds two inactive users and preserves all old accounts.

- GPT-6.2 Astra flagged mismatched Rider guidance, manual drafts linked to AI preparations, whitespace-only identifiers and reasons, and a rejection test with unrelated field mismatches. A rolled-back SQL transaction reproduced the invalid writes before correction. The revised rejection test supplies the exact rejected content.
- The database now rejects changes that detach a versioned guide or diverge from its approved text. A transaction can supersede a publication and move the pointer to the next approved version together. The test forced the deferred check before rollback. Preparation errors may store only the matching failure category or null.

- The retained `STARTED` attempt still linked `order-pa4-a01`, `shift-pa4-a01`, `stop-pa4-a01` and receipt `qa-t02-pa4-start` at `2026-12-01T07:10:00Z`. All three hub service areas remained null. The PA4 guide retained its exact guidance and null publication pointer. A rolled-back legacy snapshot preserved unknown reviewer and publication time.
- The timeout kept its source without a draft. The incomplete draft retained the `parking` flag. Duplicate requests, mismatched hubs and notes, invalid facts, a rejected publication, source edits and audit rewrites failed as expected. Disabled opt-in and a changed PA5 password left the tables unchanged.
- The initial test counted review IDs with the wrong prefix. The corrected assertion checks each draft, revision and outcome. Full replay also exposed four unnecessary Rider timestamp updates. The [PA4 seed](../../../src/prisma/seed-pa4.ts) now leaves matching Riders untouched and refuses conflicting role, hub, activity, capacity or area. The final replay compared row digests across all application tables, including credential stability, without recording credentials.

The next integration check covers the F06 service transaction boundaries, real F07 mapping, Rider HTTP reads, transfer and retry scenarios, concurrency, audit failure recovery and shared navigation. Runtime QA and deployment remain separate.

## Forward storage integrity follow-up — 14 December 2026 ICT
Performed by: OpenCode GPT-6.2 Sol (AI-assisted for Lý Huỳnh Minh Đăng). Reviewed by: OpenCode GPT-6.3 Astra [1m] (static review of the initial diff; human review pending). Edited by: OpenCode GPT-6.2 Sol.

Đăng approved the [forward migration](../../../src/prisma/migrations/20261214000100_pa5_storage_integrity/migration.sql). The original migration is unchanged. On a database that has already applied the original migration, first run the [read-only preflight SQL](../../../src/scripts/pa5-storage-preflight.sql) against the intended database using the approved operator connection. It returns duplicate current versions, current versions without a matching Rider projection, and IDs of notes or drafts with invalid text. Review any results with the owner before deployment; the migration never picks a winner or rewrites evidence. Pause application writes during the preflight and deployment so the reviewed data remains current.

The PostgreSQL checks count Unicode code points and use the database locale's whitespace class; for example, the C locale need not classify nonbreaking spaces as whitespace. F06 validation still uses JavaScript `trim()` and UTF-16 length, and derives the address key at its own boundary. The storage suite exercises concurrency and transactional rollback with direct database writes. Persistent F06 service behavior and shared audit producer integration still need owner verification.

The disposable upgrade passed 13/13 storage checks, migration status and Prisma schema comparison. All 89 baseline PA4 rows and the retained PA5 application rows matched their pre-follow-up digests. A separate disposable copy returned all four expected preflight findings for deliberately invalid data. Applying the migration on that copy failed on the duplicate current versions and left both rows in place. The concurrency check also covers two attempts replacing the same predecessor and rollback after supersession and before projection replacement.

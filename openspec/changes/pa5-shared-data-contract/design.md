# Shared Data Contract Design
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

## Context
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
PA4 revision `00556691af0f452676cb9c3e1e127d00807b80d1` defines `User.role`, `User.hubId`, `User.isActive`, and stable relations from an Order to its ShiftStops and DeliveryAttempts. `PublishedGuide` is keyed by hub and normalized address. PA5 needs shared examples ahead of model and integration decisions.

## Goals and non-goals
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- Give F01, F06, F08 and QA reproducible examples with explainable expected results.
- Keep source note text, private drafts and published guidance as separate records. Keep Order and DeliveryAttempt aggregation separate.
- This change defines the shared interfaces and integration checks. Each feature owner implements their own routes, UI, adapter or reports.

## Decision 1 — Fixture envelope
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
Use a checked-in JSON document with a `contractVersion`, the exact PA4 `baselineSha`, and fictional logical IDs prefixed with `pa5-`. It lives with test data and can be loaded with standard JSON tooling. Release a new contract version when an incompatible key or scenario meaning changes. The fixture is an example and test oracle. It is neither an endpoint payload nor an executable database seed.

The adapter scenarios use semantic labels `success`, `missing-fact` and `timeout`. Nguyễn Thành Trung owns the typed F07 input/output for BOOYAH-50. The fixture records expected facts, uncertainty, fallback and visibility for comparison with that interface.

## Decision 2 — Local storage
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
Đăng approved the [13 December storage proposal](../../../docs/management/pa5/BOOYAH-47-Storage-Proposal.md) for two disposable databases. The outline uses Khánh's F06 implementation at `d138f67` and the fixtures from PR #44. Service integration and deployment remain separate.

The [schema](../../../src/prisma/schema.prisma) and [migration](../../../src/prisma/migrations/20261213000100_pa5_shared_storage/migration.sql) implement this storage scope. See [local results](../../../docs/test/pa5-fixtures/PA5-storage-verification.md).

| Area | Proposed change | Compatibility and verification |
| --- | --- | --- |
| Staff and hub | Reuse `User.role`, `hubId` and `isActive`. Add nullable `Hub.serviceArea` if T03 confirms it is the operating-hub field. Keep rider-level `User.serviceArea` distinct. | Existing accounts, session IDs and hub rows survive unchanged. T03 confirms the account lifecycle and the desired effect on existing sessions. |
| Location note | Add a raw note with its own ID, author ID, hub ID, normalized location key, original text and creation time. | A note is saved before preparation and remains readable to authorized users after timeout. The location key stays hub-scoped. |
| Preparation and draft | Add a preparation record keyed by note and request identity with outcome and timestamp. Add a private draft referencing the note, with draft origin, editable guidance, uncertainty flags, revision and review state. Timeout can persist preparation metadata with a null draft reference. | Replayed requests retain the same logical result. Manual drafts can reference the original note. F06 and F07 confirm field mapping and retry handling before service integration. |
| Review decision | Record the reviewed draft revision, Dispatcher ID, decision, decision time and rejection reason when applicable. | A rejection preserves the raw note and current published guide. The rejected draft stays private. A stale revision cannot overwrite a recorded decision. |
| Publication | Preserve the existing `PublishedGuide` composite key and guidance fields. Add an optional source-version reference and write publication history for new decisions with the accepted draft revision and reviewer identity. | Existing guides remain readable with null source provenance. Optimistic version checks prevent a stale approval from replacing a newer guide. |
| Audit | Add an append-only event with stable actor ID, server timestamp, action type and resource identity. Scope it to the relevant hub where applicable. Preserve actor identity if the account is later deactivated. | Record new publication, reassignment and attempt events in the same transaction as their relevant write if the owning handler supports it. Avoid guessing historical events or exposing private note content. |

**Approval requested after review** — Confirm the staff/hub field scope, note and draft relations, preparation replay identity, review history, published version compatibility, and the allowed audit action mapping. Reviewers should check existing-row compatibility and the effect of account deactivation before approving schema changes. F07 names, audit event names and route names remain pending their owning changes.

## Decision 3 — Reporting and migration evidence
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
Use the existing Order → ShiftStop → DeliveryAttempt relationships. Apply the UC19/P06 first-valid-Start cohort and cutoff rules to Orders. Attribute Attempt outcomes by finished time and executing shift or Rider. Filtering to the retry shift or its Rider yields an outcome and an empty first-Start Order cohort. The fixture also marks unavailable historical outcome time explicitly.

Run the evidence procedure in [the fixture handoff](../../../docs/test/pa5-fixtures/README.md). The clean and upgrade lanes use distinct disposable clusters or ports. The upgrade starts with PA4 seeds and snapshots existing data before applying an approved delta. The seed must be repeatable, leave existing rows intact and use the existing opt-in guards. The integration work compares readbacks before and after migration. Release acceptance requires both lanes on the approved change.

## Risks and sequencing
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- Compare the semantic examples with Trung's typed interface at the 14–15 December integration. The adapter handoff and approved schema/seed target are 13 December, with shared navigation due 15 December.
- Counting retries as new Orders skews F08. Retain Stop and Attempt IDs and check both cohorts against the hand calculation.
- Reusing an active database could touch other work. Verify the dedicated cluster, loopback URL and database identity before migrations or seeds.
- Open navigation routes only when their owning routes and role checks are available. Preserve current navigation during parallel feature work.

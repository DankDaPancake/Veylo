# PA5 architecture and verification
Performed by: Lý Huỳnh Minh Đăng (F01 and storage), Phạm Công Khánh (F06), Nguyễn Thành Trung (F07), with AI assistance. Diagram and synthesis by Codex for Trung. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**BOOYAH-55/56 · 15 December 2026 · Integration snapshot.** This [handoff](https://github.com/DankDaPancake/Veylo/issues/56) describes [dev at 976ddb36a438214eba7a492c900dc6a18fee590e](https://github.com/DankDaPancake/Veylo/commit/976ddb36a438214eba7a492c900dc6a18fee590e), including PRs #47–50. For the subsequent QA build `c60178d`, see the [Test Report](../../test/TestReport.md) and [current C4 diagrams](PA5-Architecture.md).

## Authorization and transaction boundaries
Prepared with AI assistance (source inspection). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

```mermaid
flowchart TB
  Admin["Administrator"] --> Guard["Admin workspace and API<br/>Active ADMIN required"]
  Guard --> Staff["F01 staff or hub change"]
  Guard --> Read["D4 audit query<br/>Scoped fields only"]
  Staff --> TxA["Prisma transaction A<br/>Mutation + AuditEvent"]
  Rider["Delivery Rider"] --> Note["F06 save raw note"]
  Note --> Prep["Dispatcher requests F07<br/>Private preparation"]
  Prep --> F07["F07 sanitized text<br/>Live or fixture"]
  F07 --> Draft["Draft or manual fallback"]
  Draft --> Review["Dispatcher review"]
  Review -->|Approve| TxB["Prisma transaction B<br/>Decision + version + projection<br/>+ AuditEvent"]
  Review -->|Reject| Private["Private decision"]
  TxA --> DB[("PostgreSQL")]
  TxB --> DB
  DB --> Read
  TxB --> Current["Current guide for<br/>same-hub Riders"]
  classDef gate fill:#e3f1ff,stroke:#216194,color:#102c44
  classDef tx fill:#dff4ed,stroke:#14715e,color:#143c32
  classDef local fill:#fff2d9,stroke:#a5690e,color:#503608
  class Guard,Review,Read gate
  class TxA,TxB,DB tx
  class Draft,Private,Prep local
```
[Rendered PNG](pa5-admin-guides.png)

<!-- pagebreak -->

## Audit producers and read access
Prepared with AI assistance (source inspection). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

The [Admin workspace](../../../src/app/admin/workspace.tsx) and [API handler](../../../src/app/api/admin/handle.ts) each check the active session and Administrator role. A hubless Administrator can use the configured operating hub. Dispatcher and Rider access require their own roles and hub membership. Administrator status grants neither role.

The [account](../../../src/lib/admin/accounts.ts) and [hub](../../../src/lib/admin/hub.ts) services pass their Prisma transaction to the [audit writer](../../../src/lib/audit/record.ts). A failed audit insert rolls back the change. The server supplies actor, action, timestamp, hub and resource identity. The [D4 query](../../../src/lib/admin/audit.ts) includes operating-hub events plus hubless User staff actions. It returns ID, actor ID, time, action, resource type and ID. It omits metadata and excludes events from other hubs.

| Producer | Event and resource | Verification boundary |
| --- | --- | --- |
| F01 | Staff creation, update or deactivation targets a User. Configuration changes target a Hub. | Check that the server derives the actor from the session. Force the audit insert to fail and verify that the staff or hub mutation also fails. |
| F03 | `shift-reassignment` identifies a Shift or ShiftStop. | Check the Dispatcher identity, time and affected resource for replacement and transfer. Replaying a completed change must not add another event. |
| F04 | `attempt-recorded` identifies a DeliveryAttempt. | Check the session actor and timestamp for the attempt transition. On a failed insert, verify the related order and proof state as well as the attempt. |
| F06 | `guide-publication` identifies the new GuidePublication. | Check that the recorded actor is the approving Dispatcher. The winning version must survive restart. A stale approval, rejection or failed transaction must not create a publication event. |

The [Admin integration tests](../../../src/tests/admin.integration.mjs) cover the read surface. The [shift](../../../src/tests/shifts.integration.mjs), [Start](../../../src/tests/rider-start.integration.mjs), [delivery](../../../src/tests/delivery-resolution.integration.mjs) and [guide](../../../src/tests/guides-persistence.integration.mjs) tests exercise the producers. Check both sides of the boundary. A correct row in the database does not by itself establish that the Admin response excludes private metadata.

<!-- pagebreak -->

## From field note to publication
Prepared with AI assistance (source and evidence comparison). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

The early [#51 handoff](https://github.com/DankDaPancake/Veylo/issues/51) observed fixture writes disappearing after restart. [PR #47](https://github.com/DankDaPancake/Veylo/pull/47) subsequently made Prisma the default. The [runtime](../../../src/lib/guides/runtime.ts) selects storage and normalization separately. Explicit fixture storage remains temporary. A fixture normalizer can run against real PostgreSQL.

1. The Rider saves a raw note before preparation. The [F07 binding](../../../src/lib/guides/adapters/f07-normalizer.ts) trims text, strips selected control characters and limits length to 500. Only the sanitized text enters the model payload. These steps do not guarantee removal of personal information. Use synthetic notes for evaluation.
2. The [service](../../../src/lib/guides/service.ts) scopes preparation retries by hub, note and request ID. A keyed lock spans repositories sharing the same Prisma client. The database enforces unique persisted identity. This does not demonstrate exactly one provider call across multiple processes.
3. The adapter derives a title from the location and guidance from supported excerpts. If facts are absent it labels uncertain excerpts or requests manual review. The [repository](../../../src/lib/guides/adapters/prisma-repository.ts) saves a successful private draft and preparation together. It stores field, kind and trimmed evidence in [encoded flags](../../../src/lib/guides/validation.ts). A missing flag uses a bare field and null evidence on readback.
4. Failure leaves the raw note in place with manual fallback and no linked draft. Timeout and invalid response persist as `timeout` and `invalid-json`. Cancellation, invalid input and provider failures collapse to `unavailable` and read back as `PROVIDER_ERROR`. The fine-grained live error does not survive every replay.
5. Approval checks draft revision and published version. One transaction records the decision, supersedes the prior version, writes the new GuidePublication, updates the PA4 PublishedGuide projection and records `guide-publication` for the new publication ID. An unversioned legacy guide becomes a superseded v1 snapshot on the first upgrade. Rejection leaves the Rider projection untouched.

**Developer verification.** [Khánh’s report](https://github.com/DankDaPancake/Veylo/issues/55#issuecomment-7708838959) at `d740ea5` covers forced audit rollback, concurrent approval and reading the publication after restarting Next.js with PostgreSQL 18.7 and fixture inference. The [later branch record](../../ai-log/PA5/Cee-Ka.md) adds storage 13/13, audit helper 1/1, persistence 1/1 and Admin 4/4. At the time of the handoff, the merged source matched `12feaa9` under `src`. [Standalone F07 evidence](../../test/booyah-50/evidence/Gemma-UC18.md) covers actual provider calls separately. The later QA run used fixture inference. It does not establish live provider quality.

<!-- pagebreak -->

## Contribution and evidence register
Performed by: AI-assisted preparation for Nguyễn Thành Trung, consolidation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**Receipt recorded for [#56](https://github.com/DankDaPancake/Veylo/issues/56).** These are separate records of Đăng’s contributions. They retain the original authorship, review scope and test conditions. Đăng’s account appears in the [Reflective Report](../../management/pa5/ReflectiveReport.md).

| Source | Evidence and limits |
| --- | --- |
| [Storage history, 311a8b0](https://github.com/DankDaPancake/Veylo/blob/311a8b0680d56de773fc6a6d751b403382fabcb5/docs/ai-log/PA5/DankDaPancake.md) and [integrity revision, 09e33df](https://github.com/DankDaPancake/Veylo/blob/09e33df949fb217643c17b3366b1783afec27bf9/docs/ai-log/PA5/DankDaPancake.md) | BOOYAH-47, [PR #49](https://github.com/DankDaPancake/Veylo/pull/49), merged at `add289e`. [Clean install and upgrade](../../test/pa5-fixtures/PA5-storage-verification.md) checked separately. Upgrade preserved 89 PA4 rows. The follow-up suite passed 13/13 on a disposable upgrade. |
| [F01 baseline, 66e57f9](https://github.com/DankDaPancake/Veylo/blob/66e57f9a80945b3d1ebae02a4b5c7059652ec84d/docs/ai-log/PA5/DankDaPancake.md) and [integrated record, 3256363](https://github.com/DankDaPancake/Veylo/blob/32563637f5e938e87c1f6e91f0f05ece640a1881/docs/ai-log/PA5/DankDaPancake.md) | BOOYAH-48, [PR #50](https://github.com/DankDaPancake/Veylo/pull/50). Đăng directed the work. GPT-6.2 Sol assisted implementation and verification. GPT-6.3 Astra’s D3/D4 static review identified filter handling and test gaps. The developer record separately documents browser reproduction and fixes. |
| [Local integration report, #51](https://github.com/DankDaPancake/Veylo/issues/51) | Unpublished tree `b295afb4`. Two combined batches returned 40/41 and 21/22. Isolated reruns passed Admin 5/5 and Rider 1/1. One Windows unit test failed and one was skipped. These observations belong to that local tree. |
| [N18 follow-up, #57](https://github.com/DankDaPancake/Veylo/issues/57) and [producer record](../../ai-log/PA5/DankDaPancake.md) | Developer tests recorded Start 6/6, delivery resolution 5/5 and shifts 7/7. Forced audit failures covered rollback. The separate F06 persistence test checked the real publication producer. Seed events alone cannot prove transactional behavior. |

**Verification scope.** The [Test Report](../../test/TestReport.md) records the environment and results for the integrated build. The developer checks above retain their original revisions and scope.

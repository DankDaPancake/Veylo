# BOOYAH-47 · PA5 storage proposal and implementation plan
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

**Decision recorded · 13 December 2026 ICT.** Lý Huỳnh Minh Đăng explicitly approved the six tables, two nullable columns, migration and synthetic seed below for two isolated local test databases. This decision follows the [PR #44](https://github.com/DankDaPancake/Veylo/pull/44) fixture handoff and the separate D1–D2 approval. Shared deployment, D3–D4 UI and F07 API changes remain outside this approval.

**Goal** — Keep source notes, draft preparation, review decisions and published versions recoverable after restart. Keep PA4 readers and historical records working.

**Architecture** — Store each source once. Persist private draft state separately from the current public projection. Use a short transaction for each business write. Keep network inference outside transactions.

**Tech stack** — PostgreSQL 18, Prisma 7.10.1, TypeScript and Node.js 24. Reuse the current dependency lock.

**Spec** — [Shared data contract](../../../openspec/changes/pa5-shared-data-contract/specs/shared-data-contract/spec.md), [F06/F07 use cases](../../analysis-and-design/use-cases/UC-F06-F07-Guides.md), [Vision](../../requirements/VisionDocument.md) FR-01-4/5, FR-06-1–4, FR-07-1–3, N06–08, N12–13 and N18. Use the existing [T02 checklist](../../../openspec/changes/pa5-shared-data-contract/tasks.md) for execution. The steps below refine those tasks.

## 1. Inputs and decision boundaries
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Source | Verified input | Consequence |
| --- | --- | --- |
| [Development baseline](https://github.com/DankDaPancake/Veylo/commit/1440d06cbb1e4fa095e9a118bb275012080120f6) | The PA4 [schema](../../../src/prisma/schema.prisma) still has four migrations and a three-field PublishedGuide keyed by hub and address. | Base implementation on this revision or a reviewed successor. Keep the [PA4 upgrade input](https://github.com/DankDaPancake/Veylo/commit/00556691af0f452676cb9c3e1e127d00807b80d1) separate. |
| Khánh's [PR #47 types](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/types.ts) and [runtime](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/runtime.ts) | F06 uses a fixture repository, simulated adapter and memory audit logger. It also reads legacy guides from PostgreSQL. | Bind persistence behind the existing interfaces. Switch a deployment to one durable source. A failed database lookup must not silently load examples. |
| [Service](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/service.ts#L131-L197) and [publication call](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/service.ts#L245-L275) | The draft and preparation are separate calls. Publication returns before the audit write. | Khánh and Đăng must agree on a transaction boundary for each pair. A database adapter alone cannot ensure atomicity across these calls. |
| [Input validation](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/validation.ts#L187-L205) and [fixture repository](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/adapters/fixture-repository.ts#L160-L181) | Note submission accepts an optional request ID. Preparation accepts only a simulated outcome. | Preserve existing note replay. Agree on a separate preparation request key with Khánh and Trung. Never treat the note ID as a unique preparation ID. |
| [BOOYAH-50](https://thaikiet291006.atlassian.net/browse/BOOYAH-50) | No published F07 branch or reviewed adapter revision was verified on this check. | Capture the actual input, outcome and error examples before freezing the F07 mapping. Keep provider details behind the adapter. |

**Review order.** Đăng owns shared schema, migrations, seeds and navigation. Khánh reviews T02 and owns F06 service wiring. Trung confirms F07 mapping. Kiệt reviews the F01 changes and Hải executes integrated QA. D3 hub editing, D4 audit filters, production rollout and publication of a PR require their own applicable decisions.

## 2. Proposed additive database delta
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Add two nullable columns and six tables. Use text IDs consistent with PA4 and server-generated UTC timestamps at millisecond precision. Fields below are required unless suffixed with `?`. Use restrictive foreign keys for historical actors and sources, no cascading deletion. Recheck active role and hub from authenticated state on each write. A later role or hub change must not rewrite historical scope.

| Object | Fields and constraints | Compatibility |
| --- | --- | --- |
| Existing `Hub` | Add `serviceArea?` as text. | Leave existing rows null. Keep code, name, ID and `User.serviceArea` intact. No additional operating hub or deactivation workflow. |
| Existing `PublishedGuide` | Add `currentPublicationId?`. When set, reference the publication with the same ID, hub and address. Keep the existing composite primary key and `guidance`. | Null marks a legacy projection. Write the pointer and guidance together. Existing PA4 read paths keep working. |
| `LocationRawNote` | `id, hubId, authorId, location, addressKey, rawText, clientRequestId?, createdAt`. Reference Hub and User. Unique `(hubId, authorId, clientRequestId)` for supplied keys. Index `(hubId, createdAt, id)`. | Preserve original submitted text after existing input validation. Derive the address key on the server with F06 normalization. Same key and same normalized address/text returns the existing note. Changed payload returns 409. Null keys remain independent. |
| `GuideDraft` | `id, hubId, noteId, origin, status, title, guidance, facts, uncertainty, revision, createdById, updatedById, createdAt, updatedAt`. Require a same-hub note and valid actor IDs. Use JSONB for validated arrays of field/excerpt pairs, text array for flags and a positive integer revision. | Derive location and address from the immutable note. Origin is AI or MANUAL. Start UNAPPROVED at revision 1. Only unreviewed drafts can be edited. Approval and rejection are terminal. No public visibility flag on a draft. |
| `GuidePreparation` | `id, hubId, noteId, requestId, adapterName, mode, outcome, draftId?, manualFallback, uncertainty, errorMessage?, preparedAt`. Unique `(hubId, noteId, requestId)`. A linked draft must belong to the same note and hub. | Store fixture/live mode separately from outcome. Only a successful or incomplete candidate links to an AI draft. On timeout or controlled failure preserve the note, set fallback and leave the draft link null. Store a safe error category only. |
| `GuideReviewDecision` | `id, hubId, draftId, draftRevision, reviewerId, outcome, reason?, decidedAt`. Unique draft ID. Bind to the final same-hub draft revision. Require a nonempty rejection reason. | Keep the post-decision revision used by PR #47. Derive the published ID/version from the linked publication. A rejected decision has no publication. |
| `GuidePublication` | `id, hubId, addressKey, version, location?, title?, guidance, decisionId?, publishedAt?, supersededAt?`. Unique `(hubId, addressKey, version)` and unique non-null decision ID. Use positive versions. | Every new publication requires an approved decision, location, title and server time. Derive publisher, note, draft and revision via that decision. A legacy snapshot may have unknown provenance and time. Only the current pointer determines which version a Rider sees. |
| `AuditEvent` | `id, actorId, hubId?, action, resourceType, resourceId, occurredAt, metadata?`. Reference User and optional Hub. Index `(hubId, occurredAt, id)` and `(actorId, occurredAt)`. Use append-only application privileges and reject updates and deletes. | Record verified actor, timestamp and resource in the owning transaction. Validate resource scope per action. Allow only agreed metadata. No raw note, password, token, recipient data, proof or arbitrary provider output. |

Add matching unique keys for the referenced composite foreign keys. In particular, bind a draft to `(noteId, hubId)`, a preparation's optional draft to `(draftId, noteId, hubId)`, a decision to `(draftId, hubId, draftRevision)`, and the public pointer to `(currentPublicationId, hubId, addressKey)`. Use the transaction to verify decision outcome and source address before publication. Do not add a reverse publication FK to the decision. The decision can be inserted before the publication without a circular dependency.

## 3. Transaction and compatibility rules
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

1. **Note submission.** Commit the note before calling AI. Resolve concurrent identical submissions using the database uniqueness rule and a fresh read. Preserve the source even if the adapter or draft write fails. Never send a database row directly to a provider.
2. **Preparation.** Propose an optional request identity at the F06 boundary, generated once per intended preparation and reused on retry. When absent, generate a distinct identity per call. This provides no retry guarantee to a caller that omits the key. A matching stored result is replayed. Otherwise run the adapter outside the transaction. Persist the result and optional draft in one transaction, rolling back a losing concurrent insert before reading the winner. This prevents duplicate persisted drafts. It does not guarantee a single upstream AI call.
3. **Outcome mapping.** Compare Trung's actual examples with the F06 outcomes `success`, `missing-fact`, `timeout`, `invalid-json`, `quota-exhausted` and `unavailable`. Preserve uncertainty flags and verbatim support for facts. Failure permits a separate manual draft. No outcome publishes automatically. Keep the Vision 20-second timeout and test manual availability within 10 seconds of failure. Fixture timing provides no live-model evidence.
4. **Review.** Check the acting Dispatcher and hub, lock the draft and compare expected revision and UNAPPROVED status. A successful decision increments the revision exactly once. Record the resulting revision on both approval and rejection, matching [the F06 behavior](https://github.com/DankDaPancake/Veylo/blob/d138f67c750532eb0f8f9473dfcc174d84f60c09/src/lib/guides/adapters/fixture-repository.ts#L298-L411). A stale or repeated decision returns 409 with no new event. A rejection leaves the guide unchanged.
5. **Publication.** Lock the current projection for the hub and address. If absent, require expected version 0. Use the unique publication key to resolve concurrent first publication, mapping the loser to 409. For an existing projection require the current version. Commit decision, supersession, new version, projection and one `guide-publication` audit event together. Return the event to the service without calling a second logger. A failing audit insert rolls back the entire publication. Metadata follows PR #47 and references the immutable publication ID.
6. **Legacy behavior.** Treat a PA4 projection without a pointer as logical version 1, consistent with the old Rider view. Include that version in the Dispatcher comparison. On first replacement, snapshot its original guidance under version 1 and create version 2. Do not invent a PA4 author, date, decision or audit event. Allow an unknown date in the legacy reader. Preserve old direct links and return the current same-hub version with supersession indication. If normalizing existing keys creates a collision or changes a PA4 lookup, stop and report the affected keys before migration.
7. **Other audit producers.** F01 owns the audit helper and F03/F04 wiring. Pass the session actor through shift reassignment, transfer, redispatch and each delivery-attempt transition. Use the destination stop for transfers, Shift for Rider replacement and Attempt for its own transitions. Replays do not append events. Preserve Order and Attempt identities. D4 action names and read filters remain subject to review.

## 4. Migration and seed plan
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

- [x] **2.1 · Đăng · 1.5h estimated.** Verified the PA4 inputs on `1440d06`, recorded approval for local storage and inspected the [additive SQL](../../../src/prisma/migrations/20261213000100_pa5_shared_storage/migration.sql). The four historical migrations are unchanged. Confirm live F07 mapping under 3.1.
- [x] Add `src/prisma/seed-pa5.ts` and `db:seed:pa5` entry in `src/package.json`. Reuse the loopback, explicit opt-in, non-production and database-name checks. Verify UTC and use one transaction. Missing dependencies or a conflicting synthetic identity must stop the run. Never overwrite real rows or reset an edited account on seed replay.
- [x] Use the [v0.1.1 fixture](../../test/pa5-fixtures/pa5-shared-data-contract-v0.1.json) as the expected-results source. Map logical hub A to the PA4 scenario hub `hub-pa4-a` (code `pa4-a`) and B to the existing isolation hub resolved by code `hub-b`. Reuse matching scoped identities by stable ID or known fixture email. Keep hubless Admin and inactive cases distinct. Reject unexpected identity, role or hub mismatches. Resolve test-only data from the seed manifest, never assume JSON aliases are actual database IDs.
- [x] Seed three notes, three preparation outcomes, two private AI drafts, a rejected draft and a separate approved synthetic source for the current guide. The approved draft must be distinct from the two unreviewed candidates. Use the fixture's existing publication identity and synthetic event time. Keep the timeout draft absent until a separate manual action. Do not manufacture PA4 history. Keep unrelated legacy missing outcomes as test projections.
- [x] **2.2 · Đăng · 1h estimated.** Ran both [local database checks](../../test/pa5-fixtures/PA5-storage-verification.md) and verified all 89 compared PA4 rows. Used the handoff's SQL integration fixture option for the Attempt and StartReceipt. HTTP coverage remains open.
- [x] **3.1 · Đăng · 1h estimated.** See the [17 December ICT integration closeout](Dang-PA5-Integration-Handoff.md#booyah-47-storage-navigation-and-f07-alignment) for F07 mapping, F06 restart readback, role-specific entry points and QA evidence by tested SHA. For integrated transfer and retry checks, use valid synthetic Order, Stop, Attempt and proof fixtures and record results with the corresponding feature and QA evidence. These estimates come from T02 and exclude review, waits and rework.

**Recovery.** Before upgrade retain the disposable baseline and its manifest. Roll back failed business transactions. On migration or replay failure preserve the evidence, restore the isolated baseline and retry on a fresh copy. Never delete shared history or reset an existing team database. Rollout to shared environments requires its own authorization, backup and recovery procedure.

### Proposed fixture mapping for both lanes
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Contract alias | Database lookup or proposed new row | Required check |
| --- | --- | --- |
| `pa5-admin` | Resolve the existing demo Administrator by `admin@example.test`. | Active, ADMIN, no hub. |
| `pa5-dispatcher-a`, `pa5-rider-a`, `pa5-rider-b` | Reuse `dispatcher-pa4-a`, `rider-pa4-a`, `rider-pa4-b` from the [PA4 fixture](../../test/pa4-fixtures/f03-f04-contract-v0.1.json) in that order. | Active in `hub-pa4-a` with matching roles. |
| `pa5-rider-other-hub` | Resolve `rider-hub-b@example.test` by email. | Active RIDER in the existing hub with code `hub-b`. |
| `pa5-admin-inactive`, `pa5-rider-inactive` | Create two disabled synthetic accounts with these stable IDs, unique synthetic emails and independently hashed local credentials. | Administrator is hubless. Rider belongs to `hub-pa4-a`. The old inactive Rider belongs to a different hub, so reusing it would conflate inactivity with cross-hub denial. |

Before any integration mutations, count only the new scenario records by manifest ID. Expect two new users and two credentials, three notes, three preparations, four drafts (two unapproved, one approved, one rejected), two decisions, one version, one additional current projection and one publication audit event. Expect no new hub or change to PA4 Order, Stop or Attempt counts from this seed. Verify the missing-fact flag is `parking`. Replaying the seed must leave the same IDs, links and original timestamps. Keep extra transfer, attempt and manual-fallback scenarios separate from this count.

## 5. Required evidence before closeout
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

The status column captures the storage proposal stage. See the [Task 3.1 integration closeout](Dang-PA5-Integration-Handoff.md#booyah-47-storage-navigation-and-f07-alignment) for the later evidence and the limits of the live provider coverage.

| Gate | Expected observation | Current status |
| --- | --- | --- |
| AC1 · F06 and F07 | Real adapter success, missing fact and timeout survive restart. Test retry, manual fallback and rejection. Inject a failure after draft creation and before preparation completion. No orphan draft remains. | Local fixtures passed. Live adapter and F06 transactions pending. |
| AC2 · installation and upgrade | Both independent lanes pass. Compare snapshots including the retained PA4 Attempt, rerun seed and verify old Rider reads. | Clean and upgrade passed locally. Legacy database read passed. Rider HTTP check pending. |
| AC3 · shared examples | First-start versus outcome totals retain one Order and two Attempts across two Riders. Verify the empty window and unavailable historical times. Record the approved delta separately. | Shared examples available. Integrated transfer and retry tests pending. |
| N07 and N13 | Reconcile 50 concurrent note submissions and 50 attempt replays with no loss or duplicate completion. Exercise 20 publication and access boundaries including unapproved, rejected, stale and cross-hub reads. | Pending integrated tests |
| N18 | Fail an audit write during approval, verify no publication survives, then retry and verify exactly one event. Verify reassignment and attempt history after actor deactivation. | Pending D4 and integrated tests |

The following read-only checks established the inputs before local implementation. Run the Git comparison against the original base to reproduce it.

```powershell
node --test src/tests/pa5-data-contract.test.mjs
& ./src/node_modules/.bin/openspec.cmd validate pa5-shared-data-contract --strict
git diff --exit-code 1440d06cbb1e4fa095e9a118bb275012080120f6 00556691af0f452676cb9c3e1e127d00807b80d1 -- src/prisma src/package.json docs/test/pa4-fixtures/f03-f04-contract-v0.1.json
```

# BOOYAH-48 — F01 design for review
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

## Context
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
At the [pinned baseline](../../../docs/management/pa5/Dang-PA5-Work-Plan.md), shared guards read role and hub without rechecking `isActive`. The D1–D2 implementation of the [delta](specs/staff-hub-audit/spec.md) checks current eligibility. The fixture includes an Administrator without `hubId`. The database already has unique user email, role, status and optional hub membership. The Rider's `User.serviceArea` is distinct from any operating-hub setting. No PA4 audit table exists.

## Decisions and approval scope
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
On 13 December 2026 ICT, Lý Huỳnh Minh Đăng explicitly approved D1–D2 for the first implementation slice with synthetic data and no schema changes. The reviewed inputs are the first-slice table in design blob `8fdfd45` and the account and session requirements in spec blob `837a609` on baseline `6ce809c`. On 14 December he approved [D3–D4 for F01](../../../docs/management/pa5/BOOYAH-48-D3-D4-review.md) using the existing [T02 storage](../pa5-shared-data-contract/design.md) on local synthetic data. Independent human review remains pending.

| ID | Proposed behavior | Effect and compatibility |
| --- | --- | --- |
| D1 · UC01–02 · approved | An active Administrator may manage accounts without a hub. Dispatchers and Riders require membership. Provision by email and initial password, with public sign-up disabled and unfinished shifts protected as specified below. | Reuse existing User and Account records. Additional hubs in the local demo are isolation fixtures. |
| D2 · UC01–02 · approved | Check active status, role and scope at each protected operation. Reject ineligible sign-ins. Revoke all target sessions on confirmed deactivation and use current permissions immediately. | Revoked sessions return 401. Wrong-role users receive 403. Preserve scoped-resource behavior and use the existing home fallback with an allowlisted account route. |
| D3 · UC03 · approved | Require `VEYLO_OPERATING_HUB_CODE`. Edit only the name and optional service area; blank area clears to null. | Reuse T02 `Hub.serviceArea`. No deactivation, fallback hub or Rider updates. |
| D4 · UC04 · approved for F01 | Record staff and hub changes atomically. Filter the configured hub's events and hubless staff operations by actor ID, action and inclusive ICT dates. | Reuse append-only T02 events without backfill. F06 publication and integrated N18 verification remain pending. |

## Approved first implementation slice
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Use existing User, Account, Session and Shift fields on a disposable local database with synthetic accounts. No migration is needed. Where the original options above differ, the approved first-slice table governs D1–D2.

| Operation | Proposed decision | Evidence before integration |
| --- | --- | --- |
| Provision an account | An active Administrator supplies a name, email and initial password via the internal form. Use the existing credential mechanism. Keep public sign-up disabled. Do not log, echo or retain a plaintext password. | Duplicate or invalid input leaves neither a partial User nor a credential. Verify delivery arrangements separately before using real accounts. |
| Assign access | Permit an active hubless Administrator. Require a valid hub for operational roles. Preserve the existing hub isolation tests. Reject changes to the acting Administrator's own role or active status on the server. | Exercise the proposed [UC02 cases](../../../docs/test/PA5-UC02-cases.md) with active, inactive and wrong-role actors. Changing role cannot implicitly assign a shift or grant Rider capacity. |
| Protect unfinished work | Reject a Rider's role change, hub change or deactivation while any linked Shift is `DRAFT` or `PUBLISHED`. A completed shift alone does not block the action. | Compare account and assignment state before and after each denied change. Recheck eligibility in the write transaction so simultaneous planning cannot strand an assignment. Preserve completed history. |
| Change access | Recheck current eligibility for each protected request. On confirmed deactivation revoke all target sessions. Sign-in failure stays generic. A revoked session returns API 401. A valid session without permission returns 403. | Reuse two separate sessions after a confirmed lock. Check both are denied, a new sign-in fails and the acting Administrator retains access. |

## D1–D2 implementation and proposed extensions
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- In `src/lib/auth/server.ts`, `require-role.ts` and `require-hub-role.ts`, share an eligibility check backed by the current account. Keep the Dispatcher-specific F02 guard separate. Check both page and API access, including direct URLs. Preserve 401 for expired/missing sessions, 403 for authenticated forbidden actions and existing resource concealment where applicable.
- The accounts, hub and audit pages under `/admin` and APIs under `/api/admin` require an active Administrator and loopback `veylo_demo`. Home resolves access at request time. Hub writes lock the actor and configured hub before comparing values. The audit writer sets the time when recording the mutation after lock acquisition. The audit reader excludes metadata and sorts by descending time and ID. The page and API both use the first value of a repeated filter key.
- Audit reads fetch up to 101 scoped matches and return up to 100. The extra row determines whether to offer Older events and send `Link: rel="next"` with the unchanged JSON array. The cursor encodes the last row's UTC millisecond time and ID. The next query intersects the existing visibility and filter predicates with a strict older-than bound. A cursor carries position only; it grants no access. Submitting the filter form starts at the newest results again.
- For UC02 invalid account data, `src/lib/admin/policy.ts` trims and lowercases email, then uses Zod's `email()` validator, matching Better Auth sign-in. This rejects consecutive dots in the local part before any write. `src/lib/admin/accounts.ts` creates the User and credential in one transaction. The [UC02 evidence](../../../docs/test/PA5-UC02-cases.md) covers rejection without partial records and preservation of completed delivery history.
- Put policy, validation and persistence in `src/lib/admin/{policy,accounts,hub,audit}.ts`. Resolve the session before a write. Validate the target and scope again during the write, reject self-deactivation and map conflicts to field errors. Render pending, validation, confirmation, empty and denial states without exposing account secrets.

## Proposed audit interface and coverage
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
The writer in `src/lib/audit/record.ts` is `recordAudit(tx, actorId, { action, resourceType, resourceId, hubId })`. The server derives the actor from the verified session and resource scope from persisted data. Store immutable actor ID, action and server time. Never accept an actor or timestamp from a form. Use the same transaction as the accepted transition. Roll back on audit failure. Preserve the producer's existing replay behavior without adding another entry.

The writer accepts `guide-publication` with `resourceType: "GuidePublication"`, the persisted publication ID and its hub. Its optional metadata uses the PA5 seed's provenance fields: `guideVersion`, `addressKey`, `sourceNoteId`, `sourceDraftId` and `sourceDraftRevision`. Derive these fields from the persisted publication and its sources. The helper test verifies provenance and transaction rollback; live producer wiring and rollback of a complete publication remain integration work.

| Producer | Integration to inspect | Verification |
| --- | --- | --- |
| Đăng · F01 | Account create, role or hub edit, confirmed deactivation and saved hub changes | Match the saved resource to the acting Administrator, including after the actor becomes inactive. |
| Đăng · F03 | `src/lib/shifts/service.ts` rider replacement and stop transfer. Carry the session actor from the calling route alongside hub context. | Compare before/after assignments and actor. Cover stale writes and denial. |
| Đăng · F04 | `src/lib/rider/service.ts` start, `src/lib/delivery/events.ts` attempt transitions and `src/lib/delivery/dispatch.ts` failure resolution. Inventory arrival, success, failure, abort and reassignment paths, including internal transitions. | Match each accepted event to the actual Attempt or reassignment. Keep Order and Attempt identities separate. Check retries, replay and conflicts. |
| Khánh · F06 | Call the agreed helper inside guide publication. Đăng supplies the interface and integration assertion. | Compare publication version and Dispatcher ID. A saved draft or rejected review produces no publication event. |

F03/F04 use the shared fixture's action names. A Rider replacement writes `shift-reassignment` for the persisted `Shift`; a transfer or redispatch writes it for the newly placed `ShiftStop`. An attempt writes `attempt-recorded` for its `DeliveryAttempt` ID at Start and on each actual state transition (`ARRIVED`, `SUCCESSFUL`, `FAILED`, `ABORTED`), with the persisted state in metadata. Terminal closure remains a separate `FailureResolution` with its Dispatcher ID, decision and timestamp. It does not produce a reassignment event. The audit list retains its existing hub scope and omits metadata. These hooks do not backfill prior operations.

## Storage proposal for T02 review
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

This proposal concerns F01 only. T02 owns the reviewed migration. No migration or seed is included here.

- D3 would add nullable text `Hub.serviceArea`. Leave existing values unset on upgrade. An Administrator edits the configured operating hub's name and optional service area. Reject blank names and unknown hub codes. Keep the existing hub ID, code and Rider-specific service areas unchanged. No hub deletion or deactivation is proposed.
- D4 would add an append-only `AuditEvent` with a generated text primary key, required `actorId` referencing User and optional `hubId` referencing Hub. Restrict deletion and key changes for referenced rows. Store required action, resource type, stable resource ID and a server-generated UTC instant at millisecond precision. Index time with event ID for deterministic order. Protect recorded rows from updates and deletes by the application. No historical backfill.
- Use the persisted Shift ID for Rider replacements, destination stop ID for transfers and redispatch, and DeliveryAttempt ID for each start, arrival, success, failure or abort. Preserve the triggering actor. A terminal closure is a distinct resolution, never a reassignment. For a published guide agree with Khánh on a stable version identity for its existing composite key. Never use the synthetic guide alias as a real database key.
- Filter by exact actor ID, action and ICT calendar dates. Include both selected dates by applying a UTC half-open interval from the first local midnight to the midnight following the final date. Reject reversed ranges. Verify both midnights and repeated timestamps. A display conversion must leave the stored UTC value intact.
- On two disposable databases, verify a clean install and a PA4 upgrade with existing data. Compare foreign keys and preserved actor IDs after deactivation, reject audit edits and confirm transaction rollback on audit failure. If the candidate fails, retain the test results and restore the isolated baseline. Never drop shared audit history as a recovery step.

## Verification and rollback
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
Use synthetic cases and an isolated database. Compare the count and identity of expected transitions with audit rows for every producer. Test injected audit failure and replay. Preserve original history through account edits. Verify the read API cannot edit or delete events. If a required producer is missing, report N18 as incomplete. If storage fails validation, discard the disposable test database, retain evidence and return to the pinned build. A shared deployment or rollback requires a separate decision.

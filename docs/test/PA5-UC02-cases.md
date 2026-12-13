# PA5 functional test cases — UC02 Manage User Accounts
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Draft contribution to [BOOYAH-52](https://thaikiet291006.atlassian.net/browse/BOOYAH-52) from [BOOYAH-48](https://thaikiet291006.atlassian.net/browse/BOOYAH-48). Trần Lê Hải consolidates the cases and owns execution, defect tracking and retests under [BOOYAH-53](https://thaikiet291006.atlassian.net/browse/BOOYAH-53). No run or human review is claimed.

## Setup and traceability
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Use the [pinned baseline](../management/pa5/Dang-PA5-Work-Plan.md), [UC02 screens S02-01–06](../analysis-and-design/use-cases/UC-F01-Access.md), [F01 scenarios](../../openspec/changes/booyah-48-staff-hub-audit/specs/staff-hub-audit/spec.md) and [D1–D4](../../openspec/changes/booyah-48-staff-hub-audit/design.md). Confirm pending policy choices and the integrated revision before execution.

- Reset an isolated candidate before each row. Map [fixture v0.1.1](pa5-fixtures/pa5-shared-data-contract-v0.1.json) keys to actual synthetic records. The JSON contains no usable credentials. Use separate browser profiles for the Administrator and target account.
- Use `pa5-admin` for account maintenance and `pa5-hub-a` as the operating hub. Use `pa5-hub-b` only to check isolation. Prepare a disposable synthetic target `uc02-target@example.invalid` with no assigned work for edits. This is supplemental setup outside the shared JSON. For creation cases the address must be unused.
- Supply valid values for every field except the one under test. Read the saved account from a fresh request and compare persistent state to the precondition. For accepted changes check the audit actor, action, resource and time against the actual write. For denials verify no partial mutation or successful audit event. Do not store passwords, session tokens or personal data in evidence.
- Preserve the ten columns of the [draft Test Plan](https://github.com/DankDaPancake/Veylo/pull/46). Record the tested SHA in Remark on execution. Leave Status unset for blocked cases and give the reason in Remark. Only executed cases receive Pass or Fail. Every failure needs its actual result and a linked defect ID.

## Test cases
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Function/Feature ID | Case ID | Test case name | Test step | Expected Result (ER) | Actual Result | Status | Tester | Tested Date | Remark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC02 | UC02-01 | List accounts as a hubless Administrator | Active `pa5-admin` with no hub. Sign in, open Accounts and reload. Inspect `pa5-dispatcher-a` and `pa5-admin-inactive`. | The list opens. The Dispatcher belongs to hub A and the inactive Administrator is visibly inactive. Credentials are absent. | | | | | FR-01-2/3 · D1 |
| UC02 | UC02-02 | Create an eligible Dispatcher | `pa5-admin`, unused target address. Choose Create, enter a valid synthetic name and identifier, select Dispatcher and hub A, save once and reload. | Exactly one active Dispatcher exists with the supplied identifier and hub. The change has an audit record. | | | | | FR-01-3 · D1/D4 |
| UC02 | UC02-03 | Remove previous privileges after a role change | Active target Dispatcher at hub A, no work. Verify Orders access in its own session. As `pa5-admin`, change it to an eligible Rider and save. Retry Orders in the old session and after fresh sign-in. | The stored role is Rider. Neither request reveals Orders. An authenticated Rider receives 403 from the Orders API. | | | | | FR-01-2/3 · D1/D2 |
| UC02 | UC02-04 | Assign a missing hub | Synthetic target Dispatcher with no hub. Confirm protected access is unavailable. As `pa5-admin`, assign hub A, save and reload. Sign in as the target and inspect Orders. | The target has hub A access after sign-in. No other hub's orders appear. | | | | | FR-01-2/3 · D1 |
| UC02 | UC02-05 | Reject duplicate account | `pa5-admin` and existing `pa5-dispatcher-a`. Choose Create, enter the existing account's email with a distinct name and submit. | An identifier error appears. Safe input remains. The existing name and account count are unchanged. | | | | | UC02 2a |
| UC02 | UC02-06 | Reject malformed email | `pa5-admin`, new account form. Submit `missing-domain@` with otherwise valid details. | The email field shows an error. Valid non-secret fields remain and no account is created. | | | | | UC02 2a |
| UC02 | UC02-07 | Reject missing required hub | `pa5-admin`, valid new Dispatcher details. Leave the hub empty and submit. | The form identifies the missing hub, preserves safe input and creates no account. | | | | | UC02 3a · D1 |
| UC02 | UC02-08 | Cancel deactivation | `pa5-admin`, active target Dispatcher. Select Deactivate, cancel the confirmation, reload and retry a permitted target action. | The account stays active and the action still succeeds. No deactivation is recorded. | | | | | UC02 step 4 |
| UC02 | UC02-09 | Confirm deactivation with an existing session | `pa5-admin`, active target Dispatcher signed in separately. Confirm deactivation and reload. Retry the target's protected action with the old session and attempt a fresh sign-in. | The target is inactive. Both access attempts fail. Exactly one deactivation event identifies the acting Administrator. | | | | | UC02 step 4 · D2/D4 |
| UC02 | UC02-10 | Reject self-deactivation | `pa5-admin`. Inspect self-deactivation controls and submit a direct authenticated deactivation request targeting the same account. Reload the list. | The server refuses self-deactivation. The account remains active and the list stays accessible. | | | | | UC02 4a |
| UC02 | UC02-11 | Deny operational users account administration | Sign in separately as `pa5-dispatcher-a` and `pa5-rider-a`. For each, open Accounts and call the account list and update APIs with a valid target. | Neither actor sees account data. Each authenticated wrong-role API request returns 403 and the target stays unchanged. | | | | | UC02 1a · N05 |
| UC02 | UC02-12 | Keep Administrator out of Dispatcher Orders | `pa5-admin`, valid session. Open Orders and call `GET /api/orders`. Compare with the same request as `pa5-dispatcher-a`. | Administrator access is denied with API 403 and no orders. The active Dispatcher can list scoped orders. | | | | | FR-01-2 · F02 regression |
| UC02 | UC02-13 | Refuse inactive Administrator | `pa5-admin-inactive`, fresh browser profile. Try to sign in and request the account list without another user's session. | Sign-in grants no protected access. The sessionless API request returns 401 and discloses no accounts. | | | | | UC01 3a · UC02 prerequisite |

## Additional cases for the approved D1–D2 policies
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

The requester confirmed D1–D2 on 13 December 2026 ICT. The shift states below come from the [PA4 schema](../../src/prisma/schema.prisma). Prepare dedicated records per run with valid memberships and no unrelated shifts.

| Function/Feature ID | Case ID | Test case name | Test step | Expected Result (ER) | Actual Result | Status | Tester | Tested Date | Remark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC02 | UC02-14 | Reject self-demotion | `pa5-admin`. Request a change of the current Administrator to Dispatcher with a valid hub. Reload and request account administration again. | The write is denied and the original Administrator role and access remain intact. | | | | | D1 · self-protection |
| UC02 | UC02-15 | Preserve unfinished assignments | `pa5-admin`, active target Rider at hub A with a DRAFT shift. Try a role change, hub removal and deactivation independently. Repeat with a PUBLISHED shift. | All six writes are rejected. Check the unresolved-shift reason where the requested edit is otherwise valid. Account, shift owner and stops stay unchanged. | | | | | D1 · assignment guard |
| UC02 | UC02-16 | Allow deactivation with completed work only | `pa5-admin`, active target Rider whose only shift is COMPLETED. Capture the shift and attempt IDs. Confirm deactivation and reload history. | The Rider becomes inactive. The completed shift and attempts retain the original IDs and Rider association. | | | | | D1 · completed boundary |
| UC02 | UC02-17 | Revoke all target sessions | `pa5-admin`, eligible target Dispatcher signed in through two independent browser profiles. Confirm both can read Orders. Deactivate the target and repeat both API reads. | Both old sessions return 401. A fresh target sign-in fails. The acting Administrator can still open Accounts. | | | | | D2 · session lifecycle |

## First-slice developer checks · 13 December 2026 ICT
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Local working tree on `6ce809c` before commit, Node 24.21.0, Next.js development server, Chrome and an isolated PostgreSQL 18 database. Applied the four unchanged migrations to a fresh local `veylo_demo` and used synthetic seeds. See [setup and commands](../../src/README.md). Run the tests sequentially on the same database and server. Do not assign a tested release SHA to this local run.

| Check | Result and evidence |
| --- | --- |
| [Policy](../../src/tests/admin-policy.test.mjs) | Three passing tests in the 74-test unit suite. Covered roles, status, missing hub, invalid input, self-protection and assignments. |
| [API and sessions](../../src/tests/admin.integration.mjs) | Two passing tests. Verified denied public signup, hubless Rider rejection, wrong roles, account creation, live role and hub changes, draft and published locks, completed history and two-session revocation. |
| [Chrome](../../src/tests/admin.browser.mjs) | One passing browser test. Verified return from sign-in, keyboard access, mandatory hub, retained safe fields after duplicate email, creation, editing, cancellation, confirmation, reload and a 360 px overflow check. |
| Shared authorization regressions | Orders suite passed 11/11. Shift, Rider Start, delivery resolution and next-stop suites passed 21/21 together. |

The first slice has no D4 audit storage. Audit assertions in the manual rows remain pending. The production build was skipped because available memory was below the documented threshold. Hải's official case execution and Kiệt's review remain pending.

Follow-up on 13 December 2026: after syncing with `dev` at `1440d06`, the local production build passed. On a fresh PostgreSQL 18 demo database, `node --test --test-concurrency=1 tests/admin.integration.mjs tests/admin.browser.mjs tests/orders.integration.mjs tests/shift-rider-reporting.integration.mjs` passed 25/25 with Chrome (`PLAYWRIGHT_CHANNEL=chrome`, UTC database). This includes 3 Admin checks and 22 Orders and Reporting checks. These are developer checks, not execution results for the 17 manual cases.

Post-review rerun (13 December, 23:19 ICT): the same 25 checks passed on the rebuilt production server in 92.5 seconds. UC02 now verifies rejection of malformed email without creating a user or credential, unchanged assignments after six denied edits or deactivations, and preservation of completed shift, stop, order and delivery attempt data after deactivation. Concurrent F03 assignment versus account changes remains untested.

## Source and refinement record
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Prior evidence | Treatment in this contribution |
| --- | --- |
| [PA3 F02 authentication checks](BOOYAH-18-auth-checklist.md) and [Orders integration assertions](../../src/tests/orders.integration.mjs) | Retain the authenticated Admin denial in UC02-12. Apply the distinction between missing authentication and wrong role to UC02-11/13. A page redirect, an unauthenticated 401 and a scoped 404 do not count toward N05's 403 matrix. |
| [Shared data checks](../../src/tests/pa5-data-contract.test.mjs) and fixture role examples | Extend the allowed hubless Admin and denied inactive Admin to observable UI and API checks in UC02-01/13. Fixture assertions alone cannot establish runtime behavior. |
| [UC02](../analysis-and-design/use-cases/UC-F01-Access.md) and [Vision FR-01](../requirements/VisionDocument.md) | Supplement with UC02-02–10 for create, role change, missing-hub repair, invalid inputs, cancellation, active sessions and self-protection. UC02-11 checks both operational roles. Retain the original 13 plan IDs for consolidation. |

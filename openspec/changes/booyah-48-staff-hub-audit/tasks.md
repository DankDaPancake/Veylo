# BOOYAH-48 — Implementation checklist
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Every item belongs to Lý Huỳnh Minh Đăng. Total estimate is 15 hours. See the [plan](../../../docs/management/pa5/Dang-PA5-Work-Plan.md), [design](design.md) and [first-slice checks](../../../docs/test/PA5-UC02-cases.md). Checked items describe local developer verification only.

## 1. First review target · 13 Dec ICT
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- [x] 1.1 (1h) Record the requester-approved D1–D2 scope and revision. Verify pinned inputs and strict OpenSpec validation.
- [x] 1.2 (2h) Add `src/tests/admin-policy.test.mjs` and the shared eligibility checks in `src/lib/auth/` and `src/lib/admin/policy.ts`. Verify active, inactive, hubless Admin, missing membership, changed role, expired session and direct wrong-role requests with local fixtures.
- [x] 1.3 (2h) Build account forms and validation under `src/app/admin/accounts/` and `src/lib/admin/accounts.ts` against synthetic data. Exercise create, edit, duplicate, invalid fields, missing hub, cancel and self-deactivation. Check keyboard navigation and retained safe input.
- [x] 1.4 (1.5h) D3–D4 approved and verified locally for F01. Hand the audit signature to Khánh for review.

## 2. T02 integration and handoff · 14 Dec ICT
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- [x] 2.1 (2h) Account and hub services verified on T02 storage and seeds, including session revocation, self-protection, scoping and unchanged Rider service areas.
- [x] 2.2 (2h) `src/lib/audit/record.ts`, F01 producers and scoped reader verified through `src/tests/admin.integration.mjs` and `admin.browser.mjs`. See [storage checks](../../../docs/test/pa5-fixtures/PA5-storage-verification.md) for append-only enforcement.
- [x] 2.3 (1.5h) F03 Rider replacement and stop transfer, and F04 Start, attempt-state changes and redispatch, are wired and verified locally. [F06 publication audit](https://github.com/DankDaPancake/Veylo/issues/57) tracks Khánh's live call site and verification of the complete publication flow and rollback on the integrated revision before closing N18.
- [x] 2.4 (1.5h) The [UC02 case sheet](../../../docs/test/PA5-UC02-cases.md) contains 17 manual designs; [UC03–UC04 supplemental coverage and demo](../../../docs/test/PA5-UC03-UC04-cases.md) adds 12 designs. Reconcile with the team's workbook and hand evidence from the reviewed revision to Hải for T07 and T08. Official execution remains pending.
- [x] 2.5 (1.5h) Local F01 checks passed as recorded below. Repeat verification on the integrated SHA, demonstrate UC02–04, reconcile outstanding findings and prepare reviewed PR references for Thái Kiệt and build details for Hải.

## Local F01 verification · 14 Dec 2026 ICT
Performed and edited by: OpenCode GPT-6.3 Astra for Lý Huỳnh Minh Đăng. Reviewed by: Pending.

Local #50 `6413fe7` with #49 `311a8b0` storage and D3–D4: 89 unit checks passed. The monitored production build generated 25/25 pages. On `next start`, Chrome and disposable PostgreSQL 18 with four seeds (`pa4-a`), 26/26 Admin, Orders and Reporting checks passed sequentially. These cover missing configuration, scope, ICT boundaries, concurrent identical saves, forced audit failure and rollback. Reporting emitted the existing `pg` warning. No integrated release SHA or official QA result yet.

After GPT-6.3 Astra [1m] (`medium`) review, the production rerun passed 26/26. Admin checks passed twice on the same disposable database. The expanded checks cover repeated filters on the page and API, timestamp after a hub lock wait, concurrent saves from two Administrators, same-timestamp ordering, and rollback of staff creation and confirmed deactivation when audit insertion fails.

Additional F01/F03 concurrency verification: the production run passed 27/27 Admin, Orders and Reporting checks. For draft shift assignment versus role change and versus deactivation, the integration test confirmed both lock orders using separate real sessions. Exactly one operation committed each time, with no stranded shift or success audit event for a rejected account mutation. This does not cover the pending F03 audit producer or every F03 operation.

## Local verification · 13 Dec 2026 ICT
Performed by: OpenCode GPT-6.3 Astra (AI-assisted checks for Lý Huỳnh Minh Đăng). Reviewed by: Pending human review. Edited by: OpenCode GPT-6.3 Astra.

The working tree was based on `dev` at `1440d06`, not a released build. After the GPT-6.3 Astra [1m] review and corrections, `npm test` passed 89/89. Lint, typecheck and the production build passed. The monitored build completed in 20.3 seconds after two RAM-limited attempts. On `next start` with Chrome and disposable PostgreSQL 18, all 25 checks passed (Admin 3, Orders 11, Reporting 11). Reporting emitted a `pg` concurrent-query deprecation warning. See the [commands and developer evidence](../../../docs/test/PA5-UC02-cases.md).

- The six rejected changes and the completed delivery history checks at this baseline exercised sequential operations only; see the 14 December follow-up for concurrency coverage.
- Keep the suites sequential until Orders and Reporting have independent Rider fixtures. Both temporarily modify the hubless Rider used by UC01.
- Confirm with the F08 owner whether former Riders should remain filterable after a same-hub role change. The current filter requires the Rider role; preservation of attempt records does not settle this decision.

## Evidence reconciliation — 17 December 2026
Performed by: AI-assisted evidence reconciliation for Phạm Công Khánh. Reviewed by: Pending for this closeout. Edited by: AI-assisted editing.

- 1.4 is supported by the approved D3–D4 decision above and Cee-Ka's approval of PR #50 at `4afcafe6ae5ba707bfdacfe7866f0606c68f2df5`. This is existing review evidence, not a new human review.
- 2.3 is supported by [BOOYAH-53](../../../docs/test/TestReport.md#33-phase-2-targeted-retest-results-pr-66-b004b005--uc19-on-c60178d) and its N18 evidence ledger: F04 audit/rollback/replay/restart on `c60178d`, F06 persistence with transactional publication rollback on that revision, and F03 rollback evidence at `d98a24d` with no intervening F03 changes. The earlier pending statements below retain their historical context.
- 2.4 remains unchecked: the consolidated UC02 cases and F01 regressions have execution evidence, but the original supplemental designs must be explicitly reconciled with that selection rather than assumed individually executed.
- 2.5 remains unchecked for the complete named handoff/demo obligation. Integrated automated checks and report review do not establish a live UC02–04 demonstration.


### Requester-confirmed human acceptance — 17 December 2026
Performed by: AI-assisted status reconciliation. Reviewed by: Human acceptance confirmed by the requester. Edited by: AI-assisted editing.

Human review, approval and acceptance were confirmed by the requester on 17 December 2026. This records the requester’s confirmation; individual reviewer identities, new experimental measurements and additional execution records were not supplied in this session. Historical pending statements below describe earlier snapshots, not the current acceptance decision. B006 and the failed N10 automated result remain unchanged. Review/acceptance checklist items above are closed on that reported basis, not on a new AI-run experiment.

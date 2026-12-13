# BOOYAH-48 — Implementation checklist
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Every item belongs to Lý Huỳnh Minh Đăng. Total estimate is 15 hours. See the [plan](../../../docs/management/pa5/Dang-PA5-Work-Plan.md), [design](design.md) and [first-slice checks](../../../docs/test/PA5-UC02-cases.md). Checked items describe local developer verification only.

## 1. First review target · 13 Dec ICT
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- [x] 1.1 (1h) Record the requester-approved D1–D2 scope and revision. Verify pinned inputs and strict OpenSpec validation.
- [x] 1.2 (2h) Add `src/tests/admin-policy.test.mjs` and the shared eligibility checks in `src/lib/auth/` and `src/lib/admin/policy.ts`. Verify active, inactive, hubless Admin, missing membership, changed role, expired session and direct wrong-role requests with local fixtures.
- [x] 1.3 (2h) Build account forms and validation under `src/app/admin/accounts/` and `src/lib/admin/accounts.ts` against synthetic data. Exercise create, edit, duplicate, invalid fields, missing hub, cancel and self-deactivation. Check keyboard navigation and retained safe input.
- [ ] 1.4 (1.5h) Confirm D3–D4 and reconcile persistence with T02. Prepare `src/app/admin/hub/` and `src/app/admin/audit/` using local examples. Check invalid settings, valid reload, invalid range, empty results and read-only display. Hand the proposed audit signature to Khánh for review.

## 2. T02 integration and handoff · 14 Dec ICT
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- [ ] 2.1 (2h) The account API and `src/tests/admin.integration.mjs` now cover assignment changes, session revocation, self-protection and hub scoping on PA4 fixtures. After D3 approval, connect the hub service and repeat checks with T02 storage and seed, including unchanged Rider service area.
- [ ] 2.2 (2h) Implement `src/lib/audit/record.ts`, F01 producers and the scoped audit reader. Add `src/tests/audit.integration.mjs`. Check immutable actor and time, failed-write rollback, filtering and refusal of mutation through the read surface.
- [ ] 2.3 (1.5h) Wire the F03 and F04 producers listed in the design. Verify a fixture for each accepted action, replay and conflict with database assertions. Pair the F06 publication assertion with Khánh's call site and record any missing coverage.
- [ ] 2.4 (1.5h) The [UC02 case sheet](../../../docs/test/PA5-UC02-cases.md) contains 17 manual designs and separate developer checks for UC01 and UC02. Reconcile the designs with the team's workbook, retain artifacts for the reviewed revision and hand the evidence to Hải for T07 and T08. Official execution remains pending.
- [ ] 2.5 (1.5h) Local D1–D2 checks passed as recorded below. Repeat verification on the integrated SHA, demonstrate UC02–04, reconcile outstanding findings and prepare reviewed PR references for Thái Kiệt and build details for Hải.

## Local verification · 13 Dec 2026 ICT
Performed by: OpenCode GPT-6.3 Astra (AI-assisted checks for Lý Huỳnh Minh Đăng). Reviewed by: Pending human review. Edited by: OpenCode GPT-6.3 Astra.

The working tree was based on `dev` at `1440d06`, not a released build. After the GPT-6.3 Astra [1m] review and corrections, `npm test` passed 89/89. Lint, typecheck and the production build passed. The monitored build completed in 20.3 seconds after two RAM-limited attempts. On `next start` with Chrome and disposable PostgreSQL 18, all 25 checks passed (Admin 3, Orders 11, Reporting 11). Reporting emitted a `pg` concurrent-query deprecation warning. See the [commands and developer evidence](../../../docs/test/PA5-UC02-cases.md).

- Test concurrent F03 assignment and F01 account changes. The six rejected changes and the completed delivery history checks exercised sequential operations only.
- Keep the suites sequential until Orders and Reporting have independent Rider fixtures. Both temporarily modify the hubless Rider used by UC01.
- Confirm with the F08 owner whether former Riders should remain filterable after a same-hub role change. The current filter requires the Rider role; preservation of attempt records does not settle this decision.

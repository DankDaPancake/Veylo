# BOOYAH-48 — Staff, hub and audit administration
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

## Why
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
The PA4 sign-in and role checks do not supply the Administrator workflows in [UC02–UC04](../../../docs/analysis-and-design/use-cases/UC-F01-Access.md). [Vision FR-01 and N18](../../../docs/requirements/VisionDocument.md) require server-side access control and traceable operational changes. [BOOYAH-48](https://thaikiet291006.atlassian.net/browse/BOOYAH-48) assigns implementation to Đăng and review to Thái Kiệt.

## User stories
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- As an Administrator, I need to maintain eligible staff and operating-hub settings and inspect who performed a recorded action.
- As a staff member, I need my permitted workspaces to reflect my current account and assignments.

## What Changes
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- Review D1–D2 for synthetic account management and session eligibility first. Review D3–D4 for the single operating hub and protected audit history separately. The [delta](specs/staff-hub-audit/spec.md) describes proposed behavior for both slices.
- Define how F03, F04 and F06 supply audit evidence. Keep raw notes and delivery content out of audit displays.
- Supply UC02 case designs to Hải and rerun UC01 and authorization regressions. Follow the [pinned plan and acceptance matrix](../../../docs/management/pa5/Dang-PA5-Work-Plan.md).
- Exclude public registration, new roles, multi-hub operations, changes to delivery rules, AI logic and reporting calculations. T02 owns schema, migrations, seeds and shared navigation.

## Capabilities
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
### New Capabilities
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
- `staff-hub-audit` — enforce staff eligibility, administer accounts and the operating hub, and inspect protected audit history.

### Modified Capabilities
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
None. The [F01 documentation package](../../specs/f01-use-case-package/spec.md) remains a record of the use cases and prototypes.

## Impact
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.
The requester approved the D1–D2 account and session slice on 13 December 2026 ICT with synthetic data and the existing schema. See [the decision table](design.md). Hub configuration, audit producers and the [T02 storage proposal](../pa5-shared-data-contract/design.md) remain pending.

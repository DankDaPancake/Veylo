# BOOYAH-47 Implementation Tasks
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

All tasks are assigned to Lý Huỳnh Minh Đăng. Estimated total is six hours. The [implementation plan](../../../docs/management/pa5/BOOYAH-47-Implementation-Plan.md) records files, commands and evidence.

## 1. Contract and examples
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- [x] 1.1 (1h) Pin the PA4 baseline and write the proposal, design and delta spec. Verify strict OpenSpec validation.
- [x] 1.2 (1.5h) Add versioned synthetic fixture cases and executable assertions for role, note and draft, audit, retry, legacy and empty scope examples. Verify the targeted fixture tests.

## 2. Approved migration and seed
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- [x] 2.1 (1.5h) Implement the separately approved local schema and repeatable seed. Verify identities against the shared fixtures. The [13 December decision](../../../docs/management/pa5/BOOYAH-47-Storage-Proposal.md) leaves live F07 alignment in 3.1.
- [x] 2.2 (1h) Run clean-install and PA4-seeded upgrade checks against separate disposable databases. Record migration history, pre/post preservation checks and no duplicates on seed replay. See [local verification](../../../docs/test/pa5-fixtures/PA5-storage-verification.md).

## 3. Shared integration
Performed by: Lý Huỳnh Minh Đăng / OpenCode (AI-assisted). Reviewed by: Pending for this closeout. Edited by: OpenCode GPT-6.2 Sol.
- [x] 3.1 (1h) Align the final example mapping with the F07 adapter, verify F06 persistence outcomes at integration, and wire shared navigation once the owned routes exist. Record the QA handoff links and targeted build or integration results.
  - F07: `success` and `missing-fact` stage private drafts, preserving uncertainty when present; `timeout` retains the note and allows manual drafting without creating an AI draft. The [integration handoff](../../../docs/management/pa5/Dang-PA5-Integration-Handoff.md#booyah-47-storage-navigation-and-f07-alignment) distinguishes the live walkthrough on `976ddb3` from the controlled QA checks on `c60178d`.
  - F06: [BOOYAH-53 evidence](https://github.com/DankDaPancake/Veylo/blob/4322ba2019e6324ae07b2a64b35e9d9639ddcc84/docs/test/TestReport.md#L156) records `guides-persistence.integration.mjs` passing 1/1 on `c60178d`, including transactional rollback and restart readback. [GitHub #55](https://github.com/DankDaPancake/Veylo/issues/55) is closed.
  - Navigation: Home, Dispatcher and Rider provide the [specified guide entry points](../../specs/location-guides/spec.md#scenario-shared-workspace-navigation-and-uc09-cases-remain-accessible-and-valid). [GitHub #61](https://github.com/DankDaPancake/Veylo/issues/61#issuecomment-7757374363) records the decision to retain the existing `/orders` and `/shifts` sidebars.

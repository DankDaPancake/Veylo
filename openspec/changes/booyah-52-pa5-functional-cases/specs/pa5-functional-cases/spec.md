# Spec Delta

## Purpose

Define the consolidated PA5 functional and regression test case deliverables (`docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, and `docs/test/TestCases.pdf`), PA3/PA4 generated-test review record, `BOOYAH-53` evidence traceability handoff, and validated minimum `UC06` automated test additions under `BOOYAH-52` (`PA5-T07`).

## ADDED Requirements

### Requirement: Template-preserving consolidated test case workbook

`docs/test/TestCases.xlsx` SHALL be derived directly from `test-cases template-v1.1.xlsx` preserving its `Features` and `Test cases` worksheets, 10 columns, formatting, and layout, populated with at least 10 functional cases per core UC (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`) plus `F01`–`F08` regression cases using globally unique `Case ID`s and blank official execution fields for `BOOYAH-53`.

#### Scenario: Reviewer audits Excel workbook template fidelity and core coverage

- **WHEN** a reviewer inspects `docs/test/TestCases.xlsx`
- **THEN** the `Features` and `Test cases` worksheets preserve the course template structure, headers, and formatting verbatim
- **AND** each of the five core use cases (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`) contains at least 10 meaningful functional cases with clear preconditions/data, steps, and expected results alongside `F01`–`F08` feature-level regression cases (`Function/Feature ID` = `F01`–`F08`, globally unique `Case ID`s `REG-F01-01`..`REG-F08-01`)
- **AND** `Actual Result`, `Status`, `Tester`, and `Tested Date` remain completely blank across all rows pending `BOOYAH-53`

#### Scenario: Defect and summary report workbook stays reserved for BOOYAH-53

- **WHEN** a reviewer checks `BOOYAH-52` outputs against `PA5-2026.pdf` and Jira scope
- **THEN** `test-report template-v1.1.xlsx` (`Test summary report` and `Bug report`) is neither populated nor claimed as executed output under `BOOYAH-52`

### Requirement: Matching English Markdown and PDF test case deliverables

`docs/test/TestCases.md` and `docs/test/TestCases.pdf` SHALL match `docs/test/TestCases.xlsx` in `Features` and `Test cases` content, use UTF-8/LF academic English with immediate `Performed by / Reviewed by / Edited by` attribution below every section heading (marking `BOOYAH-52` pending `Phạm Công Khánh`), and leave original contributor case sheets unchanged.

#### Scenario: Reviewer verifies Markdown, PDF, and Excel parity

- **WHEN** a reviewer compares `docs/test/TestCases.md`, `docs/test/TestCases.pdf`, and `docs/test/TestCases.xlsx`
- **THEN** every `Case ID`, `Function/Feature ID`, `Test case name`, `Test step`, `Expected Result (ER)`, and blank execution column matches across all three artifacts
- **AND** `docs/test/TestCases.pdf` renders cleanly in A4 portrait via `docs/management/pa3/export-pdf.py` without clipping or broken relative links
- **AND** contributor source files (`docs/test/PA5-UC02-cases.md`, `docs/test/PA5-UC03-UC04-cases.md`, `docs/test/PA5-UC09-cases.md`, `docs/test/booyah-50/UC18-cases.md`, and `docs/test/PA5-UC19-cases.md`) remain unmodified

### Requirement: Generated-test review record, evidence mapping, and defect coordination

`docs/test/TestCases.md` SHALL include a PA3/PA4 generated-test and contributor review record (`BOOYAH-52` AC2), a per-case execution evidence matrix separating readiness (`Available`, `Partial`, `Potentially Outdated`, `Missing`) from outcome (`Pass`/`Fail`, preserving valid failed runs such as `UC18-A-18`), and a non-blocking feature-owner coordination register without editing production code.

#### Scenario: Reviewer audits PA3/PA4 review notes and BOOYAH-53 evidence handoff

- **WHEN** a reviewer inspects the review record and traceability matrix in `docs/test/TestCases.md`
- **THEN** retained, corrected, and supplemented cases and rationale are recorded transparently—including the `UC09-12` documentation-only fixture alignment (`rider@example.test` -> `rider-a@example.test` matching `shifts.integration.mjs` without requiring new automation or forced re-execution), `401` vs. `403` clarification in `UC09-12`/`UC19-12`, and preserving all 23 `booyah-50/UC18-cases.md` rows (refining `UC18-I01`–`UC18-I03` steps/expected results with zero extra `UC18` Case IDs and mapping `F06` concurrency/privacy/RBAC coverage through `REG-F06` and existing PR `#47` automation)
- **AND** every `Case ID` maps to requirements, automated tests, truthful existing evidence readiness (`Available`, `Partial`, `Potentially Outdated`, `Missing`), and historical execution outcome (`Pass`, `Fail`), preserving original tester attribution, Commit SHAs, and valid failed outcomes (including `UC18-A-18` rescored `N10` failure and unresolved acceptance status) for `BOOYAH-53` defect linkage rather than classifying them as missing evidence or requiring `BOOYAH-52` code fixes/reruns
- **AND** confirmed feature-owner findings and potential implementation defects are recorded in the non-blocking coordination register with responsible owners rather than altering production code or weakening expected results

### Requirement: Validated minimum UC06 automated test additions without official execution

`BOOYAH-52` SHALL add automated tests only for validated `UC06` coverage gaps in existing `F02` test files (`orders.test.mjs`, `orders-workspace.test.mjs`, and `orders.integration.mjs`, approved by `Cee-Ka`), permitting only targeted dry runs of newly added or modified unit tests and forbidding production code edits, live AI calls, or full-suite execution.

#### Scenario: Contributor implements validated UC06 automated assertions safely

- **WHEN** the approved `UC06` automated test additions are implemented
- **THEN** `src/tests/orders.test.mjs` covers missing required CSV header columns (`UC06` `06.A3` / `D-F02-4`), `src/tests/orders-workspace.test.mjs` covers `Cancel import` at preview (`06.A7`), confirmation `409` conflict reporting (`06.A8`), and `401`/`403` import denial recovery (`06.A9`), and `src/tests/orders.integration.mjs` asserts `DeliveryAttempt` count remains `0` after CSV import (`D-F02-6`)
- **AND** only targeted dry runs of modified unit tests plus `npm run lint` and `npm run typecheck` run during `BOOYAH-52`, with zero changes to production code, schemas, or seeds and no official suite execution or live AI calls

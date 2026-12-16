# pa5-functional-cases Specification

## Purpose

Define the consolidated PA5 functional and regression test case deliverables (`docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, and `docs/test/TestCases.pdf`), PA3/PA4 generated-test review record, `BOOYAH-53` evidence traceability handoff, validated minimum `UC06` automated test additions, and targeted offline evidence preparation against a clean commit checkpoint under `BOOYAH-52` (`PA5-T07`).

## Requirements

### Requirement: Template-preserving consolidated test case workbook

`docs/test/TestCases.xlsx` SHALL be derived directly from `test-cases template-v1.1.xlsx` preserving its `Features` and `Test cases` worksheets, 10 columns, formatting, and layout, populated with at least 10 functional cases per core UC (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`) plus `F01`–`F08` regression cases using globally unique `Case ID`s and blank official execution fields for `BOOYAH-53`.

#### Scenario: Reviewer audits Excel workbook template fidelity and core coverage

- **WHEN** a reviewer inspects `docs/test/TestCases.xlsx`
- **THEN** the `Features` and `Test cases` worksheets preserve the course template structure, headers, and formatting verbatim
- **AND** each of the five core use cases (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`) contains at least 10 meaningful functional cases with clear preconditions/data, steps, and expected results alongside `F01`–`F08` feature-level regression cases (`Function/Feature ID` = `F01`–`F08`, globally unique `Case ID`s `REG-F01-01`..`REG-F08-01`; `94` total cases preserved with `0` new Case IDs)
- **AND** case preconditions, steps, and expected results stay aligned with merged `origin/dev` behavior (`UC02-01, 11, 13, 14` referencing the real implemented `/admin/accounts` & `/api/admin/accounts` routes instead of stale `/admin/users` paths, `UC18-I03` PR `#62` Branch `1e` mid-preparation cancel and non-blocking `Draft manually` fallback, `REG-F06-01` PR `#63` PA4 legacy `pa4-guide%3A...` percent-encoded route decode and `/sign-in?next=...` redirect, and `REG-F07-01` PR `#64` POSIX `0o700`/`0o600` + Windows NTFS DACL capture protection)
- **AND** `Actual Result`, `Status`, `Tester`, and `Tested Date` remain completely blank across all rows pending `BOOYAH-53` formal acceptance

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

`docs/test/TestCases.md` SHALL audit all `37` files in `src/tests/`, record PA3/PA4/PA5 review dispositions (`BOOYAH-52` AC2), map per-case evidence provenance (`Tested Commit SHA`, `Evidence Reference SHA`, `Historical specialized evidence`, preserving `UC18-A-18` `Fail`), and track sprint defects/open issues without code edits.

#### Scenario: Reviewer audits PA3/PA4 review notes and BOOYAH-53 evidence handoff

- **WHEN** a reviewer inspects the review record and traceability matrix in `docs/test/TestCases.md`
- **THEN** retained, corrected, and supplemented cases and rationale are recorded transparently across the `37` executable test files (`25` unit/HTTP/workspace `*.test.mjs`, `10` `*.integration.{mjs,ts}`, `2` `*.browser.mjs`)—including `UC09-12` documentation-only fixture alignment (`rider@example.test` -> `rider-a@example.test`), `401` vs. `403` clarification in `UC09-12`/`UC19-12`, and preserving all 23 `booyah-50/UC18-cases.md` rows (refining `UC18-I01`–`UC18-I03`, `REG-F06-01`, and `REG-F07-01` with `0` new Case IDs)
- **AND** every `Case ID` maps to requirements, automated tests, truthful evidence readiness (`Available`, `Partial`, `Potentially Outdated`, `Missing`), historical execution outcome (`Pass`, `Fail`), and reconciled evidence from PRs `#45`, `#47`–`#50`, `#62`–`#65`, Issues `#51`/`#55`/`#57`–`#61`, `Gemma-UC18.md`, `PA5-Admin-Guides.md`, `PR64-windows-capture-verification.md`, and offline verification records—explicitly distinguishing `Tested Commit SHA` from `Evidence Reference SHA` and recording alternative provenance (`Tested Commit SHA: unavailable`) for historical Gemma runs while preserving `UC18-A-18` `Fail` and open `N09`/`N10` gates
- **AND** a Sprint Defect History & Open Limitations Register records sprint-fixed defects (`D-01` PR `#64`, `D-02` PR `#62`, `D-03` PR `#63`), open limitations/defects (`D-04` `UC18-A-18`, `D-05` open PR `#66` `[High]` `review-workspace.tsx` concurrency bug in `handleCreateManualDraft`/`handleSaveEdits`, `D-06` Issue `#55` `PROVIDER_ERROR` replay collapse), and open `Issue #61` status without altering production code, weakening expected results, or blocking `BOOYAH-52` completion

### Requirement: Validated minimum UC06 automated test additions and targeted offline evidence preparation

`BOOYAH-52` SHALL retain validated `G-AUT-01`–`G-AUT-03` `UC06` tests without unsolicited feature-owner test rewrites, and MAY execute targeted offline checks against a clean commit checkpoint (zero live AI, zero production edits), capturing sanitized results separately while keeping `TestCases.xlsx` `F:I` blank for `BOOYAH-53`.

#### Scenario: Contributor implements validated UC06 automated assertions and captures targeted offline evidence

- **WHEN** `BOOYAH-52` prepares targeted offline evidence after establishing a clean Git commit checkpoint on the repository-supported `Node.js >=24.20.0 <25` runtime, isolated UTC PostgreSQL 18 (`veylo_demo`), and Playwright Chromium (`VEYLO_F07_MODE=fixture`)
- **THEN** `src/tests/orders.test.mjs`, `src/tests/orders-workspace.test.mjs`, and `src/tests/orders.integration.mjs` preserve the validated `G-AUT-01`–`G-AUT-03` coverage (`06.A3`, `06.A7`–`A9`, `DeliveryAttempt === 0`) with zero unsolicited rewrites of feature-owner test suites (keeping `guides-workspace.test.mjs` with `Cee-Ka`/`DankDaPancake` and open PR `#66`)
- **AND** targeted offline execution completes all feasible remaining `Partial` verification across `UC02`, `UC06`, `UC09`, and regression (`REG-F01-01, F02-01, F03-01, F04-02, F05-01, F08-01`) plus the two offline `UC18-I01` gaps and non-blocked offline assertions of `REG-F06-02` via Playwright Chromium + isolated PostgreSQL 18 + Node `24.20.0` (without running redundant specialized NFR benchmarks, modifying production code, or calling live AI APIs), leaving `0` avoidable `Partial` or `Missing` cases and tracking any genuine defect failures truthfully
- **AND** all sanitized offline execution records (with `Case ID`, exact checkpoint `Tested Commit SHA`, tester, ICT date, environment/seed, commands/steps, expected/actual results, `Pass`/`Fail`, and updated 94-case mutually exclusive readiness totals) are preserved in `docs/test/BOOYAH-52-targeted-offline-verification.md` and synchronized in `docs/test/TestCases.md`/`docs/test/TestCases.pdf`, while `TestCases.xlsx` official columns `Actual Result`, `Status`, `Tester`, and `Tested Date` remain blank for `BOOYAH-53`

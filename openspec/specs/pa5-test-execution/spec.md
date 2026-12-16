# pa5-test-execution Specification

## Purpose

Define formal PA5 release-candidate verification, 94-case evidence acceptance and 4-SHA traceability, sprint defect consolidation (`B001`–`B006`), template-faithful `TestCases.{xlsx,md,pdf}` and `TestReport.{xlsx,md,pdf}` deliverables, and reproducible `Verified Release SHA` handoff under `BOOYAH-53` (`PA5-T08`).

## Requirements

### Requirement: Release candidate baseline and targeted re-verification
`BOOYAH-53` SHALL verify the confirmed `origin/dev` release candidate in an isolated `Node.js >=24.20.0 <25`, UTC PostgreSQL `18` (6 migrations, 4 seeds), and bundled Chromium environment (`VEYLO_F07_MODE=fixture`), executing baseline checks, `PR #66` affected retests (`REG-F06-02`, `UC18-I01`–`I03`), and `UC19` integration checks with zero production edits or unapproved live AI calls.

#### Scenario: Release candidate passes Stage 2 baseline checks
- **WHEN** QA runs Stage 2 verification on a clean release-candidate working tree against isolated `veylo_demo` with all four synthetic seeds
- **THEN** `npm run lint`, `npm run typecheck`, `npm run build` (`31/31` pages), `npm test` (`248` pass, `0` fail, `1` opt-in skip), `RUN_NOTE_TIMEOUT_PROBE=1` (`tests/note-normalization.test.mjs`), and `tests/guides-persistence.integration.mjs` (`1/1`) execute against the exact recorded 40-character `Tested Commit SHA`
- **AND** `git status --short src/` remains empty throughout verification and after container teardown

#### Scenario: PR #66 guide-editor fixes and UC19 auth/seed alignment are verified
- **WHEN** QA runs targeted verification on the release candidate after `PR #66` (`c60178d`)
- **THEN** `tests/guides-workspace.test.mjs` (`22/22`) and isolated Playwright Chromium flows verify `REG-F06-02` (unblocking `D-05` manual-create and save-edits snapshot/revision alignment, `409` `S18-14`, `PRIVATE_CONTENT_BLOCKED`, `N13` RBAC), `UC18-I01` (offline UI review/edit/approve/Rider visibility), `UC18-I02` (reject/reason editing aborting competing preparation), and `UC18-I03` (mid-prep cancel, manual fallback, `N08 <= 10s`, manual publish)
- **AND** `tests/shift-rider-reporting.integration.mjs` (`11/11`) confirms `UC19-01`–`UC19-18` including post-`BOOYAH-48` `UC19-12` (`rider-a@example.test` `403`, hubless `rider@example.test`) on the 4-seed PA5 schema without modifying production code or calling live AI APIs

### Requirement: Individual 94-case evidence acceptance and SHA traceability
QA SHALL evaluate all `94` approved cases individually before recording formal outcomes, reusing valid team evidence only after verifying release-candidate applicability and distinguishing `Tested Commit SHA`, `Evidence Reference SHA`, `Historical specialized evidence`, and `Verified Release SHA` without equating readiness to an automatic `Pass`.

#### Scenario: Reused team and historical specialized evidence satisfies BOOYAH-53 AC4
- **WHEN** QA accepts reusable evidence from `BOOYAH-52` (`d98a24d`), `PR #64` (`cfc9d53`), `PR #65` (`Gemma-UC18.md`), Issue `#59` (`976ddb3`, `a0bda18`), `PR #45` (`34257f8`), or PA4 `N02` (`96f7920`)
- **THEN** each accepted case records its original `Tester`, original ICT `Tested Date`, verification method, accessible reference, release-candidate applicability basis, and exact `Tested Commit SHA` separate from any `Evidence Reference SHA` or merge commit
- **AND** historical Gemma evidence (`UC18-01`, `UC18-03`, `UC18-04`, `UC18-12`) explicitly records `Tested Commit SHA: unavailable` together with verified `EVALUATION_SOURCE_FILES` hash comparison (`8/11` vs `066bedf`; `10/11` runtime & fixture files vs PR `#48` `56b6370`), fixture digest, model configuration, and preserved `UC18-A-18` failure

#### Scenario: Composite UC18-I01 evidence separates live inference from offline UI retest
- **WHEN** QA evaluates `UC18-I01` under the approved live-plus-offline reuse strategy
- **THEN** the execution record preserves Khánh's live OpenRouter `PHASE_A_OK` (`976ddb3`) and `a0bda18` `UC18-02`/`UC18-11` adapter equivalence alongside Hải's fresh offline Chromium UI retest on `c60178d`
- **AND** standalone `F07` (`BOOYAH-50`) evidence remains explicitly separated from integrated `F06`/`F07` Dispatcher workflow verification per `BOOYAH-53` AC3

### Requirement: Template-faithful executed test cases and test report workbooks
`docs/test/TestCases.xlsx` and `docs/test/TestReport.xlsx` SHALL preserve `test-cases template-v1.1.xlsx` and `test-report template-v1.1.xlsx` verbatim, populate official `Pass`/`Fail` outcomes for all `94` cases, and reconcile `8` product features and `13` non-overlapping groups without double-counting benchmark attempts or automated assertions.

#### Scenario: Executed TestCases.xlsx populates columns F through J cleanly
- **WHEN** a reviewer inspects `docs/test/TestCases.xlsx` after `BOOYAH-53` execution
- **THEN** all `13` `Features` rows and `94` unique `Case ID`s remain preserved verbatim from `BOOYAH-52`
- **AND** columns `Actual Result`, `Status` (strictly `Pass` or `Fail`, with any temporarily blocked case tracked separately in `Remark` until resolved), `Tester`, `Tested Date`, and `Remark` (SHA provenance, method, reference, applicability, linked `Defect ID`s) are completely and accurately populated

#### Scenario: TestReport.xlsx reconciles summary counts without double-counting
- **WHEN** a reviewer audits `docs/test/TestReport.xlsx`
- **THEN** `Test summary report` retains `Tester` and `Date`, states `Verified Release SHA`, seed baseline, and explicit `Total Number of Features Tested = 8` (`F01`–`F08`), and lists `13` non-overlapping rows (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`, and `F01`–`F08` regression) summing strictly to `94` cases (`Total`, `Executed`, `Passed`, `Failed`, `Open Defects`, `Closed Defects`)
- **AND** neither the `120` Gemma benchmark rows nor individual automated test assertions are added to the `94` functional/regression case totals

### Requirement: Defect register integrity and release-blocker separation
`Bug report` SHALL retain all confirmed sprint-fixed and open defects (`B001`–`B006`) using the 9 template columns, link every `Fail` to a complete defect record, exclude intentional schema constraints (`D-06`) from bug counts, and separate `High`/`Medium`/`Low` severity from team-reviewed release blockers and open human validation gates.

#### Scenario: Sprint defects and historical UC18-A-18 failure are recorded truthfully
- **WHEN** QA populates `Bug report` in `TestReport.xlsx` and `TestReport.md`
- **THEN** `B001` (`D-01` Windows capture), `B002` (`D-02` `UC18` `1e`), and `B003` (`D-03` legacy `%3A` guide) remain recorded as `Closed` with observed, fixed, and retest SHAs; `B004` (`D-05` stale revision overwrite) and `B005` (`PR #66` reject race) transition to `Closed` only after passing `c60178d` retests; and `B006` (`UC18-A-18` `N10` historical benchmark failure) remains `Open` without double-counting into the `94` functional cases
- **AND** `D-06` (`GuidePreparation_outcome_check` `PROVIDER_ERROR` replay collapse) and Windows PowerShell 7 `PSModulePath` caveats appear in documented design/environment limitations rather than Bug Report defects, while `Release Blocker` disposition and `N09`/`N10`/`N11`/`N15` human gates remain explicitly marked pending team confirmation until confirmed

### Requirement: Matching PA5 Markdown/PDF deliverables and release handoff
`docs/test/TestCases.{md,pdf}` and `docs/test/TestReport.{md,pdf}` SHALL match their Excel counterparts in UTF-8/LF academic English with immediate per-heading attribution, visually verified A4 PDFs, exact `Verified Release SHA` and 4-seed reproduction instructions for `BOOYAH-54`/`56`/`57`, and updated AI usage logs without auto-archiving or pushing.

#### Scenario: Reviewer verifies cross-format parity and handoff completeness
- **WHEN** a reviewer inspects `TestCases.{xlsx,md,pdf}`, `TestReport.{xlsx,md,pdf}`, and `docs/ai-log/PA5/thepenguinguy123.md`
- **THEN** programmatic parity confirms 100% alignment between `.xlsx` and `.md` tables across all `94` cases and all defect/summary rows, `pdfinfo`/`pdftoppm` confirms legible clipping-free PDF pages, immediate `Performed by / Reviewed by / Edited by` attribution appears under every heading, and zero machine-specific paths or broken relative links exist
- **AND** `TestReport.md` provides exact `Verified Release SHA`, 4-seed setup commands, and open human/team sign-off items for `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`, leaving OpenSpec sync/archive, commit, push, PR creation, peer review, and Jira/GitHub updates as separate subsequent steps

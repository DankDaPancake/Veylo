# pa5-test-plan Specification

## Purpose

Provide a concise, verifiable PA5 planning contract for Veylo's Test Plan (`docs/test/TestPlan.md` and `docs/test/TestPlan.pdf`), covering the five PA5 Test Plan topics, `BOOYAH-46` AC1–AC3, and course-template-aligned conventions for `BOOYAH-52` and `BOOYAH-53`.

## Requirements

### Requirement: Compact PA5 Test Plan structure and academic presentation

`docs/test/TestPlan.md` SHALL follow the compact 6-section structure covering the five PA5-2026 Test Plan areas (`1. Test Objectives and Scope` through `5. Entry and Exit Criteria`) plus `6. Test Conventions`, using concise, non-repetitive academic English focused on testing duties without implementation-status narratives or decorative diagrams.

#### Scenario: Reviewer audits PA5-2026 Section A completeness

- **WHEN** a reviewer inspects `docs/test/TestPlan.md`
- **THEN** all six target sections and their subsections are present, concise, traceable to `VisionDocument.md`, `UseCaseModel.md`, and `UC-*.md`, and free of redundant sections, repeated requirement enumerations, unrelated non-QA Jira duties, or decorative diagrams

#### Scenario: Reviewer audits status-independent academic presentation

- **WHEN** a reviewer compares the five selected use cases in Section 2
- **THEN** each states what is tested and how behavior is evaluated directly from requirements without implementation-status narratives
- **AND** necessary upstream dependencies appear concisely inside Environment, Schedule, or Entry Criteria

### Requirement: Core five-use-case allocation and team responsibilities

`docs/test/TestPlan.md` SHALL describe the 18 active UCs as the functional landscape, allocate at least 10 planned cases per core UC (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`; ≥50 total) without authoring test steps or per-UC minimums for other UCs, state accurate group coverage, and list a concise Jira-aligned QA responsibility table.

#### Scenario: Reviewer verifies core 50-case allocation and group accuracy

- **WHEN** a reviewer inspects Sections `1`, `2.1`, and `2.2`
- **THEN** the 18 active use cases are framed as the overall functional landscape, `UC02`, `UC06`, `UC09`, `UC18`, and `UC19` each specify an allocation of at least 10 planned functional cases (≥50 total) representing `F01`, `F02`, `F03`, `F06/F07`, and `F08`—explicitly NOT claiming all 8 functional groups are directly represented by the five core UCs, as `F04` and `F05` are covered via Section `2.3`
- **AND** concurrency, locking, state-transition, and authorization checks are applied where applicable rather than forced universally
- **AND** reviewing and refining existing PA3/PA4 generated tests is noted as a `BOOYAH-52` responsibility rather than executed inside `BOOYAH-46`

#### Scenario: Reviewer verifies team QA responsibilities

- **WHEN** a reviewer checks Section `4.2`
- **THEN** the table focuses concisely on testing/QA planning, case authoring/consolidation, execution, defect fixes, and feature-owner specialized evidence (`BOOYAH-48` Đăng `UC02`; `BOOYAH-46`/`52`/`53` Hải `UC06`, consolidation & execution; `BOOYAH-49` Khánh `UC09`; `BOOYAH-50` Trung `UC18`; `BOOYAH-51` Kiệt `UC19`) without unrelated non-QA deliverables such as demo rehearsal or reflective report compilation

### Requirement: Feature-level F01–F08 regression and F07/UC18 AI correctness coverage

`docs/test/TestPlan.md` SHALL specify `F01`–`F08` regression (`2.3`) and `F07`/`UC18` AI correctness (`2.4`) without double-counting or standalone NFR campaigns, separate `BOOYAH-53` QA execution from traceable feature-owner NFR benchmarks, state unauthorized cross-hub denial without global HTTP codes, and note `N11`/`N17` briefly inline.

#### Scenario: Reviewer verifies PA3/PA4 regression and cross-hub scope

- **WHEN** a reviewer inspects Section `2.3`
- **THEN** `F01`–`F08` regression covers prior PA3/PA4 functionality and remaining groups (`F04`, `F05`, and non-core UCs) without adding 13 per-UC sections or per-UC minimums
- **AND** cross-hub testing states the objective of denying unauthorized cross-hub access while leaving endpoint-specific HTTP `403`/`404` reconciliation to `BOOYAH-52` and feature owners

#### Scenario: Reviewer verifies AI functional correctness coverage

- **WHEN** a reviewer inspects Section `2.4`
- **THEN** `F07`/`UC18` coverage specifies factual fidelity/zero fabrication, omission and ambiguity/missing-fact flagging, controlled error/timeout fallback to manual drafting preserving raw notes, publication safety keeping unapproved/rejected drafts hidden from Riders, and separates standalone adapter evaluation (`BOOYAH-50`) from integrated Dispatcher workflow verification (`BOOYAH-53`)

#### Scenario: Reviewer verifies separation of QA execution and feature-owner specialized evidence

- **WHEN** a reviewer inspects Sections `1` and `2` regarding quantitative NFR targets (UC19 1,000-order performance, `N04` mobile measurements, `N02` recommendation latency benchmark, AI factual omission rate, and AI latency/manual recovery timing)
- **THEN** functional, regression, and integrated AI testing assigned to Hải under `BOOYAH-53` is clearly distinguished from specialized verification and benchmark evidence provided by the responsible feature owners
- **AND** referenced feature-owner evidence is allowed only when traceable, verifiable, and applicable to the tested revision—identifying the tested revision, verification method, expected and actual results, and an accessible report, log, or repository reference where available—without presenting historical evidence as verification of a newer release before establishing applicability, and requiring relevant retesting when affected behavior changes without duplicating benchmarks or weakening product requirements

### Requirement: Reproducible entry and exit criteria

`docs/test/TestPlan.md` SHALL split Entry Criteria (`5.1`) into rolling PA3/PA4 regression and final integrated PA5 stages, and define Exit Criteria (`5.2`) requiring 100% execution, commit-SHA traceability, linked defect reports for failures, team-reviewed release blockers, targeted replacement-SHA retesting, and release-SHA handoff.

#### Scenario: QA checks staged entry and exit gates

- **WHEN** a candidate build is evaluated against Section 5
- **THEN** Entry Criteria (`5.1`) distinguish **Rolling PA3/PA4 regression & incremental functional testing** (relevant available build, seed, reviewed case batches, and dependencies so unavailable PA5 dependencies do not block baseline regression) from **Final integrated PA5 testing** (approved PA5 environment, `BOOYAH-47` seed, integrated features, and actual AI configuration)
- **AND** Exit Criteria (`5.2`) require 100% execution of designed cases (with all temporarily blocked cases resolved and executed), every executed case traceable to its tested commit SHA, every `Fail` linked to at least one defect report, release blockers identified and reviewed by the team based on actual release impact (separate from defect severity), targeted replacement-SHA retesting aligned with `BOOYAH-53` AC3 (retesting affected cases, prior failures, and relevant shared regressions while preserving original records/tested SHAs and establishing applicability of unaffected prior results without automatically forcing a full rerun of every unaffected case), reconciled per-feature summary counts including total features tested, and verified release-SHA handoff

### Requirement: Course-template-aligned conventions and PA5 Markdown/PDF compliance

`docs/test/TestPlan.md` Section 6 SHALL align case, summary, and defect conventions with `test-cases template-v1.1.xlsx` and `test-report template-v1.1.xlsx`, adding tested commit SHA per executed case, defect linkage per failure, total features tested in summaries, and `BOOYAH-53` AC3 replacement-SHA rules, with UTF-8/LF Markdown and PDF deliverables.

#### Scenario: Downstream owners apply template-aligned conventions

- **WHEN** `BOOYAH-52` and `BOOYAH-53` apply Section 6
- **THEN** the `Features`/`Test cases` columns and `Test summary report`/`Bug report` columns match the course templates verbatim—keeping `Pass` and `Fail` as the only official execution results (with temporarily blocked cases tracked separately and excluded from executed/passed/failed counts), and keeping `Defect ID` (`B001`...), `Severity` (`High`/`Medium`/`Low`, separate from team-reviewed release-blocker designation), and `Status` (`Open`/`Closed`)
- **AND** minimal supplementary rules require recording the tested Commit SHA on every executed case (`Pass` or `Fail`), linking at least one Defect ID (`Bxxx`) for every `Fail`, including total number of features tested alongside per-feature counts in `Test summary report`, retaining sprint-fixed (`Closed`) defects, and following `BOOYAH-53` AC3 replacement-SHA retest/applicability rules before handing the final verified release SHA to downstream tasks

#### Scenario: Deliverables satisfy PA5 submission rules

- **WHEN** `docs/test/TestPlan.md` and `docs/test/TestPlan.pdf` are generated
- **THEN** both correspond in content, use English UTF-8/LF Markdown and legible A4 PDF formatting via `docs/management/pa3/export-pdf.py`, place immediate attribution below every section heading, and leave peer review truthfully pending until completed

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

`docs/test/TestPlan.md` SHALL frame the 18 active UCs as the functional landscape, allocate at least 10 planned cases per core UC (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`; ≥50 total) without per-UC minimums for other UCs, state accurate group coverage, and align Section `4.2` with Jira `BOOYAH-52`/`BOOYAH-53` team-evidence reuse and QA execution duties.

#### Scenario: Reviewer verifies core 50-case allocation and group accuracy

- **WHEN** a reviewer inspects Sections `1`, `2.1`, and `2.2`
- **THEN** the 18 active use cases are framed as the overall functional landscape, `UC02`, `UC06`, `UC09`, `UC18`, and `UC19` each specify an allocation of at least 10 planned functional cases (≥50 total) representing `F01`, `F02`, `F03`, `F06/F07`, and `F08`—explicitly NOT claiming all 8 functional groups are directly represented by the five core UCs, as `F04` and `F05` are covered via Section `2.3`
- **AND** concurrency, locking, state-transition, and authorization checks are applied where applicable rather than forced universally
- **AND** reviewing and refining existing PA3/PA4 generated tests is noted as a `BOOYAH-52` responsibility rather than executed inside `BOOYAH-46`

#### Scenario: Reviewer verifies team QA responsibilities

- **WHEN** a reviewer checks Section `4.2`
- **THEN** the table focuses concisely on testing/QA planning, case authoring/consolidation, valid team execution and specialized evidence supply (including targeted integrated `F06`/`F07` execution support by Khánh and standalone sanitized `F07` provenance by Trung), evidence review/applicability validation, targeted offline evidence preparation in `BOOYAH-52`, remaining missing/outdated execution and replacement-SHA retests, and formal QA acceptance by Hải under `BOOYAH-53`, and defect fixes (`BOOYAH-48` Đăng `UC02`; `BOOYAH-46`/`52`/`53` Hải `UC06`, consolidation, evidence review & execution; `BOOYAH-49` Khánh `UC09`/`F06`; `BOOYAH-50` Trung `UC18`/`F07`; `BOOYAH-51` Kiệt `UC19`/`F04`) without unrelated non-QA deliverables such as demo rehearsal or reflective report compilation

### Requirement: Feature-level F01–F08 regression and F07/UC18 AI correctness coverage

`docs/test/TestPlan.md` SHALL specify `F01`–`F08` regression (`2.3`) and `F07`/`UC18` AI correctness (`2.4`) without double-counting or standalone NFR campaigns, govern traceable reuse of team execution and specialized NFR evidence alongside `BOOYAH-53` execution, state cross-hub denial without global HTTP codes, and note `N11`/`N17` briefly inline.

#### Scenario: Reviewer verifies PA3/PA4 regression and cross-hub scope

- **WHEN** a reviewer inspects Section `2.3`
- **THEN** `F01`–`F08` regression covers prior PA3/PA4 functionality and remaining groups (`F04`, `F05`, and non-core UCs) without adding 13 per-UC sections or per-UC minimums
- **AND** cross-hub testing states the objective of denying unauthorized cross-hub access while leaving endpoint-specific HTTP `403`/`404` reconciliation to `BOOYAH-52` and feature owners

#### Scenario: Reviewer verifies AI functional correctness coverage

- **WHEN** a reviewer inspects Section `2.4`
- **THEN** `F07`/`UC18` coverage specifies factual fidelity/zero fabrication, omission and ambiguity/missing-fact flagging, controlled error/timeout fallback to manual drafting preserving raw notes, publication safety keeping unapproved/rejected drafts hidden from Riders, and separates standalone adapter evaluation (`BOOYAH-50`) from integrated Dispatcher workflow verification (`BOOYAH-53`)

#### Scenario: Reviewer verifies separation of QA execution and feature-owner specialized evidence

- **WHEN** a reviewer inspects Sections `1` and `2` regarding team-supplied functional/regression runs and quantitative NFR targets (`UC19` 1,000-order performance, `N04` mobile measurements, `N02` recommendation latency benchmark, AI factual omission rate, and AI latency/manual recovery timing)
- **THEN** `BOOYAH-53` distinguishes valid reusable team execution and specialized NFR evidence from fresh QA execution by Hải
- **AND** reused team evidence is permitted only when traceable to corresponding `Case ID`(s), `Tested Commit SHA` (the exact executed software revision, distinct from `Evidence Reference SHA` and merge commits), `execution date`, `tester`, `verification method`, `expected and actual results`, `Pass/Fail` status, accessible report/log/PR/issue references where available, and established applicability to the release candidate
- **AND** **Historical specialized evidence** (existing AI inference or benchmark records without an execution-time Git SHA) MAY be reused only when alternative provenance is documented (matching source hashes, identifiable source snapshots, model/configuration details, fixture identifiers or digests, execution dates, tester/AI attribution, verification methods, documented outcomes, explicit `Tested Commit SHA: unavailable` notice, and reviewed source equivalence/applicability) without ever presenting an `Evidence Reference SHA` as an original execution-time SHA
- **AND** evidence readiness (`Available`, `Partial`, `Potentially Outdated`, `Missing`) is explicitly separated from execution outcome (`Pass`, `Fail`) so a failed run with valid traceable records is preserved as failed evidence (not classified as missing evidence) and linked to a defect record in `BOOYAH-53`, while benchmark attempts, automated assertions, and functional test cases are never double-counted in QA summaries (`BOOYAH-53` AC2)
- **AND** missing, insufficient, outdated, or integrated UI/AI cases undergo targeted offline evidence preparation in `BOOYAH-52` (captured separately against a clean commit checkpoint without live AI calls or populating `TestCases.xlsx` official columns) or fresh QA execution/retesting under `BOOYAH-53` without duplicating valid benchmarks or weakening requirements

### Requirement: Reproducible entry and exit criteria

`docs/test/TestPlan.md` SHALL split Entry Criteria (`5.1`) into rolling PA3/PA4 regression and final integrated PA5 stages, and define Exit Criteria (`5.2`) requiring 100% coverage via verified team evidence or QA execution, commit-SHA traceability, defect links, team-reviewed release blockers, targeted replacement-SHA retests, and release-SHA handoff.

#### Scenario: QA checks staged entry and exit gates

- **WHEN** a candidate build is evaluated against Section 5
- **THEN** Entry Criteria (`5.1`) distinguish **Rolling PA3/PA4 regression & incremental functional testing** (relevant available build, seed, reviewed case batches, and dependencies so unavailable PA5 dependencies do not block baseline regression) from **Final integrated PA5 testing** (approved PA5 environment, `BOOYAH-47` seed, integrated features, and actual AI configuration)
- **AND** Exit Criteria (`5.2`) require 100% execution coverage across all designed core and regression cases through verified existing team evidence, targeted offline evidence, or additional QA execution where missing, insufficient, or outdated (with zero unresolved blocked cases), verified integrated `F01`–`F08` and actual `F07` inference with guide review recorded separately from standalone `F07` evidence, every executed or reused case traceable to its `tester`, `execution date`, `verification method`, and exact `Tested Commit SHA` / `Evidence Reference SHA` (or qualifying historical alternative provenance with `Tested Commit SHA: unavailable`), every `Fail` linked to at least one defect report, team-reviewed release blockers separate from severity, targeted replacement-SHA applicability review and retesting aligned with `BOOYAH-53` AC3, reconciled summary counts including total features tested without double-counting benchmark attempts or assertions, and verified **`Verified Release SHA`** handoff

### Requirement: Course-template-aligned conventions and PA5 Markdown/PDF compliance

`docs/test/TestPlan.md` Section 6 SHALL align case, summary, and defect conventions with `test-cases template-v1.1.xlsx` and `test-report template-v1.1.xlsx`, adding tested commit SHA per executed case, defect linkage per failure, total features tested in summaries, and `BOOYAH-53` AC3 replacement-SHA rules, with UTF-8/LF Markdown and PDF deliverables.

#### Scenario: Downstream owners apply template-aligned conventions

- **WHEN** `BOOYAH-52` and `BOOYAH-53` apply Section 6
- **THEN** the `Features`/`Test cases` columns and `Test summary report`/`Bug report` columns match the course templates verbatim—keeping `Pass` and `Fail` as the only official execution results (with temporarily blocked cases tracked separately and excluded from executed/passed/failed counts), and keeping `Defect ID` (`B001`...), `Severity` (`High`/`Medium`/`Low`, separate from team-reviewed release-blocker designation), and `Status` (`Open`/`Closed`)
- **AND** minimal supplementary rules require recording exact `Tested Commit SHA` (never presenting an `Evidence Reference SHA` as an original execution-time SHA, and recording `Tested Commit SHA: unavailable` plus alternative provenance where applicable for historical specialized evidence), verification method, and evidence reference on every executed or reused case (`Pass` or `Fail`), preserving the original `Tester`, `Tested Date`, `Tested Commit SHA`, `Fail` outcome, and known limitations (including documented AI quality failures such as `UC18-A-18`) on reused team evidence with candidate applicability documented in `Remark` (without relabeling teammate runs as Hải's fresh execution, omitting valid failures, or treating valid failed runs as missing evidence), keeping `TestCases.xlsx` `F:I` blank until `BOOYAH-53` formal acceptance even when targeted offline verification evidence is prepared in separate `docs/test/` records under `BOOYAH-52`, linking at least one Defect ID (`Bxxx`) for every `Fail` in `BOOYAH-53`, avoiding double-counting benchmark attempts/assertions/cases in `Test summary report` alongside total features tested, retaining sprint-fixed (`Closed`) defects, and following `BOOYAH-53` AC3 replacement-SHA retest/applicability rules before final `Verified Release SHA` handoff

#### Scenario: Deliverables satisfy PA5 submission rules

- **WHEN** `docs/test/TestPlan.md` and `docs/test/TestPlan.pdf` are updated under `BOOYAH-52`
- **THEN** both correspond in content, use English UTF-8/LF Markdown and legible A4 PDF formatting via `docs/management/pa3/export-pdf.py`, place immediate attribution below every section heading, preserve historical `BOOYAH-46` review attribution (`Lý Huỳnh Minh Đăng` PR `#46` approval at `b5d47ec`), and mark the `BOOYAH-52` policy revision pending assigned reviewer `Phạm Công Khánh` until completed

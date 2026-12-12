# Design

## Context

See [proposal.md](proposal.md) for the `BOOYAH-46` (`PA5-T01`) motivation and scope boundaries.

Authoritative inputs inspected on branch `docs/booyah-46-test-plan` (aligned with `origin/dev` at `6ce809ca95dcbfaa543290c638757b2d91ccc829`):
- **Assignment & Jira:** Local `PA5-2026.pdf` (Sections A–D, Submission Guidelines, Grading Criteria) and live Jira `BOOYAH-46`–`BOOYAH-57` (confirming `BOOYAH-46` AC1–AC3 and team dependencies).
- **Requirements & Use Cases:** [VisionDocument.md](../../../docs/requirements/VisionDocument.md) (`FR-01`–`FR-08`, `N01`–`N18`), [UseCaseModel.md](../../../docs/analysis-and-design/use-cases/UseCaseModel.md) (18 active UCs; `UC17` retired), and `UC-F01` through `UC-F06-F07`.
- **Testing Baselines & Contracts:** [PA3-F02-verification.md](../../../docs/test/PA3-F02-verification.md), [PA4-F03-F04-verification.md](../../../docs/test/PA4-F03-F04-verification.md), [96f7920-retest/README.md](../../../docs/test/pa4-verification/96f7920-retest/README.md), [pa5-fixtures/README.md](../../../docs/test/pa5-fixtures/README.md), [pa5-data-contract.test.mjs](../../../src/tests/pa5-data-contract.test.mjs), `src/tests/*`, and open PR #45 (`PA5-UC19-cases.md`, `PA5-F08-verification.md`).
- **Course Excel Templates (inspected locally):**
  - [test-cases template-v1.1.xlsx](../../../docs/draft/5/test-cases%20template-v1.1.xlsx):
    - `Features` sheet (`A5:D7`): `ID`, `Feature Name`, `Description`, `Remark` (examples `UC01`, `UC02`).
    - `Test cases` sheet (`A1:J10`): `Function/Feature ID`, `Case ID` (examples `UI01`–`UI04`, grouped by UC rows), `Test case name`, `Test step`, `Expected Result (ER)`, `Actual Result`, `Status` (`Pass`/`Fail`), `Tester`, `Tested Date`, `Remark`.
  - [test-report template-v1.1.xlsx](../../../docs/draft/5/test-report%20template-v1.1.xlsx):
    - `Test summary report` sheet (`A1:B2`): `Tester`, `Date` header rows only (summary body left blank for team completion).
    - `Bug report` sheet (`A1:I3`, cell comments by author): `Defect ID` (`B001`, `B002`), `Defect Title`, `Defect Description`, `Function ID`, `Severity` (comment `E1`: `High, Medium, or Low`), `Reported By`, `Date Reported`, `Status` (comment `H1`: `Open or Closed`), `Comment`.
- **Inaccessible source:** Kiệt's unmerged local F07 reference branch `feat/booyah-50-ai-note-normalization` (`98f5527`, `docs/test/PA5-F07-evaluation.md`) remains unavailable in this workspace.

## Goals / Non-Goals

**Goals:**
- Deliver a concise, academic, status-independent `docs/test/TestPlan.md` and matching `docs/test/TestPlan.pdf` strictly satisfying `PA5-2026.pdf`, `BOOYAH-46` AC1–AC3, and repository governance.
- Ground case, execution summary, and defect reporting conventions directly in the course Excel templates with only minimal supplementary fields.
- Preserve clear ownership boundaries separating `BOOYAH-46` (planning/conventions) from `BOOYAH-52` (cases/refinement), `BOOYAH-53` (execution/defects), and `BOOYAH-47`–`BOOYAH-51` (data/features/fixes).

**Non-Goals:**
- Writing detailed test cases or modifying Excel workbooks (`BOOYAH-52`), executing functional suites or filing bug reports (`BOOYAH-53`), or editing code, tests, schemas, or seeds.
- Adding unrequested artifacts (decorative Mermaid PNGs, permanent verification scripts `check.py`, SHA-256 verification docs, `docs/README.md` edits) or standalone sections (Test Strategy, Suspension/Resumption, RACI, Risks, Readiness/Discrepancies, 13 extra per-UC specs, or an `N01`–`N18` matrix).

## Decisions

### D1 — Compact 6-Section Outline

`docs/test/TestPlan.md` follows the exact 6-section outline aligned with the five `PA5-2026.pdf` Test Plan components and `BOOYAH-46` conventions:

1. **Test Objectives and Scope:** Purpose, overall functional landscape (`F01`–`F08`, 18 active UCs, `UC17` retired), `constitution.md` §5.2 exclusions (no VRP fleet optimizer, VoIP, or COD banking), explicit boundary between Hải's `BOOYAH-53` functional/regression/integrated-AI execution and feature-owner specialized NFR/benchmark evidence, and separation from downstream `BOOYAH-52`/`53`.
2. **Features to Be Tested:**
   - `2.1 Functional Test Coverage` — Clarify that the 18 active UCs frame the overall functional landscape, detailed planned case allocation targets the five selected core UCs, remaining functionality is covered through relevant feature-level regression (`2.3`) without per-UC minimums, concurrency/locking/state-transition/authorization checks apply where applicable, and `BOOYAH-52` handles reviewing/refining existing PA3/PA4 generated tests.
   - `2.2 Core Use Case Allocation` — Uniform, status-independent academic coverage for `UC02`, `UC06`, `UC09`, `UC18`, and `UC19` (≥10 cases each, ≥50 total), concisely stating focus areas and requirement-driven evaluation invariants without duplicating `Requirements Trace` lines already listed in the table, and fixing the summary row so it accurately reflects `F01`, `F02`, `F03`, `F06/F07`, and `F08` coverage rather than claiming `"All 8 Functional Groups Represented"` (since `F04` and `F05` are covered via Section `2.3`).
   - `2.3 Regression Test Coverage` — Concise feature-level `F01`–`F08` regression across PA3/PA4 baselines and remaining groups (`F04`, `F05`), without double-counting core cases or adding 13 extra UC sections; distinguish Hải's functional/regression execution from traceable feature-owner specialized NFR/benchmark evidence (`UC19` 1,000-order volume performance, `N04` mobile measurements, `N02` latency benchmark) without adding duplicate benchmark runs or separate NFR campaigns.
   - `2.4 AI Functional Correctness` — Non-duplicated `F07`/`UC18` AI verification strategy separating standalone adapter/owner evidence (`BOOYAH-50`: factual fidelity/omission rate, latency/manual recovery timing, error/timeout/invalid-JSON/quota fallback, mock labeling) from integrated Dispatcher review and publication safety (`BOOYAH-53`/`N13`), applying the evidence-reuse rule consistently.
3. **Test Environment and Tools:**
   - `3.1 Test Environment` — Pinned stack (`Node 24.x`, `Next.js 16.4.6`, `Prisma 7.10.1`, `PostgreSQL 18` isolated UTC `veylo_demo`), loopback origin, browser baseline, and brief `N17` cross-browser feasibility constraints without inventing unsupported system requirements or commitments.
   - `3.2 Testing Tools` — Existing repository tools (`node --test`, `playwright-core`, `benchmark-next-stop.mjs`, `npm run lint`/`typecheck`/`build`) and existing PDF export (`docs/management/pa3/export-pdf.py`).
   - `3.3 Test Data and Fixtures` — Concise reference to `BOOYAH-47` shared contract fixtures (`pa5-shared-data-contract-v0.1.json`), approved demo seeds, and isolated synthetic DB prerequisites without duplicating `BOOYAH-47` migration procedures.
4. **Test Schedule and Responsibilities:**
   - `4.1 Test Schedule` — PA5 milestone timeline (12–17 Dec 2026 ICT) integrating necessary upstream dependencies (`BOOYAH-47`–`BOOYAH-51`) into rolling and integrated QA milestones (`BOOYAH-52`–`BOOYAH-53`).
   - `4.2 Team Responsibilities` — Concise Jira-aligned responsibility table focused on testing/QA planning (`BOOYAH-46`), case authoring/consolidation (`BOOYAH-48`–`52`), QA execution (`BOOYAH-53`), and feature-owner fixes/specialized evidence—omitting unrelated non-QA Jira duties (`BOOYAH-54` demo rehearsal, `BOOYAH-55` reflective/AI report compilation, non-QA `BOOYAH-56`/`57` editorial tasks) except direct QA handoff links.
5. **Entry and Exit Criteria:**
   - `5.1 Entry Criteria` — Split cleanly into two execution stages aligned with `4.1` and `BOOYAH-53`: (a) **Stage 1: Rolling PA3/PA4 regression and incremental functional testing** requiring the relevant available build, seed, reviewed case batches, and module dependencies (so unavailable PA5 dependencies do not block baseline regression); and (b) **Stage 2: Final integrated PA5 testing** requiring the approved PA5 environment, `BOOYAH-47` synthetic seed, integrated `F01`–`F08` features, and actual AI configuration.
   - `5.2 Exit Criteria` — 100% designed cases executed (with all temporarily blocked cases resolved and executed), every executed case (`Pass` or `Fail`) traceable to its tested Commit SHA, every `Fail` linked to `>= 1` defect report, release blockers identified and reviewed by the team based on actual release impact, targeted replacement-SHA retesting aligned with `BOOYAH-53` AC3, reconciled per-feature summary including total features tested, and verified release-SHA handoff (`BOOYAH-46` AC2).
6. **Test Conventions:**
   - `6.1 Test Case Convention` — Reconciled with `test-cases template-v1.1.xlsx`.
   - `6.2 Defect Reporting Convention` — Reconciled with `test-report template-v1.1.xlsx`.
   - `6.3 Release SHA Convention` — Clean-tree commit SHA verification and `BOOYAH-53` AC3 replacement-SHA retesting rules.

### D2 — Cross-Hub HTTP `403`/`404` Policy & Known Requirements Discrepancy

- **Testing objective in `TestPlan.md`:** State the authorization objective as verifying that unauthorized cross-hub read and mutation attempts are denied without disclosing cross-hub data or modifying records, avoiding a blanket endpoint-level HTTP status mandate in the plan.
- **Endpoint-specific alignment:** When planning module verification, follow current team implementation (`F02` and `F03` shift endpoints currently return HTTP `404`; `F04` resolution and rider endpoints currently return HTTP `403`), without imposing `404` globally across all modules.
- **Known discrepancy recorded here (not silently waived):** `VisionDocument.md` requirement `N05` specifies HTTP `403 Forbidden` across `>= 24` negative scenarios, which diverges from existing `F02`/`F03` `404` behavior (`UC07` AUTH.3 / `96f7920-retest`). This design records the discrepancy openly without claiming `N05` compliance or altering requirements; final endpoint-specific expected-result reconciliation remains with `BOOYAH-52` and the responsible feature owners.

### D3 — Quantitative NFR Evidence Boundaries & Inline `N11`/`N17` Awareness

- Remove the standalone `N01`–`N18` verification matrix and separate NFR testing campaigns. Reference NFRs concisely inline only where directly supporting scope (`N02`, `N03`, `N04`, `N05`, `N06`, `N08`–`N10`, `N12`, `N13`, `N18`).
- **QA Execution vs. Feature-Owner Specialized Evidence (Sections 1 & 2):** Distinguish functional, regression, and integrated AI testing assigned to Hải (`BOOYAH-53`) from quantitative specialized verification/benchmark evidence provided by responsible feature owners (such as `UC19` 1,000-order reporting performance, `N04` mobile touch-target/viewport measurements, `N02` `500 ms` recommendation latency benchmark, `N09` AI factual omission rate, and `N12`/`N08` AI latency and manual recovery timing). Existing feature-owner evidence may be referenced only when traceable, verifiable, and applicable to the tested revision—explicitly identifying tested revision, verification method, expected and actual results, and an accessible report, log, or repository reference where available. Historical evidence must never be presented as verification of a newer release without establishing applicability, and relevant retesting is required when affected behavior changes—without introducing duplicate benchmarks in `BOOYAH-53` or weakening existing product requirements.
- **Inline `N11` and `N17` Awareness:** Mention `N11` (manual vs. AI-assisted comparison in `2.4`) and `N17` (cross-browser desktop/mobile compatibility in `3.1`) briefly, noting required resources and feasibility constraints without committing `BOOYAH-52`/`BOOYAH-53` to a formal user study or full multi-browser campaign unless explicitly required. Do not claim either is verified.

### D4 — Course Excel Template Reconciliation (Section 6)

Preserve all template worksheets and columns verbatim while adding only minimal supplementary conventions for `PA5-2026.pdf`, `BOOYAH-46`, `BOOYAH-52`, and `BOOYAH-53`:

- **From `test-cases template-v1.1.xlsx` (`6.1`):**
  - Keep `Features` (`ID`, `Feature Name`, `Description`, `Remark`) and `Test cases` (`Function/Feature ID`, `Case ID`, `Test case name`, `Test step`, `Expected Result (ER)`, `Actual Result`, `Status`, `Tester`, `Tested Date`, `Remark`).
  - *Minimal additions:* Use globally unique `Case ID` values (e.g., `UC02-01`.., `UC06-01`.., `UC09-01`.., `UC18-01`.., `UC19-01`.., `REG-F01-01`..; cross-reference contributor local IDs cleanly), record preconditions/fixture keys at the top of `Test step`, keep `Pass` and `Fail` as the only official execution results in `Status` (preserving the Excel template structure), and record the tested **`Commit SHA` on every executed case (`Pass` or `Fail`)** plus **`Linked Defect ID` (`Bxxx`) for every `Fail`** in `Remark`. Track any temporarily blocked test case separately from execution results (e.g., in `Remark` or a separate tracking note while `Status` remains unset); do not count blocked cases as executed, passed, or failed, and resolve and execute all blocked cases before satisfying the 100% execution exit criterion.
- **From `test-report template-v1.1.xlsx` (`6.2`):**
  - `Test summary report` provides only `Tester` and `Date` header rows; supplement its body with `Tested Commit SHA`, the explicit **Total Number of Features Tested** (required by `PA5-2026.pdf`), the per-feature execution summary table (`Feature/UC`, `Total Cases`, `Executed`, `Passed`, `Failed`, `Open Defects`, `Closed Defects`), and a separate tracking note/count for any temporarily blocked cases (excluded from executed, passed, and failed counts until resolved and executed).
  - Keep `Bug report`'s 9 columns (`Defect ID` formatted `B001`.., `Defect Title`, `Defect Description`, `Function ID`, `Severity` [`High`/`Medium`/`Low`], `Reported By`, `Date Reported`, `Status` [`Open`/`Closed`], `Comment`). Treat defect severity and release-blocker designation as separate concepts: do not automatically classify every `High` defect as a release blocker or add extra approval policies; identify and review release blockers as a team based on actual release impact (recording blocker status/review notes in `Comment`). Put *Steps to Reproduce* and *Expected vs. Actual Result* inside `Defect Description`, place *Linked Case ID(s)* and *Observed/Fixed/Retest SHA* inside `Comment`, and retain sprint-fixed (`Closed`) defects in the final report per `PA5-2026.pdf`.
- **Release SHA (`5.2` & `6.3`, aligned with `BOOYAH-53` AC3):** Record the exact 40-character `git rev-parse HEAD` of a clean `src/` tree for every test run. When a replacement SHA is introduced, retest affected cases, previously failed cases, and relevant shared regressions on the new commit; preserve original execution records and tested SHAs; establish and document the applicability of unaffected prior results to the replacement revision (avoiding automatic 100% reruns of unaffected cases after every change); and identify the final verified release SHA at QA handoff to `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`.

### D5 — Lean Deliverable Export & Existing Tooling

- Produce only `docs/test/TestPlan.md` (UTF-8, LF, English, immediate `Performed by / Reviewed by / Edited by` attribution after every heading) and `docs/test/TestPlan.pdf` via existing `docs/management/pa3/export-pdf.py`.
- Verify visually with existing `pdfinfo`/`pdftoppm` and `git diff --check` during Apply without creating permanent `check.py`, PNGs, SHA-256 verification docs, or modifying `docs/README.md`.

## Risks / Trade-offs

- **Fitting PA5 mandatory metadata into fixed Excel columns** → Placing preconditions in `Test step`, SHA/defect links in `Remark`/`Comment`, and reproduction/expected-actual structure in `Defect Description` preserves 100% compatibility with both `.xlsx` templates without altering template schemas.
- **Unresolved `N05` (`403` vs `404`) and `BOOYAH-47` schema timing** → Testing objectives verify cross-hub denial without hardcoding global status mismatches; Entry Criteria gate execution on `BOOYAH-47` approved seed availability, leaving endpoint reconciliation to `BOOYAH-52` and feature owners.

## Migration Plan

Not applicable. Documentation planning change only; zero database, schema, or code modifications.

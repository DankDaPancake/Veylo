# Proposal

## Why

[BOOYAH-46](https://thaikiet291006.atlassian.net/browse/BOOYAH-46) (`PA5-T01`, Criterion A — Test Plan, owner Trần Lê Hải, reviewer Lý Huỳnh Minh Đăng, due 12 December 2026 ICT) requires a concise, requirements-driven English Test Plan (`docs/test/TestPlan.md` and matching `docs/test/TestPlan.pdf` per `PA5-2026.pdf`) plus standardized case, defect, and release-SHA conventions for downstream tasks `BOOYAH-52` (T07), `BOOYAH-53` (T08), and `BOOYAH-57` (T12). Grounding the plan directly in `VisionDocument.md`, use-case specifications, and the course Excel templates keeps scope proportionate to `BOOYAH-46` without inflating downstream work.

## What Changes

- Author `docs/test/TestPlan.md` following a compact 6-section structure (`1. Test Objectives and Scope`, `2. Features to Be Tested`, `3. Test Environment and Tools`, `4. Test Schedule and Responsibilities`, `5. Entry and Exit Criteria`, `6. Test Conventions`) covering all five required `PA5-2026.pdf` Test Plan topics and `BOOYAH-46` AC1–AC3 in concise, non-repetitive academic English.
- Clarify that the 18 active use cases describe the overall functional landscape while detailed planned functional allocation targets the five selected core use cases (**UC02, UC06, UC09, UC18, UC19**, ≥10 cases each, ≥50 total; directly covering `F01`, `F02`, `F03`, `F06/F07`, and `F08`), remaining functionality is covered through feature-level `F01`–`F08` regression (`2.3`), and `F07`/`UC18` AI functional correctness (`2.4`) is covered without double-counting, applying concurrency, locking, state-transition, and authorization checks where applicable.
- Distinguish Hải's `BOOYAH-53` functional, regression, and integrated AI execution from specialized NFR/benchmark evidence owned by feature owners (referenced only when traceable, verifiable, and applicable to the tested revision), referencing NFRs inline (including brief `N11`/`N17` feasibility awareness) without standalone NFR campaigns or an `N01`–`N18` matrix.
- Split Entry Criteria into rolling PA3/PA4 regression/incremental testing vs. final integrated PA5 testing, align Exit Criteria and replacement-SHA retesting with `BOOYAH-53` AC3 (targeted retest preserving unaffected prior applicability rather than automatic full reruns), and ground Section 6 conventions in the local course templates ([test-cases template-v1.1.xlsx](../../../docs/draft/5/test-cases%20template-v1.1.xlsx) and [test-report template-v1.1.xlsx](../../../docs/draft/5/test-report%20template-v1.1.xlsx)) with per-case tested Commit SHA for every `Pass`/`Fail`, defect links for every `Fail`, and total features tested in the summary.
- Export matching `docs/test/TestPlan.pdf` using the existing repository exporter (`docs/management/pa3/export-pdf.py`).
- Preserve mandatory academic authoring principles: requirements-first expected behavior, validated reuse/refinement policy for PA3/PA4 tests, status-independent academic tone across the five selected use cases, immediate `Performed by / Reviewed by / Edited by` attribution below section headings, and strict separation of planned testing from execution evidence.
- **In-scope:** `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, OpenSpec artifacts under `openspec/changes/booyah-46-pa5-test-plan/`, and append-only AI usage logging in `docs/ai-log/PA5/thepenguinguy123.md`.
- **Out-of-scope:** Authoring detailed functional test cases or modifying Excel workbooks (`BOOYAH-52`), executing test suites or filing defect reports (`BOOYAH-53`), creating decorative Mermaid diagrams/PNGs, creating new permanent verification scripts (`check.py`) or SHA-256 verification docs, editing `docs/README.md`, creating 13 dedicated per-UC sections or an `N01`–`N18` verification matrix, adding separate `N11`/`N17` test campaigns, modifying application code/tests/schema/seeds (`BOOYAH-47`–`BOOYAH-51`), or committing, pushing, opening PRs, or updating Jira.

## Capabilities

### New Capabilities

- `pa5-test-plan`: Concise, verifiable documentation contract for Veylo's PA5 Test Plan (`docs/test/TestPlan.md` and `docs/test/TestPlan.pdf`), covering the five PA5 Test Plan topics, `BOOYAH-46` AC1–AC3, and course-template-aligned conventions for `BOOYAH-52` and `BOOYAH-53`.

### Modified Capabilities

None. Existing application capability specifications remain unchanged.

## Impact

- **Planned deliverables:** `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, and `docs/ai-log/PA5/thepenguinguy123.md`.
- **Code & database impact:** Zero production code, automated test code, Excel workbook, dependency, lockfile, or PostgreSQL schema/migration changes.
- **Dependencies & inaccessible inputs:** Coordinates with `BOOYAH-47` (shared contract fixtures `0.1.1` and approved seed/DB prerequisites), feature streams `BOOYAH-48`–`BOOYAH-51`, and downstream tasks `BOOYAH-52`–`BOOYAH-57`. Both course Excel templates (`test-cases template-v1.1.xlsx` and `test-report template-v1.1.xlsx`) were inspected locally under `docs/draft/5/`; Kiệt's unmerged local F07 branch `feat/booyah-50-ai-note-normalization` at `98f5527` remains unavailable in this workspace.

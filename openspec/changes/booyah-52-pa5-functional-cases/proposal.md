# Proposal

## Why

Jira `BOOYAH-52` (`PA5-T07`, updated `2026-12-15`) and `BOOYAH-53` (`PA5-T08`, updated `2026-12-15`) now allow `BOOYAH-53` to reuse valid, traceable execution evidence produced by team members, while `BOOYAH-52` requires reviewing PA3/PA4 generated tests, authoring `UC06` functional cases, refining all four merged feature-owner case sheets (`UC02`, `UC09`, `UC18`, `UC19`), closing validated `UC06` automated test gaps, and delivering a unified PA5 test case workbook (`docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, `docs/test/TestCases.pdf`) with blank execution fields. Synchronizing `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, and `openspec/specs/pa5-test-plan/spec.md` alongside this consolidated `BOOYAH-52` package prevents policy drift and establishes an evidence-first handoff to `BOOYAH-53` without premature official execution or production code edits.

## What Changes

- **In-scope:**
  - Synchronize `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, and `openspec/specs/pa5-test-plan/spec.md` to reflect the revised Jira `BOOYAH-52`/`BOOYAH-53` policy permitting reuse of valid, traceable team execution evidence (preserving historical `BOOYAH-46` review attribution from PR `#46` approval by `DankDaPancake` at commit `b5d47ec` and marking the `BOOYAH-52` update pending assigned reviewer `Phạm Công Khánh`).
  - Author `UC06` (`>= 10` meaningful functional cases reusing existing `F02` assets) and consolidate all five core use-case groups (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`; preserving all valid contributor rows, keeping all 23 existing `UC18` cases with refined `UC18-I01`–`UC18-I03` steps/expected results and zero additional `UC18` Case IDs, and mapping `F06` safety/concurrency/privacy/RBAC checks through `REG-F06`) plus `F01`–`F08` feature-level regression cases into `docs/test/TestCases.xlsx`, copied directly from `test-cases template-v1.1.xlsx` with its `Features` and `Test cases` worksheets, 10 columns, formatting, and structure preserved and `Actual Result`, `Status`, `Tester`, and `Tested Date` left blank for `BOOYAH-53`.
  - Author corresponding English `docs/test/TestCases.md` and `docs/test/TestCases.pdf` (with immediate `Performed by / Reviewed by / Edited by` attribution below every section heading) containing consistent `Features` and 10-column `Test cases` tables, the PA3/PA4 generated-test and contributor review/refinement record (`BOOYAH-52` AC2), the Execution Evidence Traceability & `BOOYAH-53` Handoff Matrix (separating evidence readiness [`Available`, `Partial`, `Potentially Outdated`, `Missing`] from historical execution outcome [`Pass`, `Fail`], preserving valid failed runs and known limitations such as `UC18-A-18` rescored `N10` failure for defect linkage in `BOOYAH-53` while leaving official execution columns blank), and the non-blocking Confirmed Feature-Owner Coordination / Potential Defect Register.
  - Add only `Cee-Ka`-approved minimum `UC06` automated test assertions in existing `F02` test files (`src/tests/orders.test.mjs`, `src/tests/orders-workspace.test.mjs`, and a single post-import `DeliveryAttempt === 0` invariant in `src/tests/orders.integration.mjs` approved by Khánh), allowing only targeted dry runs of newly added or modified unit tests during implementation.
- **Out-of-scope:**
  - Official test execution, live AI setup or external OpenRouter inference calls, full-suite execution, filling `Actual Result`/`Status`/`Tester`/`Tested Date`, or creating/populating `test-report template-v1.1.xlsx` (`Test summary report` and `Bug report` remain strictly reserved for `BOOYAH-53`).
  - Modifying production application code, Prisma schemas, migrations, or seeds; weakening expected results; or overwriting original contributor files (`docs/test/PA5-UC02-cases.md`, `docs/test/PA5-UC03-UC04-cases.md`, `docs/test/PA5-UC09-cases.md`, `docs/test/booyah-50/UC18-cases.md`, `docs/test/PA5-UC19-cases.md`).
  - Adding speculative Playwright suites for `F06`, automated Live AI + PostgreSQL suites, or redundant HTTP CSV parser duplicates; committing, pushing, opening PRs, or updating Jira.

## Capabilities

### New Capabilities
- `pa5-functional-cases`: Consolidated PA5 functional and regression test case workbook (`docs/test/TestCases.xlsx`), matching English Markdown/PDF (`docs/test/TestCases.md`, `docs/test/TestCases.pdf`), PA3/PA4 generated-test review record, evidence traceability handoff for `BOOYAH-53`, and validated minimum `UC06` automated test additions.

### Modified Capabilities
- `pa5-test-plan`: Extend `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, and `openspec/specs/pa5-test-plan/spec.md` to permit reuse of valid, traceable team execution evidence alongside specialized feature-owner evidence per updated Jira `BOOYAH-52` and `BOOYAH-53`.

## Impact

- **Documentation & Deliverables:** Updates `docs/test/TestPlan.md` and `docs/test/TestPlan.pdf`; creates `docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, and `docs/test/TestCases.pdf`; leaves `test-report template-v1.1.xlsx` and contributor `PA5-UC*-cases.md` sheets untouched.
- **Automated Tests:** Targeted additions (`G-AUT-01`–`G-AUT-03`, explicitly approved by `Cee-Ka` for `BOOYAH-52` implementation) only in `src/tests/orders.test.mjs`, `src/tests/orders-workspace.test.mjs`, and `src/tests/orders.integration.mjs` (zero edits to `src/app/`, `src/lib/`, or `src/prisma/`).
- **OpenSpec & Coordination:** Adds `pa5-functional-cases` and updates `pa5-test-plan`; coordinates non-blocking feature-owner follow-ups (1 comment on Issue `#55` + 4 scoped GitHub Issues for `Cee-Ka`, `Yelgsef`, and `DankDaPancake`), with `kiettheis0702` (`F08`) baseline retained; neither external coordination nor `BOOYAH-53` execution evidence blocks `BOOYAH-52` completion.

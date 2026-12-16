# Proposal

## Why

Jira `BOOYAH-53` (`PA5-T08`) requires formal QA execution acceptance, evidence consolidation, sprint defect reporting, and exact `Verified Release SHA` handoff across all `8` Veylo product features (`F01`–`F08`) and all `94` approved functional and regression test cases finalized in `BOOYAH-52` (`PR #67`, merge commit `7dae644`). Since the `BOOYAH-52` offline verification checkpoint (`d98a24df32f359f7077101b255fdd3ca78fc297a`), `PR #66` (`16272bf`, runtime `bb5be2d`, merged into `origin/dev` at `c60178d635a74943a2f6815ecdd898269a001fa1`) updated `src/app/dispatch/guides/review-workspace.tsx` and `src/tests/guides-workspace.test.mjs` to fix the `[High]` `D-05` concurrency overwrite defect and two related preparation/rejection races, unblocking `REG-F06-02` for formal retesting while leaving all other `src/` modules unchanged since `d98a24d`. A structured `BOOYAH-53` execution and reporting change is needed to verify the release candidate reproducibly, apply the approved `2026-12-16` Jira evidence-reuse and 4-SHA traceability policy without redundant reruns or live AI spend, consolidate confirmed sprint defects honestly, and deliver template-faithful PA5 Excel, Markdown, and PDF test deliverables for downstream `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`.

## What Changes

- **In-scope:**
  - Verify the current `origin/dev` release candidate (`c60178d635a74943a2f6815ecdd898269a001fa1` or newer if `dev` advances before apply) in an isolated `Node.js >=24.20.0 <25`, UTC PostgreSQL `18` (`veylo_demo`, 6 migrations, 4 seeds), and Playwright bundled Chromium environment (`VEYLO_F07_MODE=fixture`, zero live AI calls), running Stage 2 baseline checks (`lint`, `typecheck`, `build` `31/31`, `npm test` `242` pass, `RUN_NOTE_TIMEOUT_PROBE=1`, and `guides-persistence.integration.mjs`).
  - Execute targeted retesting on the release candidate for all cases affected by `PR #66` (`REG-F06-02` / `D-05`, `UC18-I01`, `UC18-I02`, `UC18-I03`, plus `guides-workspace.test.mjs` `22/22` and an optional quick `REG-F06-01` smoke) and run `tests/shift-rider-reporting.integration.mjs` (`11/11`) to confirm post-`BOOYAH-48` `UC19-12` auth alignment and PA5 4-seed compatibility across `UC19-01..18`.
  - Evaluate all `94` approved cases individually (`82` core across `UC02`, `UC06`, `UC09`, `UC18`, `UC19` + `12` `F01`–`F08` regression cases; preserving the 94-case baseline) to establish applicability of reusable team evidence (`d98a24d` offline passes, `PR #65` historical Gemma evidence with `Tested Commit SHA: unavailable` + alternative provenance, Issue `#59` live OpenRouter `UC18-02`/`UC18-11`/`UC18-I01`, `PR #64` Windows NTFS capture, `PR #45` `N03`, and PA4 `N02`) and record formal `Pass`/`Fail` outcomes with strict 4-SHA separation (`Tested Commit SHA`, `Evidence Reference SHA`, `Historical specialized evidence`, `Verified Release SHA`).
  - Consolidate the formal PA5 Bug Report (`B001`–`B006`) retaining sprint-fixed defects (`B001`–`B003` `Closed`; `B004` `D-05` and `B005` `PR #66` reject race `Closed` only upon passing `c60178d` retests) and open `B006` (`UC18-A-18` historical `N10` benchmark failure, preserved truthfully without double-counting into the 94 functional cases), while recording `D-06` (`GuidePreparation_outcome_check` `PROVIDER_ERROR` replay collapse) and open human validation gates (`N09`/`N10`/`N11`/`N15`) transparently as documented limitations/pending gates.
  - Complete and verify all six PA5 test execution deliverables: updated `docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, and `docs/test/TestCases.pdf` (columns `F:J` populated verbatim from `test-cases template-v1.1.xlsx`), plus new `docs/test/TestReport.xlsx` (derived verbatim from `test-report template-v1.1.xlsx`), `docs/test/TestReport.md`, and `docs/test/TestReport.pdf` with exact `Verified Release SHA` and 4-seed reproduction instructions for `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`.
- **Out-of-scope:**
  - Modifying production application source code (`src/app/`, `src/lib/`, `src/prisma/`), schemas, migrations, seeds, `src/tests/` permanent test files (unless separately approved), course Excel templates, or original contributor case sheets (`docs/test/PA5-UC*-cases.md`, `docs/test/booyah-50/UC18-cases.md`).
  - Scheduling new live OpenRouter AI inference calls, consuming external API credits, or re-running specialized NFR benchmarks (`N02` latency, `N09`/`N10`/`N12` 120-attempt Gemma suites) without explicit authorization.
  - Fabricating human validation sign-off (`N09` dual-human scoring, `N10` human oracle review, `N11` timing study, `N15` second-machine setup), claiming team release-blocker disposition before team confirmation, or executing OpenSpec sync/archive, commits, pushes, PRs, or Jira/GitHub updates inside the apply/proposal scope.

## Capabilities

### New Capabilities
- `pa5-test-execution`: Formal PA5 release-candidate verification, 94-case evidence acceptance and 4-SHA traceability, sprint defect consolidation (`B001`–`B006`), template-faithful `TestCases.{xlsx,md,pdf}` and `TestReport.{xlsx,md,pdf}` reporting, and reproducible `Verified Release SHA` handoff under `BOOYAH-53` (`PA5-T08`).

### Modified Capabilities
- None. Existing `pa5-test-plan` already codifies the `2026-12-16` Jira `BOOYAH-53` evidence-reuse, 4-SHA, anti-double-counting, and defect/severity conventions, and `pa5-functional-cases` remains intact as the completed `BOOYAH-52` pre-execution baseline.

## Impact

- **Documentation & Deliverables:** Updates `docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, and `docs/test/TestCases.pdf`; creates `docs/test/TestReport.xlsx`, `docs/test/TestReport.md`, and `docs/test/TestReport.pdf`; appends AI usage records in `docs/ai-log/PA5/thepenguinguy123.md`.
- **Application & Test Code:** Zero edits to `src/app/`, `src/lib/`, `src/prisma/`, or existing `src/tests/`. Targeted browser verification runs via temporary isolated scripts and disposable UTC PostgreSQL `18` containers torn down cleanly after capture.
- **Downstream Handoff & Governance:** Produces the verified release SHA, environment/seed reproduction steps, and defect/limitation register required by `BOOYAH-54` (Demo), `BOOYAH-56` (Docs reconciliation), `BOOYAH-57` (Packaging), and peer review by Lý Huỳnh Minh Đăng (`DankDaPancake`).

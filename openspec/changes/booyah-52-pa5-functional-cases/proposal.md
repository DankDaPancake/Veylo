# Proposal

## Why

Jira `BOOYAH-52` (`PA5-T07`) and `BOOYAH-53` (`PA5-T08`, updated `2026-12-16 00:57 +0700`) govern team evidence reuse using explicit commit traceability (`Tested Commit SHA`, `Evidence Reference SHA`, `Historical specialized evidence` alternative provenance, and `Verified Release SHA`) and forbid double-counting benchmark attempts, automated assertions, and functional test cases. Since initial `BOOYAH-52` implementation, `test/booyah-52-pa5-functional-cases` merged `origin/dev` (`a0bda18` via merge commit `38f994c`), bringing in PRs `#62` (`UC18` mid-prep cancel/manual fallback, closing Issue `#58`), `#63` (PA4 legacy `%3A` guide route decode & post-login redirect), `#64` (cross-platform F07 capture permissions), and `#65` (`Gemma-UC18.md` historical provenance & `PA5-Admin-Guides.md`, closing Issue `#60`), plus Khaled/Khánh's (`Cee-Ka`) Issue `#59` evidence (`UC18-02`, `UC18-11`, `UC18-I01`–`I03`, `N04`, and two explicit offline `UC18-I01` gaps). Revising `booyah-52-pa5-functional-cases` aligns the consolidated 94-case baseline (`82` core + `12` regression), reconciles all merged evidence and defect history, and plans targeted offline verification against a clean commit checkpoint (zero live AI calls) to minimize redundant work in `BOOYAH-53` without touching production code or populating official `BOOYAH-53` execution columns.

## What Changes

- **In-scope:**
  - Synchronize `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, and `openspec/specs/pa5-test-plan/spec.md` with the `2026-12-16` Jira `BOOYAH-53` evidence-reuse policy: explicitly distinguishing `Tested Commit SHA`, `Evidence Reference SHA`, `Historical specialized evidence` (alternative provenance with `Tested Commit SHA: unavailable`), and `Verified Release SHA`, while banning double-counting of benchmark attempts, automated assertions, and functional test cases (preserving `BOOYAH-46` approval by `DankDaPancake` at `b5d47ec` and keeping `BOOYAH-52` pending assigned reviewer `Phạm Công Khánh`).
  - Reassess the consolidated `94`-case baseline (`82` core across `UC02`, `UC06`, `UC09`, `UC18`, `UC19` + `12` `F01`–`F08` regression cases; `0` new Case IDs) across `docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, and `docs/test/TestCases.pdf`: align `UC18-I03` (PR `#62` Branch `1e`), `REG-F06-01` (PR `#63` PA4 legacy `%3A` decode & `/sign-in?next=...` redirect), and `REG-F07-01` (PR `#64` POSIX + Windows NTFS DACL capture); update the automated test inventory to `37` executable files (`25` unit/HTTP/workspace, `10` integration, `2` browser); and keep `Actual Result`, `Status`, `Tester`, and `Tested Date` completely blank until `BOOYAH-53` formal acceptance.
  - Consolidate PA3/PA4/PA5 evidence across PRs `#45`, `#47`–`#50`, `#62`–`#65`, Issues `#51`/`#55`/`#57`–`#61`, `Gemma-UC18.md`, `PA5-Admin-Guides.md`, and `PR64-windows-capture-verification.md` (preserving `UC18-A-18` `Fail`, open `N09`/`N10` gates, sprint-fixed defects `D-01`–`D-03`, and non-blocking open items `D-05` in open PR `#66`, `D-06` in Issue `#55`, and open Issue `#61`).
  - Preserve validated `Cee-Ka`-approved `UC06` automated test additions (`G-AUT-01`–`G-AUT-03` in `src/tests/orders.test.mjs`, `orders-workspace.test.mjs`, and `orders.integration.mjs`; `0` new mandatory automated test edits in `BOOYAH-52`), establish a clean Git commit checkpoint, execute only targeted offline checks on `Node.js >=24.20.0 <25` + isolated UTC PostgreSQL 18 + Playwright Chromium (`VEYLO_F07_MODE=fixture`, zero live AI calls), and capture sanitized results in `docs/test/BOOYAH-52-targeted-offline-verification.md`.
- **Out-of-scope:**
  - Official `BOOYAH-53` acceptance sign-off, filling `TestCases.xlsx` columns `F:I`, populating `test-report template-v1.1.xlsx` (`Test summary report` / `Bug report`), or running live AI OpenRouter calls/external API credits without explicit authorization.
  - Modifying production application code (`src/app/`, `src/lib/`, `src/prisma/`), schemas, migrations, seeds, `openspec/specs/` main specs, or original contributor files (`docs/test/PA5-UC*-cases.md`, `docs/test/booyah-50/UC18-cases.md`).
  - Unsolicited edits/rewrites of feature-owner test suites (e.g., `guides-workspace.test.mjs` linked to Khánh/Đăng & open PR `#66`), redundant NFR benchmark repeats (`N02`, `N03`, `N09`, `N10`, `N12`), or waiting on pending Issue `#61` / PR `#66` to complete `BOOYAH-52`.

## Capabilities

### New Capabilities
- `pa5-functional-cases`: Consolidated 94-case PA5 workbook (`docs/test/TestCases.xlsx`), matching English Markdown/PDF (`docs/test/TestCases.md`, `docs/test/TestCases.pdf`), `37`-file review/evidence traceability & sprint defect history, validated `UC06` automated test additions, and targeted offline verification evidence (`docs/test/BOOYAH-52-targeted-offline-verification.md`) prepared for `BOOYAH-53`.

### Modified Capabilities
- `pa5-test-plan`: Extend `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, and `openspec/specs/pa5-test-plan/spec.md` to permit reuse of valid, traceable team execution evidence alongside specialized feature-owner evidence per updated Jira `BOOYAH-52` and `BOOYAH-53`.

## Impact

- **Documentation & Deliverables:** Updates `docs/test/TestPlan.md`, `docs/test/TestPlan.pdf`, `docs/test/TestCases.xlsx`, `docs/test/TestCases.md`, `docs/test/TestCases.pdf`, and creates `docs/test/BOOYAH-52-targeted-offline-verification.md` (alongside `docs/test/PR64-windows-capture-verification.md`); leaves `test-report template-v1.1.xlsx` and contributor `PA5-UC*-cases.md` sheets untouched.
- **Automated Tests:** Retains `G-AUT-01`–`G-AUT-03` in `src/tests/orders.test.mjs`, `src/tests/orders-workspace.test.mjs`, and `src/tests/orders.integration.mjs` with zero new mandatory automated test edits and zero edits to `src/app/`, `src/lib/`, or `src/prisma/`.
- **OpenSpec & Coordination:** Updates `pa5-functional-cases` and `pa5-test-plan`; records resolved Issues `#58`–`#60`, merged PRs `#62`–`#65`, and non-blocking open items (PR `#66` including `[High]` concurrency finding `D-05`, Issue `#55`, Issue `#61`), deferring formal `BOOYAH-53` QA acceptance and any replacement-SHA retests to `BOOYAH-53`.

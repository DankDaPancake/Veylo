# PA5 F08 · Shift and Rider Reporting

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

BOOYAH-51 implements UC19 at `/dispatch/reports`. Open **Shift and rider reports** from Delivery monitoring as an active Dispatcher. Select an inclusive date range and optional shift and rider. The report reads the selected hub's data from one PostgreSQL snapshot.

## Cohorts and historical data

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

The implementation follows FR-08-1 through FR-08-3, UC19/P06 and the BOOYAH-47 fixture at `96f8a07`. A 20-minute failure in the first shift and a 10-minute success in the second shift produce one delivered Order, two final Attempts, 50% attempt success and a 15-minute mean. A report ending before the retry shows the Order as open. Selecting the second shift alone shows the successful Attempt and zero Orders started.

Orders use the first valid Start across same-hub history. A later same-hub outcome can complete that cohort before cutoff. The Attempt cohort uses the actual executing shift and rider and the finish time. A valid in-window finish remains in the outcome cohort when its Start is missing or reversed. Duration excludes that sample. Terminal closure uses the recorded `FailureResolution.decidedAt` even when a legacy failed Attempt has no usable finish time. That Attempt is reported as missing its outcome timestamp. Valid rows at the closing midnight enter the following day.

For historical shifts, PA4 lacks the assignment time on `ShiftStop`. A same-order, same-hub redispatch proves assignment of its destination stop. An Order created at or after cutoff excludes an otherwise unproven stop. A retained stop without timing evidence can still make the denominator uncertain. The report shows the verified worked and known counts and a dash for the affected denominator and progress rate. Withdrawals before Start are excluded. No schema change or historical backfill is needed to view this report. Once assignment history is approved and recorded by BOOYAH-47, its owning change can supply a more complete denominator. Shift assignment labels use the recorded shift rider. Attempt attribution uses the rider on each original attempt.

## Reproduce the checks

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

Use an isolated local PostgreSQL database named `veylo_demo` in UTC. Install and generate the pinned client, apply the existing PA4 migrations, seed the demo accounts and start the app using the [application setup](../../src/README.md). Keep the application and verification script connected to the same disposable database. The verified app used PostgreSQL 18.7, Node v24.20.0, Next.js 16.4.6 and Edge headless. The browser checks use the Chromium build installed for the pinned Playwright version by default. Set `PLAYWRIGHT_CHANNEL=msedge` or `PLAYWRIGHT_CHANNEL=chrome` to use an installed browser instead.

Run these commands from `src`. Install Chromium once if using the default browser.

```powershell
npm test
npm run lint
npm run typecheck
npm run build
npx --no-install openspec validate booyah-51-shift-rider-reporting --strict
$env:VEYLO_ENABLE_DEMO_SEED = '1'
$env:VEYLO_TEST_URL = 'http://127.0.0.1:3151'
npx --no-install playwright-core install chromium --only-shell
node --env-file=.env.local --test --test-concurrency=1 tests/shift-rider-reporting.integration.mjs
```

Set `VEYLO_TEST_URL` to the running local port and load the local environment file configured for the test candidate. Seed setup and the integration test write only synthetic data in the disposable database. The test cleans up temporary fixture IDs on completion. Optionally set `VEYLO_F08_SCREENSHOTS` to a local output directory for desktop and mobile captures.

On a candidate with BOOYAH-48, also run `npm run db:seed:pa4` against the same database before the Reporting integration test. Its wrong-role check uses the assigned `rider-a@example.test` fixture and the documented PA3 demo password.

## Initial verification on 11 December 2026

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

| Check | Observed result on 11 December 2026 |
| --- | --- |
| Baseline unit suite and new metrics | Baseline 65 tests. Candidate 75/75 passed, with 10 new calculations and boundary tests. |
| Lint, typecheck, build and OpenSpec | All passed. Production build lists `/dispatch/reports` as a dynamic route. |
| PostgreSQL and HTTP | 9/9 test entries passed, including cutoff, retry filters, inactive Dispatcher, other-hub filters, invalid input and empty scope. |
| Browser | Opened Reports from Delivery monitoring in Edge, submitted two dates and checked the rendered metrics. At 390 CSS pixels the document fit within the viewport. Tables retain their own scroll container. |
| Unavailable reads | Two real database lock probes reproduced the retryable error. The retry preserved shift and rider and reloaded successfully after releasing each lock. |
| Read-only behavior | The recorded report fixture attempt snapshot matched its pre-report state. |

An integration regression exposed a successful outcome that was lost from the Order cohort when its unreliable Start was after cutoff. The original query displayed zero delivered Orders with one successful Attempt. After the history query included records with valid pre-cutoff finishes, both counts returned one. The invalid duration stayed excluded.

### Initial N03 local benchmark

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

Thirty warm HTTP requests included authorization, the report read and aggregation, server rendering, and receipt of the HTML body. The independent fixture expected 1,000 distinct Orders, 600 delivered, 400 open, 600 successful Attempts and 500 failed Attempts after 100 retries. Every request matched these counts. Nearest-rank p95 was 343 ms and the maximum was 348 ms on the local app and database. The measurements apply to this test environment.

## Review handoff

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

Đăng reviews the code and can reproduce the metric definitions and isolated checks using the instructions above. Kiệt contributes the [18 UC19 cases](PA5-UC19-cases.md) to BOOYAH-52 for Hải to review and consolidate. Hải executes the cases on the combined PA5 build and records the results under BOOYAH-53. Shared navigation and any newer historical assignment data are tracked by BOOYAH-47. See the [OpenSpec change](../../openspec/changes/booyah-51-shift-rider-reporting/proposal.md).

## Historical reporting retest on 11 December 2026

Performed by Codex for Thái Kiệt. Reviewer: pending. Edited by Codex.

On the previous candidate `e2ecf63`, the new PostgreSQL cases reproduced two reporting defects. A destination shift showed unavailable progress despite having one documented redispatch and one Order created at the exclusive cutoff. The adjusted report shows zero worked stops out of one eligible assignment. A known terminal decision was omitted when its failed Attempt had no finish time. The adjusted report counts one terminal Order, flags the missing finish and excludes the Attempt from final outcomes and average duration.

The retest passed 77/77 repository tests and 11/11 HTTP, PostgreSQL and browser test entries. Lint, typecheck, build and strict OpenSpec validation passed. Both blocked-read probes recovered with the original filters. Thirty warm requests on 1,000 Orders and 1,100 Attempts matched all expected counts, with p95 333 ms and maximum 342 ms. Legacy stops without sufficient timing evidence still show an unavailable workload denominator.

## PR #45 review retest on 12 December 2026

Performed by Codex for Thái Kiệt. Reviewer: pending (Lý Huỳnh Minh Đăng). Edited by Codex.

The original candidate showed a Rider with all-zero counts when its records contributed no in-range activity. It also cleared the displayed shift and Rider after a report-read failure. The revised report omits zero-activity rows, shows missing finishes per Rider, retains submitted filters after a read failure and displays the selected shift in the scope. Retry performs a fresh document navigation.

All 79 repository tests passed, along with lint, typecheck, the production build and strict OpenSpec validation. The 11 integration test entries passed on both the pinned Chromium headless shell and the installed Microsoft Edge channel. Each run blocked PostgreSQL twice and exercised Retry and Apply filters in the actual browser. Both actions made a fresh document request with the original dates, shift and Rider. Each 30-read benchmark matched the expected counts for 1,000 Orders and 1,100 Attempts. Local HTTP p95 was 75 ms in the Chromium run and 75 ms in the Edge run. Full PA5 verification is pending.

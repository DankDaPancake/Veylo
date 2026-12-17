# Veylo — PA5 Test Summary & Defect Report (`BOOYAH-53`)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

**Review status reconciliation, 17 December 2026.** Phạm Công Khánh (`Cee-Ka`) approved [PR #68](https://github.com/DankDaPancake/Veylo/pull/68) at `ae2e7c8545a83eb308f26b183cc0ff351ab6d616`. Pending references below retain the earlier snapshot or the separately assigned reviewer; they do not negate this actual PR review. The requester confirmed all human review, approval and acceptance on 17 December 2026. This is requester-reported acceptance, not a new test run or newly supplied N09/N10/N11/N15 measurement. Workbook case data and defect dispositions are unchanged.


- **Project:** Veylo (Velocity Flow) — Group 09 (BOOYAH), CS300 Introduction to Software Engineering
- **Deliverable:** PA5 Test Report & Release Verification ([BOOYAH-53](https://thaikiet291006.atlassian.net/browse/BOOYAH-53) / `PA5-T08`)
- **Workbook Counterpart:** [TestReport.xlsx](TestReport.xlsx) (`Test summary report` & `Bug report` worksheets preserving `test-report template-v1.1.xlsx`)
- **Test Cases Counterpart:** [TestCases.md](TestCases.md) & [TestCases.xlsx](TestCases.xlsx) (`94` consolidated functional & regression cases)
- **Tester / QA Lead:** Trần Lê Hải (`thepenguinguy123`, AI-assisted) with reused verified evidence from Thái Kiệt, Phạm Công Khánh, Nguyễn Thành Trung, and Lý Huỳnh Minh Đăng
- **Assigned Peer Reviewer:** Lý Huỳnh Minh Đăng (`DankDaPancake`, Pending `BOOYAH-53` review)
- **Date Executed / Reported:** `2026-12-16` (`UTC+07:00`)
- **Verified Release SHA:** `c60178d635a74943a2f6815ecdd898269a001fa1` (`origin/dev` after `PR #66`)
- **BOOYAH-52 Checkpoint SHA:** `d98a24df32f359f7077101b255fdd3ca78fc297a` (`PR #67` baseline audit)

---

## 1. Executive Summary & Release Readiness Verdict
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

Formal `BOOYAH-53` QA execution across all **8 product features (`F01`–`F08`)** and **13 non-overlapping test groups** (`82` core use-case tests + `12` feature regression tests = **94 cases**) achieved **94 Executed, 94 Passed, 0 Failed, and 0 Unresolved Blocked cases (`100.0%` pass rate)** against Release Candidate **`c60178d635a74943a2f6815ecdd898269a001fa1`**. All code changes merged between the `BOOYAH-52` checkpoint (`d98a24d`) and `c60178d` were isolated strictly to `PR #66` (`src/app/dispatch/guides/review-workspace.tsx` and `src/tests/guides-workspace.test.mjs`), resolving `B004` (`D-05` stale draft overwrite) and `B005` (`UC18` reject race) while leaving zero modifications in `F01`–`F05`, `F07`, or `F08`.

| Metric / Governance Dimension | Verified Result (`c60178d`) | Notes & Policy Reconciliation |
| :--- | :---: | :--- |
| **Product Features Tested** | **8** (`F01`–`F08`) | Aligned with Vision v1.6 without double-counting core UC groups as extra features |
| **Consolidated Non-Overlapping Groups** | **13** (`5` Core UC + `8` Regression) | `UC02` (17), `UC06` (12), `UC09` (12), `UC18` (23), `UC19` (18), `F01`–`F08` Reg (`12`) |
| **Executed / Total Functional Cases** | **94 / 94** (`100.0%`) | `0` skipped, `0` partial, `0` missing, `0` blocked (`REG-F06-02` unblocked via `PR #66`) |
| **Passed / Failed Functional Cases** | **94 Passed / 0 Failed** | All statuses strictly use `Pass` / `Fail` per PA5 Jira AC5 |
| **Sprint Defect Disposition** | **5 Closed / 1 Open** (`B001`–`B006`) | `B001`–`B005` verified `Closed`; `B006` (`UC18-A-18` `N10`) retained `Open`, **Non-Release-Blocking** |
| **Technical QA Gate Verdict** | **PASS (`c60178d`)** | Clean Stage 2 baseline + targeted `PR #66` + `UC19` verification with zero `src/` edits |
| **Remaining External / Human Gates** | **Pending** | `BOOYAH-53` peer review (`Lý Huỳnh Minh Đăng`), administrative closure of `Issue #55` (technical `F03`/`F04`/`F06`/`F07` persistence & `N18` evidence verified), & `N09`/`N10`/`N11`/`N15` human validations |

---

## 2. Test Summary Report (`Test summary report` Worksheet Mirror)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

Total Number of Features Tested: **8** (`F01`–`F08`), reconciled across **13** non-overlapping test groups matching [TestReport.xlsx](TestReport.xlsx) cell-for-cell:

| Group ID | Feature / Test Group Name | Total Cases | Executed | Passed | Failed | Open Defects | Closed Defects |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| UC02 | Manage User Accounts (F01) | 17 | 17 | 17 | 0 | 0 | 0 |
| UC06 | Import Orders from CSV (F02) | 12 | 12 | 12 | 0 | 0 | 0 |
| UC09 | Plan Delivery Shift (F03) | 12 | 12 | 12 | 0 | 0 | 0 |
| UC18 | Prepare, Review & Publish Guide (F06/F07) | 23 | 23 | 23 | 0 | 1 | 2 |
| UC19 | View Shift & Rider Reports (F08) | 18 | 18 | 18 | 0 | 0 | 0 |
| F01 | F01 Regression — Auth, Hub Settings & Audit (UC01, UC03, UC04) | 3 | 3 | 3 | 0 | 0 | 0 |
| F02 | F02 Regression — Manual Orders, Search & Edit/Cancel (UC05, UC07, UC08) | 1 | 1 | 1 | 0 | 0 | 0 |
| F03 | F03 Regression — Shift List, Adjustments & Order Removal (UC10) | 1 | 1 | 1 | 0 | 0 | 0 |
| F04 | F04 Regression — Rider Execution & Resolution (UC11–UC13) | 2 | 2 | 2 | 0 | 0 | 0 |
| F05 | F05 Regression — Next-Stop Recommendation (UC14) | 1 | 1 | 1 | 0 | 0 | 0 |
| F06 | F06 Regression — Rider Guides, Conflicts, Privacy & RBAC (UC15, UC16, UC18) | 2 | 2 | 2 | 0 | 0 | 2 |
| F07 | F07 Regression — Adapter Contract, Deadline & Capture Safety | 1 | 1 | 1 | 0 | 0 | 1 |
| F08 | F08 Regression — Reporting Stability & Zero-Attempt Safety | 1 | 1 | 1 | 0 | 0 | 0 |
| TOTAL | Consolidated Totals (8 Features, 13 Non-Overlapping Groups) | 94 | 94 | 94 | 0 | 1 | 5 |

**Executed Case Pass Rate:** `94 / 94 = 100.0%` | **Blocked Cases Tracked Separately:** `0`

### 2.1 Anti-Double-Counting & Taxonomy Governance
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

1. **Zero Assertion/Benchmark Double-Counting:** Repository unit/workspace assertions (`248` passed / `1` opt-in skip in `npm test`), `20s` deadline probe cases (`58`), `guides-workspace` unit tests (`22`), `shift-rider-reporting` integration steps (`11`), `120` historical Gemma benchmark attempts (`fidelity-v4` + `ambiguity-v5` + `failure-modes-v2`), and historical sprint retests are never added to the `94` functional/regression case count.
2. **Standalone `F07` vs. Integrated `F06`/`F07` Separation:** Standalone AI normalization adapter checks (`UC18-01`..`14`, `UC18-B01`..`B06`, `REG-F07-01`) remain explicitly distinct from integrated Dispatcher review/edit/reject/publish workflows (`UC18-I01`..`I03`, `REG-F06-02`).
3. **`B006` (`UC18-A-18`) Accounting:** Preserved transparently as `Open` (`Fail`, `Medium`, non-release-blocking) under `UC18` (`Open Defects = 1`) without mutating `UC18` (`23/23 Passed`) or inventing an extra functional case ID.

---

## 3. Verification Environment, Baseline & Targeted Execution Results (`c60178d`)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

### 3.1 Isolated Execution Environment & Release Delta Check
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

- **Candidate Revision:** `HEAD` (`test/booyah-53-pa5-test-execution`) === live `origin/dev` === `c60178d635a74943a2f6815ecdd898269a001fa1` (`git ls-remote origin refs/heads/dev`).
- **Revision Diff vs. `BOOYAH-52` (`d98a24d..c60178d`):** `git status --short src/` is clean (`0` local edits); `git diff --numstat d98a24df32f359f7077101b255fdd3ca78fc297a..c60178d635a74943a2f6815ecdd898269a001fa1 -- src/` contains solely `PR #66` edits to `src/app/dispatch/guides/review-workspace.tsx` (`+77 / -13`, `90` total changed lines in `--stat`) and `src/tests/guides-workspace.test.mjs` (`+239`).
- **Isolated Runtime Stack:** Disposable Node.js `v24.20.0` (`npm 11.19.0`), disposable `postgres:18-alpine` container (`TZ=UTC`, database `veylo_demo`, all `6` Prisma migrations `20261120000100_f02_shared`..`20261214000100_pa5_storage_integrity`), all `4` seed scripts (`db:seed`, `db:seed:pa4`, `db:seed:rider`, `db:seed:pa5` with `VEYLO_ENABLE_DEMO_SEED=1`, `VEYLO_OPERATING_HUB_CODE=pa4-a`), loopback Next.js production server (`127.0.0.1`), Playwright bundled Chromium `159.0.8154.6`, and `VEYLO_F07_MODE=fixture` (`OPENROUTER_API_KEY=""`).

### 3.2 Phase 1 Baseline Checks on `c60178d`
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

| Baseline Verification Check | Command Executed | Observed Result (`c60178d`) |
| :--- | :--- | :--- |
| Static Lint | `npm run lint` | **Pass** (`0` errors, exit `0`) |
| TypeScript Check | `npm run typecheck` | **Pass** (`0` errors, exit `0`) |
| Guarded Production Build | `npm run build` (`next build --webpack`) | **Pass** (`31/31` pages, `20.0 s`, peak physical RAM `70.895%`, `ABORTED=False`, exit `0`) |
| Unit & Workspace Suite | `npm test` | **Pass** (`248` passed, `0` failed, `1` opt-in skipped `RUN_NOTE_TIMEOUT_PROBE`, `5773.73 ms`, exit `0`) |
| 20s Timeout Deadline Probe | `RUN_NOTE_TIMEOUT_PROBE=1 OPENROUTER_API_KEY="" node --test tests/note-normalization.test.mjs` | **Pass** (`58/58` passed, `REAL_TIMEOUT_PROBE_MS=20002.1 ms`, total `20160.50 ms`, exit `0`) |
| Guides PostgreSQL Persistence | `node --test tests/guides-persistence.integration.mjs` | **Pass** (`1/1` passed, `19409.48 ms`, exit `0`) |

### 3.3 Phase 2 Targeted Retest Results (`PR #66`, `B004`/`B005`, & `UC19` on `c60178d`)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

1. **`guides-workspace.test.mjs` (`c60178d`):** `node --test tests/guides-workspace.test.mjs` -> **Pass (`22/22` passed, `1000.81 ms`, exit `0`)**.
2. **Playwright E2E Verification of `PR #66` (`2026-12-16 17:47:09 +07:00`, Chromium `159.0.8154.6`, `http://127.0.0.1:3153`):**
   - **`REG-F06-02` (`B004` / `D-05` + `409` + Privacy + `N13` RBAC): Pass** — On draft `cmxq0algg00016ss703g44ej7`, concurrent PATCH incremented revision while title-only edits sent exact payloads `[{"expectedRevision": 2, "title": "Title only change 1"}, {"expectedRevision": 4, "title": "Title only change 2"}]` reaching `dbRevision: 5` and preserving `dbUncertainty: ["access [ambiguous]: security booth"]` cleanly; two-tab `S18-14` `409` verified (`true`); privacy block code `PRIVATE_CONTENT_BLOCKED` verified; `N13` RBAC probes returned `admin: 403`, `rider: 403`, `hubBQueue: 200` with `hubBDrafts: 0`, and cross-hub PATCH `hubBPatch: 404`.
   - **`UC18-I01` (Post-Approve Edit & Publish on `c60178d`, paired with Issue `#59` `976ddb3` Live AI): Pass** — Created note `cmxq0amj700026ss77affdnbx` -> draft `cmxq0amou00036ss7mn17ob70` (`S15-03`/`S15-05` hidden pre-approval), completed guidance + title-only edit preserving `["parking"]`, exercised `S18-10` confirm cancel, then published `cmxq0ango00066ss7eujkwdn3` + AuditEvent `cmxq0angu00076ss7mjupu6lm` (`S15-02` visible).
   - **`UC18-I02` (`B005` Reject Race + Cancel/Confirm): Pass** — On `cmxq0annz00086ss79eq6xi0t`, delayed prepare on `pa5-note-partial` did not reset `S18-11` or typed rejection reason (`b005RaceReasonPreserved: true`); `S18-11` cancel aborted rejection; confirming emitted decision `cmxq0ao7f000a6ss7vcc1pajj` and left `pa5-guide-full` intact.
   - **`UC18-I03` (`S18-06`, Branch `1e`, `B002` Cancel/Fallback & `N08`): Pass** — Observed `S18-06` (`true`), clean mid-prep cancel (`true`), intact mid-prep manual input (`true`), `N08` timeout recovery in **`233 ms`** (`<= 10,000 ms`), and `MANUAL` published guide `cmxq0apc5000g6ss7zymoaoui` visible on Rider `S15-02`.
   - **`REG-F06-01` Smoke Check: Pass** — Unauthenticated hit returned `307` (`anonRedirectStatus: 307`) to login and PA4 percent-encoded legacy guide round-trip succeeded (`true`).
3. **`UC19` Reporting Integration Suite (`tests/shift-rider-reporting.integration.mjs` on 4-Seed `c60178d`):**
   - `node --test --test-concurrency=1 tests/shift-rider-reporting.integration.mjs` -> **Pass (`11/11` passed, `0` failed, `0` skipped, `44189.25 ms`, exit `0`)**.
   - Confirmed `UC19-12` (`450.52 ms`, post-`BOOYAH-48`/`PR #50`), browser report + filter (`631.65 ms`), DB lock-recovery `Retry`/`Apply filters` (`13446.81 ms`), and `N03` `1,000` Orders / `1,100` Attempts (`54.5%`, **`p95 = 564 ms`, `max = 569 ms < 2,000 ms` limit**).
4. **Corroborating Feature-Owner `F04 / N18` Verification (`c60178d`):**
   - Posted by `Thái Kiệt` (`@kiettheis0702`, `2026-12-16 18:17 ICT`, [GitHub Issue #55 comment `7768801178`](https://github.com/DankDaPancake/Veylo/issues/55#issuecomment-7768801178)) on Windows, Node.js `24.20.0`, PostgreSQL `18.7 UTC` (`veylo_demo`, 6 migrations, 4 seeds, loopback production build): `node --test --test-concurrency=1 tests/rider-start.integration.mjs tests/delivery-resolution.integration.mjs` -> **Pass (`11/11` passed, `0` skipped)**.
   - Verified `attempt-recorded` (`DeliveryAttempt`) and `shift-reassignment` (`ShiftStop`) actor/hub/action/timestamp/resource audit assertions, forced audit-write rollback, concurrent/replay idempotency, metadata omission on Admin audit results, and post-PostgreSQL-restart aggregate consistency (`19` attempt events + `3` reassignments).

---

## 4. Evidence Reuse & 4-SHA Provenance Ledger
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

| Provenance Tier | Case Count | Exact Cases | Authoritative Provenance (`Tested` / `Evidence Ref`) & Applicability Justification |
| :--- | :---: | :--- | :--- |
| **Directly Executed on `c60178d`** | **18** | `UC18-05`..`10`, `13`..`14`, `B01`..`B06`, `I02`, `I03`, `REG-F06-02`, `REG-F07-01` (Linux) | `Tested Commit SHA: c60178d635a74943a2f6815ecdd898269a001fa1` (`2026-12-16`); `REG-F07-01` Windows `3/3` carried from `cfc9d53` (`PR #64`, `0` capture edits). |
| **Reused + Supplemented on `c60178d`** | **20** | `UC18-I01`, `UC19-01`..`18`, `REG-F06-01` | `UC18-I01`: live `976ddb3` (`Khánh`) + `c60178d` UI (`Hải`); `UC19`: `34257f8` (`Kiệt`) + `c60178d` `11/11` (`Hải`); `REG-F06-01`: `d98a24d` full + `c60178d` smoke. |
| **Reused `BOOYAH-52` `d98a24d` Offline** | **50** | `UC02-01`..`17`, `UC06-01`..`12`, `UC09-01`..`12`, `REG-F01`..`F05`, `REG-F08-01` | `Tested Commit SHA: d98a24df32f359f7077101b255fdd3ca78fc297a` (`2026-12-16`; baseline `96f7920`/`34257f8` also preserved); `0` edits outside `review-workspace.tsx` & `guides-workspace.test.mjs` between `d98a24d` and `c60178d`, plus `npm test` `248/249` green on `c60178d`. |
| **Reused Live AI Inference** | **2** | `UC18-02`, `UC18-11` | `Tested Commit SHA: a0bda18963f480d0fe30c91c61534b9e538203cf` (`Khánh`, Issue `#59` comment `7745036786`, `2026-12-16 01:11 ICT`); `0` `src/lib/ai/` or API edits from `a0bda18` to `c60178d`. |
| **Historical Specialized Evidence (`PR #65`)** | **4** | `UC18-01`, `UC18-03`, `UC18-04`, `UC18-12` | `Tested Commit SHA: unavailable`; `Evidence Reference SHA: 99276ce9b31612b69dbb081ba5e53beafadfe134` (`Nguyễn Thành Trung`, `2026-12-13`/`14`); `EVALUATION_SOURCE_FILES` comparison shows `8/11` files match `066bedf` (changes only in `PR #48` `normalize.ts`/`validation.ts` and `PR #48`/`PR #64` `evaluate-note-normalization.mjs`) and `10/11` (all `9` runtime files under `src/lib/ai/note-normalization/` + frozen `note-normalization-reference.json`) match `PR #48` (`56b6370`) on `c60178d` (only `evaluate-note-normalization.mjs` changed in `PR #64` `cfc9d53` for Windows capture ACLs). Prompt, wire schema, grounding/strict-JSON rules, and frozen fixture semantics remain unchanged. |
| **Total Reconciled** | **94** | **82 Core + 12 Regression** | `0` gaps, `0` blocked, `0` double-counting |

---

## 5. Defect Report (`Bug report` Worksheet Mirror) & Disposition
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

Mirrors the `Bug report` worksheet of [TestReport.xlsx](TestReport.xlsx) cell-for-cell (preserving original template column headers verbatim):

| Defect ID | Defect Title | Defect Description | Function ID | Severity | Reported By | Date Reported | Status | Comment |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: | :---: | :--- |
| B001 | F07 private capture test fails on Windows NTFS due to POSIX 0o600 permission check | Summary: tests/note-normalization-capture.test.mjs asserted POSIX mode bits 0o600 on captured files, failing on native Windows NTFS where Node.js reports 0o666.<br>Steps to Reproduce: 1. Check out pre-PR #64 dev (976ddb3) on Windows. 2. Run `cd src && node --test tests/note-normalization-capture.test.mjs`.<br>Expected vs. Actual Result: Expected private capture files restricted to current user to pass cross-platform checks; Actual observed 0o666 != 0o600 failure on Windows. | F07 | Medium | Lý Huỳnh Minh Đăng / Trần Lê Hải | 2026-12-14 | Closed | Linked Case ID(s): REG-F07-01; Observed SHA: 976ddb36a438214eba7a492c900dc6a18fee590e (Issue #55); Fixed SHA: cfc9d5392795429ba8bba9b143183019498b19cd (PR #64, merged 585d9f5adb909d8d03004dca743778beaa2bd32b); Retest SHA: cfc9d5392795429ba8bba9b143183019498b19cd (Windows Server 2025 NTFS 3/3 in PR64-windows-capture-verification.md) & c60178d635a74943a2f6815ecdd898269a001fa1 (Linux 248/249); Release Blocker: No (fixed; record PowerShell 7 PSModulePath caveat separately). |
| B002 | UC18 Draft manually disabled and unsaved edits overwritten during active AI preparation | Summary: In review-workspace.tsx, clicking Prepare draft locked Draft manually via disabled={busy}, lacked an in-flight cancel control, and let late AI/queue responses overwrite manual edits.<br>Steps to Reproduce: 1. Open /dispatch/guides and click Prepare draft on a note. 2. Attempt to cancel or open Draft manually while preparation is in flight.<br>Expected vs. Actual Result: Expected immediate AbortController cancellation and non-blocking manual fallback (UC18 Branch 1e); Actual button was disabled and late responses overwrote editor state. | UC18 | Medium | Trần Lê Hải | 2026-12-15 | Closed | Linked Case ID(s): UC18-I03; Observed SHA: 976ddb36a438214eba7a492c900dc6a18fee590e (Issue #58); Fixed SHA: 7681ff758b969f0d9f90b780f4859a9eb4170317 (PR #62 94cec11/7681ff758b969f0d9f90b780f4859a9eb4170317, merged 265cfb39a830f5b37468eb90116f71944afcd018); Retest SHA: d98a24df32f359f7077101b255fdd3ca78fc297a (141 ms N08) & c60178d635a74943a2f6815ecdd898269a001fa1 (233 ms N08 in BOOYAH-53 Task 2.1); Release Blocker: No (fixed). |
| B003 | PA4 legacy percent-encoded guide links fail lookup and drop post-login return redirects | Summary: Rider /rider/guides/pa4-guide%3A... links failed to decode, long legacy IDs failed validation, and unauthenticated hits dropped the post-login next redirect.<br>Steps to Reproduce: 1. As Rider or anonymous user on stop-pa4-a01, open /rider/guides/pa4-guide%3Ac3ludGhldGljIHRlc3Qgc3RyZWV0IDE?returnTo=.... 2. Sign in and inspect the rendered guide screen.<br>Expected vs. Actual Result: Expected 307 redirect to /sign-in?next=... and S15-02 published guide with Back link; Actual rendered S15-05 unavailable and lost return path. | F06 | High | Trần Lê Hải / Phạm Công Khánh | 2026-12-15 | Closed | Linked Case ID(s): REG-F06-01; Observed SHA: 976ddb36a438214eba7a492c900dc6a18fee590e (Issue #59); Fixed SHA: 1ceb53e950d258e9f70811f67b0563a2ff31bc7e (0505c62/f307040/1ceb53e950d258e9f70811f67b0563a2ff31bc7e, PR #63 merged a0bda18963f480d0fe30c91c61534b9e538203cf); Retest SHA: d98a24df32f359f7077101b255fdd3ca78fc297a (BOOYAH-52 Pass 1) & c60178d635a74943a2f6815ecdd898269a001fa1 (Task 2.1 smoke); Severity Justification: High (completely blocked primary stop-to-guide Rider access to upgraded PA4 guides without workaround). Release Blocker: No (fixed). |
| B004 | D-05 stale revision and old editor values overwrite concurrent draft edits after prepare/create/save | Summary: handlePrepareNote(), handleCreateManualDraft(), and handleSaveEdits() paired editor values from the write payload with a newer revision from reloadQueue(), causing the next title-only PATCH to overwrite newer guidance and clear uncertaintyFlags silently without HTTP 409.<br>Steps to Reproduce: 1. Create/save/prepare a draft where a concurrent PATCH increments revision (e.g., rev 1->2 or 2->3) before the client's GET /api/dispatch/guides completes. 2. Perform a title-only edit and Save edits.<br>Expected vs. Actual Result: Expected editor to load matching revision/guidance/flags from refreshed queue and PATCH only changed title; Actual pre-PR #66 code resent stale guidance and cleared newer flags. | F06 | High | Trần Lê Hải / GPT-6.3 Astra | 2026-12-15 | Closed | Linked Case ID(s): REG-F06-02, UC18-I01, UC18-I03; Observed SHA: a0bda18963f480d0fe30c91c61534b9e538203cf & 605876404467cb8d786e395b765818c0d2a6cf63 (PR #66 comment 7745079870); Fixed SHA: 16272bf482ffd9a56a2027d38f28dcdcbead8280 (605876404467cb8d786e395b765818c0d2a6cf63/bb5be2d7c1fa168f406ab4260b51f814ff4dc8d5, PR #66 merged c60178d635a74943a2f6815ecdd898269a001fa1); Retest SHA: c60178d635a74943a2f6815ecdd898269a001fa1 (BOOYAH-53 Task 2.1: guides-workspace 22/22 + Playwright E2E PATCH {expectedRevision: 2/4, title} verified); Release Blocker: No (cleared after c60178d retest). |
| B005 | Opening Reject draft or typing rejection reason fails to cancel competing AI preparation | Summary: Clicking Reject draft... or typing into the rejection reason textarea did not call invalidatePreparationForEditing(), letting a late in-flight preparation on another note clobber the active rejection UI.<br>Steps to Reproduce: 1. Start delayed Prepare draft on pa5-note-partial. 2. Select another draft, click Reject draft..., enter a reason, and let the delayed preparation settle.<br>Expected vs. Actual Result: Expected rejection confirmation panel and typed reason preserved; Actual pre-PR #66 code reset rejection UI when preparation finished. | UC18 | Medium | GPT-6.3 Astra / Lý Huỳnh Minh Đăng | 2026-12-16 | Closed | Linked Case ID(s): UC18-I02; Observed SHA: 7681ff758b969f0d9f90b780f4859a9eb4170317 (PR #66 Astra Medium finding); Fixed SHA: 16272bf482ffd9a56a2027d38f28dcdcbead8280 (605876404467cb8d786e395b765818c0d2a6cf63, PR #66 merged c60178d635a74943a2f6815ecdd898269a001fa1); Retest SHA: c60178d635a74943a2f6815ecdd898269a001fa1 (BOOYAH-53 Task 2.1: S18-11 & typed reason survived delayed pa5-note-partial prepare + guides-workspace 22/22); Release Blocker: No (cleared after c60178d retest). |
| B006 | Standalone Gemma 4 31B ambiguity-v5 misclassifies UC18-A-18 door condition (N10 rule) | Summary: In standalone Gemma 4 31B ambiguity-v5 rescoring (Gemma-UC18.md), UC18-A-18 classified 'Cửa kính thường mở' under 'entrance' instead of reference 'access' (1/2 facts, 1/3 flags matched), producing 1 unsupported fact under the approved N10 zero-unsupported rule.<br>Steps to Reproduce: 1. Run scripts/evaluate-note-normalization.mjs --suite ambiguity on booyah-50-note-normalization-reference-v1 (digest 8772bd4...). 2. Inspect UC18-A-18.<br>Expected vs. Actual Result: Expected 0 unsupported facts under N10 automated criterion; Actual 1 unsupported field mismatch recorded on UC18-A-18 (preserved truthfully outside the 94 functional cases). | UC18 | Medium | Nguyễn Thành Trung (rescore by Codex) | 2026-12-14 | Open | Linked Case ID(s): Standalone N10 benchmark UC18-A-18 (referenced alongside UC18-03/04 context without double-counting into 94 functional cases); Observed SHA: unavailable (Historical source snapshots: Gemma v4 matched non-Git local snapshot 6239d72 differing in 1/11 files from 066bedf; Gemma v5 matched 066bedf — at c60178d635a74943a2f6815ecdd898269a001fa1, 8/11 EVALUATION_SOURCE_FILES match 066bedf and 10/11 runtime & fixture files under src/lib/ai/note-normalization/ + note-normalization-reference.json match PR #48 56b6370, with only evaluate-note-normalization.mjs updated in PR #64 cfc9d53 for Windows capture ACLs; Evidence Ref SHA: 99276ce9b31612b69dbb081ba5e53beafadfe134 / PR #65); Release Blocker: No (Team decision 2026-12-16: non-release-blocking because UC18-A-18 only produces a private unapproved draft subject to mandatory Dispatcher review/edit before publication; BOOYAH-50 Task 4.8 & N09/N10 human validation remain Open). |

### 5.1 Severity Justification & Release-Blocker Disposition
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

- **`B001`, `B002`, `B004`, `B005` (`Closed`):** Fixed cleanly in merged `PR #64`, `PR #62`, and `PR #66` respectively, and verified passing on `c60178d`.
- **`B003` (`High`, `Closed`):** Assigned `High` severity because pre-`PR #63` (`976ddb3`) percent-encoded PA4 links (`%3A`), legacy address keys, and post-login redirects completely prevented Rider access from stops to upgraded PA4 guides (`REG-F06-01`). Verified fixed in `PR #63` (`1ceb53e` -> `a0bda18`) and re-confirmed on `d98a24d` and `c60178d`.
- **`B006` (`UC18-A-18`, `Open`, `Medium`, Non-Release-Blocking):** Preserves the genuine historical Gemma 4 31B `ambiguity-v5` rescore failure (`"Cửa kính thường mở"` mapped under `entrance` instead of `access`). Per confirmed `2026-12-16` team decision, `B006` is **non-release-blocking** because standalone AI normalization outputs only a **private unapproved draft** requiring mandatory Hub Dispatcher inspection, edit, and approval before any Rider publication. `N09`/`N10` human validations remain `Open`.

---

## 6. Known Limitations, Open Dependencies & Release Handoff (`BOOYAH-54`/`56`/`57`)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

### 6.1 Documented Non-Defect Limitations & External Dependencies
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

| Item | Classification | Status & Action Required |
| :--- | :--- | :--- |
| **`D-06` (`GuidePreparation_outcome_check`)** | Known Design Limitation (Not a defect) | PostgreSQL constraint intentionally stores only `('timeout', 'invalid-json', 'quota-exhausted', 'unavailable')`, replaying other failures (`cancellation`, `invalid-input`, generic provider error) as `PROVIDER_ERROR` ([PA5-Admin-Guides.md](../analysis-and-design/pa5/PA5-Admin-Guides.md)). Satisfies `shared-data-contract/spec.md`; record in known limitations without altering `src/prisma/schema.prisma`. |
| **Windows PowerShell 7 `PSModulePath`** | Environment Caveat | PowerShell 7 strips inherited Windows PowerShell modules when `PSModulePath` omits `%SystemRoot%\System32\WindowsPowerShell\v1.0\Modules`, affecting Windows NTFS `Get-Acl` verification ([PR64-windows-capture-verification.md](PR64-windows-capture-verification.md)). Does not affect Linux execution or production behavior. |
| **`N09` & `N10` Human Validation** | Open Non-Functional Gate | `BOOYAH-50` Task `4.8` dual-human factual omission (`N09`) and human oracle unsupported-fact review (`N10`) await human annotation; never fabricated as complete. |
| **`N11` & `N15` Human Gates** | Open Non-Functional Gate | Formal post-merge Dispatcher `N11` manual timing study and clean second-machine `N15` walkthrough await scheduled team verification. |
| **GitHub `Issue #55`** | Administrative Closure (Technical Evidence Complete) | `F06`/`F07` persistence/rollback/restart (`guides-persistence.integration.mjs` `1/1` on `c60178d`), `F04` `N18` audit/rollback/replay/PG-restart (`@kiettheis0702` `11/11` on `c60178d`, [comment `7768801178`](https://github.com/DankDaPancake/Veylo/issues/55#issuecomment-7768801178)), `F03` `N18` forced rollback (`shifts.integration.mjs` at `d98a24d`, `0` F03 diffs to `c60178d`), and `PR #64` Windows NTFS `3/3` are complete for `BOOYAH-53`; only administrative owner sign-off/closure remains. |
| **GitHub `Issue #61`** | Closed / Resolved (Non-Blocking) | `CLOSED` on `2026-12-16 02:50 UTC` after `@DankDaPancake` confirmed ([comment `7757374363`](https://github.com/DankDaPancake/Veylo/issues/61#issuecomment-7757374363)) keeping Home (`/`) and Dispatcher (`/dispatch`) as PA5 guide entry points without optional `/orders` or `/shifts` sidebar links. |
| **`BOOYAH-53` Peer Review & `BOOYAH-54`/`56`/`57`** | Delivery Workflow Gate | Pending independent peer review by Lý Huỳnh Minh Đăng (`PR` -> `dev`), followed by rehearsing the five-person live demo (`BOOYAH-54`), reconciling PA1–PA5 documentation with the final product (`BOOYAH-56`), and assembling and verifying `PA5-Group09.zip` (`BOOYAH-57`). |

### 6.2 Verified Release SHA & Reproduction Instructions for `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: pending Lý Huỳnh Minh Đăng (BOOYAH-53). Edited by: Trần Lê Hải (AI-assisted).

Use **`Verified Release SHA: c60178d635a74943a2f6815ecdd898269a001fa1`** (`origin/dev`, conditional on pending `BOOYAH-53` peer review & open human gates documented above) with the isolated reproduction sequence below:

```bash
# 1. Verify exact commit & loopback-only PostgreSQL 18 (UTC) container
git checkout c60178d635a74943a2f6815ecdd898269a001fa1
docker run -d --name veylo-pg18-verify -e POSTGRES_USER=veylo -e POSTGRES_PASSWORD=veylo \
  -e POSTGRES_DB=veylo_demo -e TZ=UTC -e PGTZ=UTC -p 127.0.0.1:54329:5432 postgres:18-alpine
until docker exec veylo-pg18-verify pg_isready -U veylo -d veylo_demo; do sleep 1; done

# 2. Export synthetic environment variables (Node.js 24.x >=24.20.0 <25 on PATH; query-free DATABASE_URL required by Prisma 7 & F06 tests)
cd src
export DATABASE_URL="postgresql://veylo:veylo@127.0.0.1:54329/veylo_demo"
export VEYLO_ENABLE_DEMO_SEED=1 VEYLO_OPERATING_HUB_CODE=pa4-a TZ=UTC
export VEYLO_PA4_DEMO_PASSWORD="Synthetic-PA4-Demo-Pass-1!"
export VEYLO_PA5_DEMO_PASSWORD="Synthetic-PA5-Demo-Pass-1!"
export BETTER_AUTH_SECRET="synthetic-pa5-repro-secret-minimum-32-chars"
export BETTER_AUTH_URL="http://127.0.0.1:3151" VEYLO_TEST_URL="http://127.0.0.1:3151"
export VEYLO_F07_MODE=fixture OPENROUTER_API_KEY=""

# 3. Install locked dependencies, generate Prisma client, migrate, and run all 4 deterministic seeds in order
npm ci
npx --no-install prisma generate
npm run db:migrate
npm run db:check && npm run db:seed && npm run db:seed:pa4 && npm run db:seed:rider && npm run db:seed:pa5

# 4. Run static checks, production build, unit suite, timeout probe, and F06 persistence suite (which spawns its own loopback server)
npm run lint && npm run typecheck && npm run build
npm test
RUN_NOTE_TIMEOUT_PROBE=1 node --test tests/note-normalization.test.mjs
node --test tests/guides-persistence.integration.mjs

# 5. Start loopback Next.js production server for F08 reporting integration verification, then clean up
npx --no-install next start --hostname 127.0.0.1 --port 3151 >/tmp/veylo-next-verify.log 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" 2>/dev/null || true; wait "$SERVER_PID" 2>/dev/null || true' EXIT
until curl -fsS http://127.0.0.1:3151/api/health >/dev/null; do sleep 1; done
node --test --test-concurrency=1 tests/shift-rider-reporting.integration.mjs

# 6. Teardown
kill "$SERVER_PID" 2>/dev/null || true
docker rm -f veylo-pg18-verify && rm -f /tmp/veylo-next-verify.log
```

# Veylo — Test Plan
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted, BOOYAH-46 and BOOYAH-52). Reviewed by: Lý Huỳnh Minh Đăng (DankDaPancake, BOOYAH-46 approved at b5d47ec in PR #46). BOOYAH-52 review pending (Phạm Công Khánh). Edited by: Trần Lê Hải (AI-assisted), Codex (PA5 title credits only, review pending).

**Review status reconciliation, 17 December 2026.** Phạm Công Khánh (`Cee-Ka`) approved [PR #67](https://github.com/DankDaPancake/Veylo/pull/67) at `cf7658268b203a39eb08577cdfc514c3e53ce3a3`. Pending references below retain the earlier snapshot or the separately assigned reviewer; they do not negate this actual PR review. The requester confirmed all human review, approval and acceptance on 17 December 2026. This is requester-reported acceptance, not a new test run or newly supplied N09/N10/N11/N15 measurement. Workbook case data and defect dispositions are unchanged.


- **Project:** Veylo (Velocity Flow) — Group 09, CS300 Introduction to Software Engineering
- **Deliverable:** PA5 Section A — Test Plan ([BOOYAH-46](https://thaikiet291006.atlassian.net/browse/BOOYAH-46) / `PA5-T01`, updated for Jira `BOOYAH-52` / `BOOYAH-53` on 16 Dec 2026)
- **Author / Owner:** Trần Lê Hải (`thepenguinguy123`) | **Reviewers:** Lý Huỳnh Minh Đăng (`DankDaPancake`, `BOOYAH-46` approved at `b5d47ec`); Phạm Công Khánh (`Cee-Ka`, `BOOYAH-52` pending)
- **Authoritative References:** [VisionDocument.md](../requirements/VisionDocument.md), [UseCaseModel.md](../analysis-and-design/use-cases/UseCaseModel.md), [UC-F01-Access.md](../analysis-and-design/use-cases/UC-F01-Access.md), [UC-F02-Orders.md](../analysis-and-design/use-cases/UC-F02-Orders.md), [UC-F03-F05-Shifts.md](../analysis-and-design/use-cases/UC-F03-F05-Shifts.md), [UC-F04-F08-Delivery-Reporting.md](../analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md), [UC-F06-F07-Guides.md](../analysis-and-design/use-cases/UC-F06-F07-Guides.md), [constitution.md](../../constitution.md), `PA5-2026.pdf`, `test-cases template-v1.1.xlsx`, and `test-report template-v1.1.xlsx`.

## 1. Test Objectives and Scope
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

This Test Plan defines the verification scope, coverage allocation, environment, responsibilities, entry and exit criteria, and reporting conventions for the final PA5 release candidate of **Veylo**. Its objectives are to:

1. Verify functional compliance across Veylo's three operational subsystems—**Admin Web**, **Dispatcher Web**, and **Rider Mobile Web**—against [VisionDocument.md](../requirements/VisionDocument.md) (`FR-01`–`FR-08`) and the active use-case specifications.
2. Validate the **five designated core use cases** (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`—planned minimum `>= 50` core functional cases at `>= 10` per UC; consolidated in `BOOYAH-52` as `82` core cases) alongside **feature-level regression coverage** across `F01`–`F08` (`12` regression cases, `94` total cases).
3. Verify **AI functional correctness** (`F07`/`UC18`) with respect to factual grounding, uncertainty flagging, manual drafting fallback, and guide publication safety.
4. Establish reproducible **entry and exit criteria** and standardized test case, execution summary, defect reporting, and release-SHA handoff conventions for downstream tasks `BOOYAH-52` (T07) and `BOOYAH-53` (T08).

**In Scope:** Veylo's eight product feature groups (`F01`–`F08`)—where 18 active user-goal use cases (`UC01`–`UC16`, `UC18`, `UC19`, with `UC17` retired into `UC18` per [UseCaseModel.md](../analysis-and-design/use-cases/UseCaseModel.md)) define the overall functional landscape—while detailed test-case allocation targets the five designated core use cases (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`), remaining functionality is covered through feature-level regression (`F01`–`F08`), and AI functional correctness covers `F07`/`UC18`.

**QA Execution vs. Reusable Team Execution & Specialized Evidence:** Under updated Jira `BOOYAH-52` / `BOOYAH-53` (`2026-12-16`), formal QA execution and acceptance by Hải (`BOOYAH-53`) distinguishes valid reusable team execution evidence—including functional, regression, and specialized quantitative NFR/benchmark evidence owned by feature owners (`UC19` 1,000-order volume performance, `N04` mobile layout measurements, `N02` recommendation latency benchmark, `N09` AI factual omission rate, and `N08`/`N12` AI latency/recovery timing)—from fresh QA execution by Hải and from targeted offline evidence prepared under `BOOYAH-52`. Reused evidence MUST distinguish four traceability designations:
- **`Tested Commit SHA`:** The exact 40-character Git revision on which verification ran (mandatory for new executions, targeted offline/rerun checks, and final release verification).
- **`Evidence Reference SHA`:** The repository revision containing or documenting execution evidence (distinct from the original `Tested Commit SHA`, and MUST never be presented as an execution-time SHA).
- **`Historical specialized evidence`:** Existing AI inference or benchmark records without a recorded execution-time Git SHA, accepted only when alternative provenance is documented—matching source/file hashes, identifiable source snapshots, model and configuration details, fixture identifiers or digests, execution dates, tester/AI attribution, verification methods, documented outcomes, an explicit `Tested Commit SHA: unavailable` notice, and reviewed source equivalence and release-candidate applicability.
- **`Verified Release SHA`:** The final integrated release-candidate Commit SHA reconciled and handed off at `BOOYAH-53` exit.

Benchmark attempts (for example, individual scorer sample rows), automated test assertions, and functional test cases MUST NOT be double-counted in QA coverage or summary metrics (`BOOYAH-53` AC2). Targeted offline evidence prepared under `BOOYAH-52` against a clean commit checkpoint (zero live AI calls) is recorded in separate verification reports while leaving official execution columns (`F:I`) in [TestCases.xlsx](TestCases.xlsx) blank until `BOOYAH-53` formal acceptance.

**Readiness vs. Execution Outcome Separation:** Evidence **readiness** (`Available`, `Partial`, `Potentially Outdated`, `Missing`) MUST be kept strictly separate from **execution outcome** (`Pass`, `Fail`). A failed test with valid, traceable execution records (such as documented `UC18-A-18` failure or platform-specific test failures) MUST be preserved as valid `Fail` evidence—never classified as `Missing` evidence solely because it failed—and linked to at least one defect record (`Bxxx`) under `BOOYAH-53`. Conversely, `Missing`, insufficient (`Partial`), outdated (`Potentially Outdated`), or integrated UI/live-AI scenarios require targeted execution or retesting under `BOOYAH-53` without duplicating already valid team benchmarks or weakening expected results.

**Out of Scope:** System exclusions defined in [constitution.md](../../constitution.md) §5.2—dynamic VRP fleet optimization, live carrier integration, continuous GPS tracking, in-app VoIP telephony, in-app COD banking, and cloud/production hosting—plus downstream deliverables owned separately by `BOOYAH-52` (case authoring/consolidation) and `BOOYAH-53` (suite execution and defect/summary reporting).

## 2. Features to Be Tested
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

### 2.1 Functional Test Coverage
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

The table below outlines Veylo's overall functional landscape (`F01`–`F08`, 18 active use cases) across the `Administrator`, `Hub Dispatcher`, `Delivery Rider`, and secondary `AI Language Service` actors. Detailed functional test-case allocation concentrates on the five core use cases in Section 2.2; remaining functionality is covered through feature-level regression in Section 2.3 rather than dedicated per-use-case test specifications or minimum case counts for the remaining 13 use cases.

| Group | Feature Area | Active Use Cases | Primary Actors |
| :--- | :--- | :--- | :--- |
| **F01** | Account & Access Management | `UC01`, `UC02`, `UC03`, `UC04` | Staff User, Administrator |
| **F02** | Order Intake & Management | `UC05`, `UC06`, `UC07`, `UC08` | Hub Dispatcher |
| **F03** | Shift Planning & Assignment | `UC09`, `UC10` | Hub Dispatcher |
| **F04** | Delivery Execution & Resolution | `UC11`, `UC12`, `UC13` | Delivery Rider, Hub Dispatcher |
| **F05** | Rule-Based Next-Order Recommendation | `UC14` | Delivery Rider |
| **F06** | Location Guides & Knowledge Review | `UC15`, `UC16`, `UC18` | Delivery Rider, Hub Dispatcher |
| **F07** | AI-Assisted Raw-Note Normalization | `UC18` | Hub Dispatcher, AI Language Service |
| **F08** | Shift & Rider Reporting | `UC19` | Hub Dispatcher |

Functional validation applies requirements-driven black-box testing through the web UI supplemented by HTTP API and database readback assertions on isolated synthetic data. Functional areas verify nominal workflows alongside input validation, and—where applicable to the feature—state-transition guards, optimistic-concurrency/locking checks, and server-side role and hub authorization boundaries (`FR-01-2`).

**Policy on PA3/PA4 Generated Tests & Team Evidence Reuse:** Per `PA5-2026.pdf`, existing automated and specification-derived test assets from PA3 and PA4 (such as `src/tests/`, [PA3-F02-verification.md](PA3-F02-verification.md), and [PA4-F03-F04-verification.md](PA4-F03-F04-verification.md)) are reviewed against current Vision and use-case requirements under `BOOYAH-52` before reuse, preserving valid checks, correcting drifted expectations or fixtures, and adding uncovered boundary or negative cases. Valid feature-owner execution records from PR verification and `BOOYAH-52` targeted offline verification reports may likewise be reused under Section 1's `Tested Commit SHA` / `Evidence Reference SHA` / `Historical specialized evidence` provenance and Release-SHA applicability rules rather than duplicated, while unverified UI or integrated live-AI gaps remain executed in `BOOYAH-53`.

### 2.2 Core Use Case Allocation
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

In accordance with `PA5-2026.pdf` and `BOOYAH-46` AC1, detailed functional case allocation concentrates on five designated core use cases, each planned for at least 10 functional test cases (**minimum 50 core cases total**):

| Core UC | Title & Group | Requirements Trace | Planned Cases | Contributor (`BOOYAH-52` Consolidator: Hải) |
| :--- | :--- | :--- | :--- | :--- |
| **UC02** | Manage User Accounts (`F01`) | `FR-01-2`, `FR-01-3`, `N18` | `>= 10` | Lý Huỳnh Minh Đăng (`BOOYAH-48`) |
| **UC06** | Import Orders from CSV (`F02`) | `FR-01-2`, `FR-02-2`, `FR-02-3` | `>= 10` | Trần Lê Hải (`BOOYAH-52`) |
| **UC09** | Plan Delivery Shift (`F03`) | `FR-01-2`, `FR-03-1`–`FR-03-3` | `>= 10` | Phạm Công Khánh (`BOOYAH-49`) |
| **UC18** | Prepare, Review & Publish Guide (`F06`/`F07`) | `FR-01-2`, `FR-06-3`, `FR-06-4`, `FR-07-1`–`FR-07-3`, `N08`–`N10`, `N12`, `N13`, `N18` | `>= 10` | Nguyễn Thành Trung (`BOOYAH-50`) |
| **UC19** | View Shift & Rider Reports (`F08`) | `FR-01-2`, `FR-04-5`, `FR-08-1`–`FR-08-3`, `N03` | `>= 10` | Thái Kiệt (`BOOYAH-51`) |
| **Total** | **Five Core Use Cases** | **F01, F02, F03, F06/F07, F08** *(F04, F05 in Section 2.3)* | **`>= 50`** | **Consolidated by Trần Lê Hải (`BOOYAH-52`); QA acceptance (`BOOYAH-53`)** |

The table above states the PA5 planning floor (`>= 10` per core UC, `>= 50` core total). In the consolidated `BOOYAH-52` suite ([TestCases.xlsx](TestCases.xlsx) / [TestCases.md](TestCases.md)), these five core UCs total **`82` functional cases** (`UC02`: 17, `UC06`: 12, `UC09`: 12, `UC18`: 23, `UC19`: 18), complemented by **`12` `F01`–`F08` regression cases** for **`94` cases total**.

Each core use case is evaluated uniformly against its requirements specification:

- **UC02 — Manage User Accounts** ([UC-F01-Access.md](../analysis-and-design/use-cases/UC-F01-Access.md)):
  - *Test Focus:* Staff account listing, creation, and role/hub updates; duplicate-identifier, missing-hub, and field validation; confirmed deactivation; self-deactivation block; non-Administrator denial and Administrator exclusion from Dispatcher workspaces; and audit logging.
  - *Evaluation Criteria:* Valid mutations persist with auditable actor/action/timestamp records; invalid or unauthorized requests leave accounts unchanged and preserve role isolation (`FR-01-2`).

- **UC06 — Import Orders from CSV** ([UC-F02-Orders.md](../analysis-and-design/use-cases/UC-F02-Orders.md)):
  - *Test Focus:* Template download; read-only preview (`0 orders saved`) before explicit commit; atomic batch creation (`NEW` status, zero `DeliveryAttempt` rows); file/schema rejections (non-`.csv`, empty/header-only, missing/duplicate/unknown headers, `> 500` data records, `> 1,000,000` bytes, malformed CSV/UTF-8); mixed-batch rejection with row/column diagnostics; same-hub duplicate detection; post-preview conflict/cancellation; and authorization checks (`D-F02-1`–`D-F02-4`, `D-F02-7`).
  - *Evaluation Criteria:* Only explicitly confirmed, valid batches commit atomically in the authorized hub. Failed imports create no orders. Row-level validation errors provide accurate record and column diagnostics where applicable.

- **UC09 — Plan Delivery Shift** ([UC-F03-F05-Shifts.md](../analysis-and-design/use-cases/UC-F03-F05-Shifts.md)):
  - *Test Focus:* Shift time-window validation; same-hub eligible `NEW` orders and active non-overlapping riders (adjacent shifts allowed); capacity bounds blocking over-capacity or empty publication; stop reordering and ordered-list fallback when coordinates or map tiles are unavailable; draft invisibility to Riders; stale-version conflict rejection; and Rider sequence consistency.
  - *Evaluation Criteria:* Draft shifts remain hidden from Riders; publication succeeds only when capacity, rider eligibility, non-empty selection, and optimistic version guards pass, preserving stop order.

- **UC18 — Prepare, Review and Publish Location Guide** ([UC-F06-F07-Guides.md](../analysis-and-design/use-cases/UC-F06-F07-Guides.md)):
  - *Test Focus:* AI draft generation from persisted raw notes; side-by-side raw-note, draft, and uncertainty-flag inspection; manual editing/regeneration; explicit approval publishing a new version with provenance; rejection with reason keeping unapproved/rejected drafts hidden from Riders; manual fallback on AI failure/timeout/quota/mock mode; stale-review conflict guard; and hub authorization.
  - *Evaluation Criteria:* Raw notes remain intact regardless of AI outcome; Riders never see unapproved, stale, or rejected drafts (`N13`); approval atomically updates the active guide without clobbering newer versions.

- **UC19 — View Shift and Rider Reports** ([UC-F04-F08-Delivery-Reporting.md](../analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md)):
  - *Test Focus:* Hub-local `UTC+07:00` half-open date-range, shift, and rider filters; separation of `Order` cohort metrics (`P06` first-`Start` scope across retries) from `DeliveryAttempt` metrics; shift progress and terminal counts; average duration excluding invalid/missing timestamps; failure-reason ranking preserving ties and uncoded reasons; active/`ABORTED` separation; empty-scope dash rendering; invalid-range/retry preservation; and cross-hub/role denials.
  - *Evaluation Criteria:* Displayed counts, rates, and durations match independent oracle calculations (`N03`), and report queries never mutate operational data. Feature-owner 1,000-order volume performance verification (`BOOYAH-51`) may be referenced under Section 1's traceability and applicability rules rather than duplicated in `BOOYAH-53`.

### 2.3 Regression Test Coverage
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

Regression testing verifies stability across `F01`–`F08`—explicitly covering remaining groups (`F04`, `F05`) and non-core use cases without adding per-UC minimums or duplicating Section 2.2 cases (valid reusable team regression runs are governed by Section 1):

- **F01 — Access, Hub Configuration & Audit (`UC01`, `UC03`, `UC04`):** Verify sign-in/sign-out, session persistence, `401` expiry handling, operating-hub updates, read-only audit filters, and server-side denial of wrong-role (`FR-01-2`) and cross-hub access without disclosing protected data or mutating records (endpoint HTTP status reconciliation stays with `BOOYAH-52` and feature owners).
- **F02 — Order Intake & Maintenance (`UC05`, `UC07`, `UC08`):** Verify manual order creation, combined search/status/date filters and pagination, eligible `NEW` edit/cancel with optimistic locking, assigned-order weight checks, date round-trip integrity, and post-attempt lock including `ABORTED` history (`D1`).
- **F03 — Shift Adjustments & Concurrency (`UC10`):** Verify rider replacement, atomic dual-shift transfer (plus reload of both shifts), stop removal, completed-shift immutability, concurrent Rider `Start` vs. reassignment locking (`Q08`/`Q09`), and ordered-list route fallback.
- **F04 — Delivery Execution & Resolution (`UC11`–`UC13`):** Verify Rider assigned shifts (`/rider/shift` and `/rider/**`), `Start`/`Arrived`/photo POD (`JPEG`/`PNG`, `<= 5 MB`) and failure rules (`P01`–`P04`), `ABORTED` recording, Dispatcher `REDISPATCH` vs. `TERMINAL_CLOSE` transitions (`P05` 3-failure cap, `D2`/`D3`), and proof authorization denials. Where `N04` mobile viewport/touch-target measurements (`360×800` CSS px, `>= 44×44` px via `rider-touch-targets.browser.mjs`) are verified by feature owners, evidence may be referenced per Section 1.
- **F05 — Next-Stop Recommendation (`UC14`):** Verify deterministic urgency/priority/distance ranking, plain-text deciding reason, and alternate-stop selection preserving shift order. Quantitative `N02` latency benchmarks (`benchmark-next-stop.mjs` on 100 stops) are specialized feature-owner evidence referenced under Section 1 rather than duplicated under `BOOYAH-53`.
- **F06 — Rider Guides & Field Notes (`UC15`, `UC16`):** Verify guide search, direct link (with superseded-version banner), assigned-stop preview, field-note validation (`1`–`500` trimmed chars) and idempotent retry, and Rider exclusion from raw notes, drafts, and private order data (`FR-06-4`, `N13`).
- **F07 & F08 — Cross-Feature Stability:** Verify Rider note-saving and delivery workflows remain unaffected when AI preparation fails, and `F03`/`F04` transitions reconcile cleanly in `F08` reports without source mutation.

### 2.4 AI Functional Correctness
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

Per `BOOYAH-46` AC3 and `PA5-2026.pdf`, `F07`/`UC18` AI verification covers the following behavioral scenarios without double-counting `UC18` workflow cases:

1. **Factual Fidelity & Zero Fabrication (`N09`):** Normalized drafts from synthetic Vietnamese notes must contain zero invented access facts, addresses, or entry codes and preserve stated facts (`N09` omission thresholds are evaluated in feature-owner evidence per Section 1).
2. **Uncertainty & Missing-Context Flagging (`N10`):** Ambiguous or incomplete notes must surface uncertainty/missing-context flags for Dispatcher review rather than hallucinating defaults.
3. **Controlled Error & Timeout Fallback (`N08`, `N12`):** Timeout, invalid JSON, or quota exhaustion must leave the raw note persisted and allow clean fallback to manual drafting without blocking publication.
4. **Mock Mode Distinction (`N14`):** Scripted/mock fallback responses must be labeled explicitly in the UI and never reported as real AI inference quality.
5. **Publication Safety (`N13`):** Unapproved, stale, or rejected AI drafts remain restricted to Dispatcher review and invisible across Rider views.

**Verification Boundary & Collaboration:** Standalone zero-cost adapter checks and quantitative benchmarks (`N09` omission rate, `N12` latency/timeout budget, and `N10` ambiguity evaluation) constitute specialized feature-owner evaluation evidence under `BOOYAH-50` (`PA5-T05`) and may be reused as `Historical specialized evidence` per Section 1's alternative-provenance (`Tested Commit SHA: unavailable` where unrecorded, matching source hashes/snapshots, fixture digest) and applicability rules—keeping historical outcomes (`Pass` or `Fail`, such as rescored `UC18-A-18` `Fail` and open `N10` acceptance status) intact without forcing unapproved AI reruns or reclassifying valid failures as missing evidence. For integrated `F06`/`F07` verification (`BOOYAH-53` AC3), Phạm Công Khánh supplies existing traceable verification evidence and targeted live-AI/integrated runs reusing his configured AI environment, while Hải executes targeted offline fixture verification under `BOOYAH-52`, validates Release-SHA applicability, executes remaining uncovered checks, and performs formal `BOOYAH-53` QA acceptance.

**N11 Feasibility Note:** Vision `N11` defines a timed counterbalanced comparison of manual versus AI-assisted drafting. Conducting a multi-participant human timing study requires dedicated participant scheduling beyond the assigned PA5 Jira deliverables; unless separately scheduled by the team, `N11` is not committed as a mandatory PA5 test suite and will not be claimed verified.

## 3. Test Environment and Tools
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

### 3.1 Test Environment
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

- **Application & Database Runtime:** Local verification runs against Node.js `24.x` (`>=24.20.0 <25`), Next.js `16.4.6` (App Router, `next build --webpack`), React `19.3.1`, TypeScript `5.9.3`, Prisma `7.10.1`, and an isolated local PostgreSQL `18` database named `veylo_demo` configured with `TimeZone = UTC` (see [src/README.md](../../src/README.md)).
- **Origin, Auth & AI Configuration:** Production server (`npm run start`) bound to loopback `127.0.0.1` with `BETTER_AUTH_URL` matching the test origin, separate browser profiles per role (`Administrator`, `Dispatcher`, `Rider`) during manual tests, sequential execution of `orders.integration.mjs` isolated from interactive browser sessions, and a zero-cost AI adapter configuration for `F07`/`UC18` integrated checks.
- **Viewport & Browser Baseline (`N17` Awareness):** Desktop flows (`Administrator` and `Hub Dispatcher`) target `1440×900` (`1280×720` minimum); Rider mobile flows target `360×800` CSS px at `100%` zoom. Vision `N17` specifies Chrome, Firefox, Edge (desktop), and Android Chrome / Mobile Safari (mobile). Local execution records exact tested browser versions available on team workstations (primarily Chromium/Edge desktop and `360×800` mobile emulation) without committing to an unresourced cross-browser campaign or claiming untested browsers verified.

### 3.2 Testing Tools
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

Testing relies exclusively on existing repository and course tools:

- **Automated Test & Static Checks:** Node.js built-in test runner (`node --test --test-concurrency=1` for `npm test` unit suites and `tests/*.integration.mjs` API/DB suites), Playwright Core `1.65.1` (`rider-touch-targets.browser.mjs` and browser checks), `npm run lint`, `npm run typecheck`, `npm run build`, and repository scripts (`src/scripts/{db-check,probe-foundation,benchmark-next-stop}.mjs`).
- **Specification & Documentation Tools:** Repository-pinned OpenSpec CLI (`1.16.0`), course Excel workbooks (`test-cases template-v1.1.xlsx` and `test-report template-v1.1.xlsx`), and existing Markdown-to-PDF exporter (`docs/tools/export-pdf.py`).

### 3.3 Test Data and Fixtures
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

- **Synthetic Data & Privacy (`N06`):** All test accounts, orders, Vietnamese notes, guides, and proof images (`JPEG`/`PNG` `<= 5 MB`) must be strictly synthetic. Zero real recipient PII, production credentials, session cookies, or API keys may appear in fixtures, logs, screenshots, or AI requests.
- **Shared Contract Fixtures (`BOOYAH-47`):** Canonical synthetic identities and expected boundary behaviors—covering active/inactive roles, same/cross-hub access, raw notes, AI success/missing-fact/timeout/rejected-draft cases, audit events, and cross-shift/cross-rider retries—are defined in [pa5-shared-data-contract-v0.1.json](pa5-fixtures/pa5-shared-data-contract-v0.1.json) (`v0.1.1`; see [pa5-fixtures/README.md](pa5-fixtures/README.md)).
- **Database Seed Prerequisites:** The isolated `veylo_demo` database requires `VEYLO_ENABLE_DEMO_SEED=1` in non-production mode and applies the reviewed PA3/PA4 seed sequence (`db:seed`, `db:seed:pa4`, `db:seed:rider`) followed by the approved `BOOYAH-47` PA5 seed once available. Clean-install and PA4-upgrade migration verification remain owned by `BOOYAH-47`.

## 4. Test Schedule and Responsibilities
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

### 4.1 Test Schedule
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

| Date (ICT) | Milestone & QA Activities | Dependencies |
| :--- | :--- | :--- |
| **12 Dec 2026** | `BOOYAH-46` Test Plan ready for peer review; `BOOYAH-47` shared contract fixtures published; `BOOYAH-52` case template & initial batches opened; `BOOYAH-53` rolling PA3/PA4 regression starts. | `PA5-2026.pdf`, `BOOYAH-47` fixtures |
| **13 Dec 2026** | Target for `BOOYAH-47` approved schema/seed, `BOOYAH-48`/`49`/`51` first slices, and `BOOYAH-50` standalone AI adapter & evaluation handoff. | `BOOYAH-47`–`BOOYAH-51` |
| **14 Dec 2026** | Feature owners complete `BOOYAH-48`–`51` slices and deliver contributed UC cases (`UC02`, `UC09`, `UC18`, `UC19`); `BOOYAH-52` consolidates reviewed `>= 50` core + regression suite. | `BOOYAH-48`–`BOOYAH-51` -> `BOOYAH-52` |
| **15 Dec 2026** | `BOOYAH-47` shared navigation integration closeout; `BOOYAH-53` executes full functional, regression, and integrated AI suite on the release candidate. | `BOOYAH-47`, `BOOYAH-52` -> `BOOYAH-53` |
| **16 Dec 2026** | `BOOYAH-53` defect retest, replacement-SHA verification, and verified Release SHA handoff to `BOOYAH-54` (live demo rehearsal), `BOOYAH-56` (PA1–PA5 docs reconciliation), and `BOOYAH-57` (packaging). | Feature fixes -> `BOOYAH-53` -> `BOOYAH-54`/`56`/`57` |
| **17 Dec 2026** | `BOOYAH-57` final `PA5-Group09.zip` verification and submission (18 Dec contingency if LMS permits). | `BOOYAH-46`, `52`, `53`, `55`, `56` -> `BOOYAH-57` |

### 4.2 Team Responsibilities
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

| Member | Jira | Case & QA Responsibilities | Fix, Evidence & Review Responsibilities |
| :--- | :--- | :--- | :--- |
| **Trần Lê Hải** (thepenguinguy123) | BOOYAH-46, BOOYAH-52, BOOYAH-53 | Author Test Plan (`T01`), author `UC06` cases (`>= 10`) and approved `UC06` tests, consolidate all 94 functional/regression cases (`T07`), and capture targeted offline verification evidence against a clean checkpoint. | Review team evidence and validate `Tested Commit SHA` / `Historical specialized evidence` provenance and Release-SHA applicability, execute missing/outdated checks and replacement-SHA retests, link defects, confirm formal QA acceptance (`T08`), and hand off `Verified Release SHA`. |
| **Lý Huỳnh Minh Đăng** (DankDaPancake) | BOOYAH-47, BOOYAH-48 | Provide shared fixtures, approved schema/seed, shared navigation, and build checks; contribute `>= 10` `UC02` cases (`F01`) and traceable `F01`/`F02` evidence. | Fix `F01`, `F02` UI, shared data, and shared navigation defects/automation; peer-review `BOOYAH-46` (completed at `b5d47ec`), `BOOYAH-51`, `BOOYAH-53`. |
| **Phạm Công Khánh** (Cee-Ka) | BOOYAH-49 | Contribute `>= 10` `UC09` cases (`F03`); supply traceable `F03`/`F06`/`F07` verification evidence and targeted live-AI integrated `F06`/`F07` evidence (`UC18-02`, `UC18-11`, `UC18-I01`). | Fix `F02` API/CSV, `F03`, and `F06` defects and automation; peer-review `BOOYAH-47`, `BOOYAH-50`, `BOOYAH-52`. |
| **Nguyễn Thành Trung** (Yelgsef) | BOOYAH-50 | Contribute `>= 10` `UC18` cases (`F07`/AI) and accessible sanitized standalone `F07` evaluation/benchmark provenance (`Gemma-UC18.md`, preserving historical `Fail` outcomes). | Fix `F05` and `F07` AI adapter/test-compatibility defects and automation; review `BOOYAH-49`. |
| **Thái Kiệt** (kiettheis0702) | BOOYAH-51 | Contribute `>= 10` `UC19` cases (`F08`) and traceable specialized verification evidence (`N03`, 1,000-order volume, `F04`). | Fix `F04` and `F08` defects and automation; review `BOOYAH-48`. |

## 5. Entry and Exit Criteria
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

### 5.1 Entry Criteria
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`). Edited by: Antigravity (AI-assisted).

Test execution under `BOOYAH-53` follows two staged entry gates (`BOOYAH-46` AC2) so unavailable PA5 integration dependencies do not block baseline PA3/PA4 regression:

- **Stage 1 — Rolling PA3/PA4 Regression & Incremental Functional Testing:**
  1. Clean `src/` build (`npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` via `next build --webpack`, `npm run start` on loopback `127.0.0.1`) with a recorded 40-character Commit SHA.
  2. Passing `npm test` baseline unit checks (`tests/*.test.mjs`) without skipped or relaxed assertions.
  3. Isolated local UTC `veylo_demo` PostgreSQL database with committed migrations and the relevant available PA3/PA4 synthetic seeds applied.
  4. Reviewed case batches from `BOOYAH-52` and only the dependencies required by those target modules.
- **Stage 2 — Final Integrated PA5 Testing:**
  1. All Stage 1 conditions satisfied on the integrated candidate tree.
  2. Approved `BOOYAH-47` PA5 schema/seed populated reproducibly on isolated UTC `veylo_demo`, with integrated `F01`–`F08` features (`BOOYAH-48`–`BOOYAH-51`).
  3. Complete consolidated and reviewed `BOOYAH-52` suite (`>= 50` core functional + regression/AI cases).
  4. Synthetic role/hub accounts usable and actual zero-cost AI adapter configured for integrated `F07`/`UC18` verification.

### 5.2 Exit Criteria
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

Release candidate verification under `BOOYAH-53` is complete when all of the following conditions hold (`BOOYAH-46` AC2, `BOOYAH-53` AC3):

1. **100% Execution Coverage & Replacement-SHA Retesting:** All designed core (`>= 50` across `UC02`, `UC06`, `UC09`, `UC18`, `UC19`), regression (`F01`–`F08`), and integrated AI cases achieve 100% coverage through verified existing team execution evidence, targeted `BOOYAH-52` offline verification evidence, or fresh QA execution where evidence is missing, partial, outdated, or UI/AI-integrated, with **zero unresolved blocked cases** (every blocked case resolved and recorded as `Pass` or `Fail`). When a replacement Commit SHA lands, Hải retests affected cases, previously failed cases, and relevant shared regressions while preserving original execution records/`Tested Commit SHA`s and establishing applicability of unaffected prior results—without automatically mandating a full rerun of every unaffected case.
2. **Commit-SHA Traceability & Defect Linkage:** Every executed or reused case (`Pass` or `Fail`) traces to its original `tester`, `execution date`, `verification method`, `evidence reference`, and exact `Tested Commit SHA` / `Evidence Reference SHA` (or documented alternative provenance with explicit `Tested Commit SHA: unavailable` for qualifying `Historical specialized evidence`, never presenting an `Evidence Reference SHA` as an execution-time SHA), and every `Fail` links to at least one complete defect report (`Bxxx`).
3. **Release Blocker Review:** Team-reviewed release blockers (assessed by actual release impact, separate from `Severity`) are resolved or explicitly dispositioned, and all sprint-fixed (`Closed`) defects remain in the Bug Report.
4. **Reconciled Counts & Verified Evidence Separation:** Total number of features tested (`8` product feature groups), per-feature totals (`Total`, `Executed`, `Passed`, `Failed`), and defect counts reconcile across the test case log, summary report, and bug report without double-counting benchmark attempts, automated assertions, and functional test cases (`BOOYAH-53` AC2); verified integrated `F01`–`F08` and actual `F07` inference with guide review are recorded separately from standalone `F07` (`BOOYAH-50`) evidence; and all reused team evidence passes Section 1 provenance and Release-SHA applicability checks.
5. **Verified Release SHA Handoff:** The exact `Verified Release SHA` and reproduction steps are handed off to `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`, with peer review (`BOOYAH-53` by Lý Huỳnh Minh Đăng; `BOOYAH-52` by Phạm Công Khánh) recorded.

## 6. Test Conventions
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

### 6.1 Test Case Convention
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

Test cases consolidated in `BOOYAH-52` follow `test-cases template-v1.1.xlsx` (`Features` and `Test cases` worksheets) verbatim, with minimal supplementary rules for PA5 traceability and team evidence reuse:

- **`Features` Worksheet:** Retain `ID`, `Feature Name`, `Description`, and `Remark`.
- **`Test cases` Worksheet:** Retain all 10 template columns: `Function/Feature ID`, `Case ID`, `Test case name`, `Test step`, `Expected Result (ER)`, `Actual Result`, `Status`, `Tester`, `Tested Date`, and `Remark`.
- **Unique Feature & Case IDs (8 Product Features vs. 13 Test Groups):** Keep Veylo's **8 product feature groups (`F01`–`F08`)** distinct from the **5 core UC groups (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`)** and the **13 consolidated test groups** (`UC02`, `UC06`, `UC09`, `UC18`, `UC19` for core cases plus `F01`–`F08` for regression cases). In `Test cases`, populate `Function/Feature ID` with `UC02`, `UC06`, `UC09`, `UC18`, `UC19`, or `F01`–`F08` (regression), and assign globally unique `Case ID` values (`UC02-01`.., `UC06-01`.., `UC09-01`.., `UC18-01`.., `UC19-01`.., `REG-F01-01`..) across the workbook (mapping contributor local IDs cleanly without double-counting).
- **Evidence Readiness vs. Execution Outcome:** Track **evidence readiness** separately from **execution outcome**:
  - *Readiness levels (traceability handoff):* `Available`, `Partial`, `Potentially Outdated`, `Missing`.
  - *Official execution `Status`:* **`Pass` and `Fail` are the only official execution results** in `Status`. During `BOOYAH-52`, `Actual Result`, `Status`, `Tester`, and `Tested Date` remain completely blank—even when targeted offline verification evidence is prepared in separate `docs/test/` verification documents against a clean commit checkpoint. Under `BOOYAH-53`, if a case is temporarily blocked by an unresolved dependency, leave `Status` unset and record `Blocked: <reason>` in `Remark` (excluded from executed, passed, and failed counts until resolved).
- **Minimal Supplementary Metadata & Evidence-Reuse Rules:** Place preconditions and synthetic fixture identifiers at the top of `Test step`. On every executed or reused case (`Pass` or `Fail`) in `BOOYAH-53`, record the exact **`Tested Commit SHA`** (and/or **`Evidence Reference SHA`** identified separately, or **`Tested Commit SHA: unavailable`** plus documented alternative provenance for qualifying `Historical specialized evidence`), **verification method**, and **accessible evidence reference** in `Remark`, and link at least one **`Defect ID` (e.g., `B001`) for every `Fail`**. When reusing valid team evidence (`Pass` or `Fail`), preserve the original `Tester`, `Tested Date`, `Tested Commit SHA`, `Fail` outcome, and known limitations (including documented AI quality failures such as `UC18-A-18`) and document candidate applicability in `Remark`—never relabeling teammate runs as Hải's fresh execution, substituting an `Evidence Reference SHA` for an execution-time SHA, omitting valid failures, or classifying failed runs as `Missing` evidence.

### 6.2 Defect Reporting Convention
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

Execution summaries and defect reports in `BOOYAH-53` follow `test-report template-v1.1.xlsx` (`Test summary report` and `Bug report` worksheets) verbatim, supplemented only where required by `PA5-2026.pdf` and `BOOYAH-46`:

- **`Test summary report` Worksheet:** Retain `Tester` and `Date` headers and populate the body beneath with the `Verified Release SHA` / seed baseline, the explicit **Total Number of Features Tested = `8` product feature groups (`F01`–`F08`)** (`PA5-2026.pdf`), the 13 non-overlapping per-group execution rows (`UC02`, `UC06`, `UC09`, `UC18`, `UC19`, and `F01`–`F08` regression, whose totals sum strictly to `94` without double-counting core UCs, benchmark attempts, or automated assertions into feature-case totals; columns: `Function/Feature ID`, `Feature Name`, `Total Cases`, `Executed`, `Passed`, `Failed`, `Open Defects`, `Closed Defects`), and a separate tracking note/count for any temporarily blocked cases (excluded from executed, passed, and failed counts until resolved and executed).
- **`Bug report` Worksheet:** Preserve all 9 template columns verbatim: `Defect ID` (`B001`, `B002`, ...), `Defect Title`, `Defect Description`, `Function ID`, `Severity` (`High`, `Medium`, `Low`), `Reported By`, `Date Reported`, `Status` (`Open`, `Closed`), and `Comment`.
- **Minimal Supplementary Structure:** Format `Defect Description` with *Summary*, *Steps to Reproduce*, and *Expected vs. Actual Result* (`PA5-2026.pdf`). Record *Linked Case ID(s)*, *Observed / Fixed / Retest Commit SHA*, and any team *Release Blocker* review note in `Comment`. Retain all defects discovered and fixed during PA5 (`Status = Closed`) in the final Bug Report.
- **Severity vs. Release Blocker Separation:** `Severity` (`High`, `Medium`, `Low`) classifies technical/functional defect severity and is **separate** from release-blocker designation. No automatic severity-to-blocker rule applies; release blockers are identified and reviewed by the team based on actual release impact (`BOOYAH-46` AC2).

### 6.3 Release SHA Convention
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Lý Huỳnh Minh Đăng (`BOOYAH-46` at `b5d47ec`); pending (Phạm Công Khánh, `BOOYAH-52`). Edited by: Trần Lê Hải (AI-assisted).

- **Verified Candidate Identity (`Tested Commit SHA` & `Verified Release SHA`):** Every formal execution run and targeted offline verification records the exact 40-character Git `Tested Commit SHA` (`git rev-parse HEAD`) of a clean `src/` working tree (`git status --short src/` empty), together with applied migration and seed versions, explicitly distinguishing the actual tested commit SHA from PR merge commit SHAs and from any separate `Evidence Reference SHA`.
- **Replacement-SHA Retest & Applicability Rule (`BOOYAH-53` AC3):** When a code, schema, migration, or seed change introduces a replacement Commit SHA, Hải coordinates or executes retesting on all affected cases, previously failed cases, and relevant shared regressions against the replacement SHA. Original execution records, testers, dates, `Tested Commit SHA`s, `Historical specialized evidence` provenance notes, and preserved `Fail`/limitation histories remain intact in the test case and defect logs; prior valid team or QA `Pass` results from unaffected areas remain reusable only after establishing their applicability to the replacement revision, without automatically requiring a full rerun of every unaffected case after every change. Final QA handoff identifies the `Verified Release SHA` communicated to `BOOYAH-54`, `BOOYAH-56`, and `BOOYAH-57`.

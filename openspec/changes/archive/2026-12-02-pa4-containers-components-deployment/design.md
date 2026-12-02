# Design

## Context

See [proposal.md](proposal.md) for motivation and scope. Planning inspected repository revision `2f0f688` (`docs/booyah-36-37-architecture`, currently aligned with `origin/dev`), the local PA4 assignment handout (`PA4-2026.pdf`, Sections C [25 pts] and D [5 pts], Submission Guidelines p. 4, Grading Criteria p. 5), live Jira issues `BOOYAH-36`, `BOOYAH-37`, and `BOOYAH-45`, and BOOYAH-35's Section B report ([Technology-System-Context.md](../../../../docs/analysis-and-design/Technology-System-Context.md)).

Key facts observed in the current checkout (`2f0f688`):
- **Revision gap vs Section B:** BOOYAH-35 was audited at `668292e` (before PR #28 merged F05 and PRs #32–#35 fixed Q06/Q09). At `2f0f688`, F05 (`src/lib/rider/recommendation.ts`) is implemented and integrated into `/rider/shifts/[shiftId]`, and canonical lock ordering (`Order -> User -> Shift -> ShiftStop -> DeliveryAttempt`) is enforced in `src/lib/rider/service.ts` and `src/lib/delivery/events.ts`.
- **QA status (`BOOYAH-45`):** `docs/test/PA4-F03-F04-verification.md` currently records Run 1/2 evidence at `951c996` with Final/retest still marked pending, even though Jira `BOOYAH-45` is marked `Done` and subsequent fixes (`c1d8e79`, `8e66379`, `30c0af6`) have landed on `dev`.
- **Local startup configuration:** `compose.yaml` (`postgres:18.7` on `127.0.0.1:54339`), `src/package.json` (Next.js `16.4.6`, React `19.3.1`, Prisma `7.10.1`, Better Auth `1.7.26`, Leaflet `1.9.4`, Sharp `0.35.5`, Tailwind `4.3.5`), `src/next.config.ts` (`cpus: 1`, `authInterrupts: true`), and `src/README.md` (`127.0.0.1:3000`, `veylo_demo` UTC PostgreSQL).
- **Local export tooling:** `node`, `python3`, `pdftotext`, `pdfinfo`, and `pdftoppm` are available on `PATH`; `@mermaid-js/mermaid-cli` and Python `weasyprint`/`markdown_it` are not globally installed and will be provisioned via `npx` / isolated `/tmp` venv during Apply without modifying `src/package.json`.

## Goals / Non-Goals

**Goals:**
- Deliver two review-ready English Markdown + PDF reports under `docs/analysis-and-design/` aligned 1:1 with BOOYAH-36 (L2 Containers + Deployment) and BOOYAH-37 (L3 Frontend & Backend Components).
- Guarantee strict container-name, protocol, and source-path consistency across Section B (`Technology-System-Context.md`), C-L2, D, C-L3 Frontend, and C-L3 Backend.
- Provide repeatable local verification via a standard-library checker (`docs/test/pa4-architecture/check.py`) and visual PDF page inspection.

**Non-Goals:**
- Changing application source code, refactoring duplicate UI routes, or merging auth helpers in `src/`.
- Modifying BOOYAH-35's `Technology-System-Context.md` or `openspec/specs/pa4-architecture-documentation/spec.md`.
- Selecting cloud hosting, AI providers, or navigation targets not already decided by the team.

## Decisions

### 1. Deliverable Structure & File Placement

Place both report pairs directly in `docs/analysis-and-design/`, assets in `docs/analysis-and-design/assets/`, and verification artifacts in `docs/test/pa4-architecture/`:

- **BOOYAH-36 (`Containers-and-Deployment.md` + `.pdf`):** Houses Section C (C4 Level 2 Container Diagram & container specifications) and Section D (Deployment Diagram & logical node descriptions), plus `assets/c4-container.png` and `assets/deployment.png`. Reviewer: Lý Huỳnh Minh Đăng.
- **BOOYAH-37 (`Frontend-Backend-Components.md` + `.pdf`):** Houses Section C (C4 Level 3 Frontend & Backend Component Diagrams, concise component responsibility and call/read/write relationship tables, Parallel Rider UI note, and Sources/Provenance). The BOOYAH-37 AC2 representative-action walkthrough lives in `docs/test/pa4-architecture/README.md` rather than as a standalone report section, plus `assets/c4-component-frontend.png` and `assets/c4-component-backend.png`. Reviewer: Phạm Công Khánh.
- **Verification & Index:** Lightweight local verification support in `docs/test/pa4-architecture/README.md` and `docs/test/pa4-architecture/check.py` (mirroring BOOYAH-35's verification pattern rather than adding an extra PA4 report deliverable), plus links added to `docs/README.md`.

*Rationale & Alternatives:* Splitting into two report pairs matches the two Jira issues, two independent reviewers (Đăng checks L2-to-Deployment mapping; Khánh checks Frontend-to-Backend-to-DB tracing), and PA4's submission requirement for Markdown + PDF per section. A single combined file would entangle two separate review gates, while three separate files would unnecessarily separate L2 containers from the Deployment diagram that maps them 1:1.

### 2. C4 Level 2 Container Decomposition (3 Containers)

Define three canonical containers inside the `Veylo` system boundary:

1. **`Web Application`** (`[Container: React 19.3.1, Next.js Client Components, Tailwind CSS 4.3.5, Leaflet 1.9.4]`): Browser-executed UI workspaces for Staff Sign-In, F02 Order Intake, F03 Shift Planning & Route Map, F04/F05 Rider Execution, and F04 Delivery Monitoring/Resolution. Communicates with `Application Server` over HTTPS/HTTP (JSON/multipart API calls and SSR document/RSC navigation) and requests map tiles from `OpenStreetMap Tile Service` (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`) over HTTPS.
2. **`Application Server`** (`[Container: Node.js 24, Next.js 16.4.6 App Router, Better Auth 1.7.26, Prisma Client 7.10.1, Sharp 0.35.5]`): Single server-side Next.js monolith process serving SSR pages, Route Handlers (`/api/**`), session/RBAC/hub enforcement, domain business rules (F02–F05), Sharp JPEG/PNG proof validation, and Prisma persistence. Communicates with `Relational Database` over PostgreSQL TCP (`@prisma/adapter-pg`). Has a dashed `[Planned]` dependency to `AI Language Service` (provider unspecified).
3. **`Relational Database`** (`[Container: PostgreSQL 18.7]`): Stores domain tables (`Hub`, `User`, `Session`, `Account`, `Verification`, `Order`, `Shift`, `ShiftStop`, `DeliveryAttempt`, `StartReceipt`, `FailureResolution`, `PublishedGuide`) plus binary POD images in `DeliveryProof.bytes` (`BYTEA`).

*Rationale & Alternatives:* Modeling Next.js as `Web Application` (Browser) + `Application Server` (Node.js SSR & Route Handlers) + `Relational Database` (PostgreSQL) accurately represents the real runtime boundaries and directly unlocks BOOYAH-37's separate Frontend and Backend Level 3 diagrams without inventing a separate API microservice or external object store. Note the deliberate clarity on OSM tiles: `src/app/shifts/route-map.tsx` is a `"use client"` component, so browser `Web Application` initiates the OSM HTTPS requests directly.

### 3. Section D Logical Deployment Mapping (Local-First 1:1)

Per PA4-2026 Section D ("If your system runs entirely on a local machine, treat each container as if it were deployed on a separate logical node"), nest each of the 3 containers 1:1 inside its own Mermaid logical node `subgraph`:

1. **`Client Device`** (`Desktop / Mobile-Viewport Browser, 360×800+`) hosts **`Web Application`** → communicates with `Application Server Node` via `HTTP/1.1` loopback (`127.0.0.1:3000`; `HTTPS` in target production) and with external `OpenStreetMap Tile Service` via `HTTPS` (`443`). Explicitly state that Rider mobile responsiveness (`360×800` CSS px) is tested via browser mobile-viewport emulation on the local workstation rather than an external physical phone connecting to `127.0.0.1`.
2. **`Application Server Node`** (`Local Host Runtime — Node.js >=24.20.0 <25, Next.js 16.4.6`) hosts **`Application Server`** → connects to `Database Server Node` via PostgreSQL `TCP` (`127.0.0.1:54339`). Explicitly note that `experimental.cpus: 1` in `src/next.config.ts` is a Next.js build-worker concurrency setting, NOT a hardware CPU limit or runtime Node.js configuration.
3. **`Database Server Node`** (`Local PostgreSQL 18.7 Service`) hosts **`Relational Database`**. Explicitly distinguish **configured** `compose.yaml` (`postgres:18.7`, project `veylo-local`, `127.0.0.1:54339:5432`, volume `veylo_local_pg`, Compose execution unverified per `src/README.md`) from **verified** isolated local PostgreSQL 18 cluster (`veylo_demo`, `timezone = 'UTC'`).

*Rationale:* Nested subgraphs make 1:1 container-to-node hosting unmistakable, while distinguishing configured vs verified database state and build vs hardware settings avoids misstating `src/README.md` or `src/next.config.ts`.

### 4. Frontend Level 3 Component Design & Parallel Rider UI Handling

Zooming into **`Web Application`**, keep ONLY browser-executed components (7 components) inside `Web Application`, interacting with **ONE single external `Application Server` box** (which serves both SSR/RSC page HTML and `/api/**` Route Handlers — never split into two separate server boxes or place server-side `page.tsx` execution inside browser components) and `OSM Tile Service`:

- **3 distinct `[Person]` actors in Frontend L3:**
  - `Admin` → `App Shell & Auth Client` only (sign-in/sign-out; explicitly denied Dispatcher and Rider workspaces).
  - `Hub Dispatcher` → `App Shell & Auth Client`, `Order Intake Workspace (F02)`, `Shift Planning Workspace (F03)`, `Delivery Monitoring & Resolution UI (F04)`.
  - `Delivery Rider` → `App Shell & Auth Client`, `Rider Assigned Shift Reader (F03)`, `Rider Delivery Execution & Next-Stop UI (F04/F05)`.
- **7 Frontend components (exact client calls & server SSR boundaries):**
  1. **`App Shell & Auth Client`** (`src/app/layout.tsx` [SSR], `src/app/page.tsx` [SSR], `src/app/sign-in/page.tsx` [Client], `src/app/account-control.tsx` [Client], `src/lib/auth/client.ts`): Sign-in/sign-out via Better Auth client (`/api/auth/[...all]`); home page links to `/orders`, `/shifts`, `/dispatch`, `/rider`, `/rider/shift`, and `<a href="/api/health">` browser navigation.
  2. **`Order Intake Workspace (F02)`** (`orders/workspace.tsx` [Client] hydrated by `orders/page.tsx` [SSR shell]): Calls `GET/POST /api/orders`, `GET/PATCH /api/orders/[id]`, `POST /api/orders/[id]/cancel`, `POST /api/orders/import/preview`, `POST /api/orders/import`, and `GET /api/orders/template`.
  3. **`Shift Planning Workspace (F03)`** (`shifts/workspace.tsx` [Client] hydrated by `shifts/page.tsx` [SSR shell]): Calls `GET /api/shifts/planning-context`, `GET/POST /api/shifts`, `GET/PATCH /api/shifts/[id]`, `POST /api/shifts/[id]/publish`, `replace-rider`, `stops/[stopId]/transfer`, `remove`, and passes stops to `Route Preview Map (F03)`.
  4. **`Route Preview Map (F03)`** (`shifts/route-map.tsx` [Client], `tile-tracker.ts`): Browser Leaflet map calling `https://tile.openstreetmap.org/{z}/{x}/{y}.png`.
  5. **`Delivery Monitoring & Resolution UI (F04)`** (`dispatch/resolution-form.tsx` [Client] + proof `<a href="/api/dispatch/proof/[id]">`, hydrated by `dispatch/page.tsx` & `dispatch/[orderId]/page.tsx` [SSR data pages]): Client posts `POST /api/dispatch/resolutions/[id]` and requests proof image download; SSR pages fetch data inside `Application Server`.
  6. **`Rider Assigned Shift Reader (F03)`** (`rider/shift/rider-shift-view.tsx` [Client] hydrated by `rider/shift/page.tsx` [SSR shell]): Calls `GET /api/rider/shift` only (`GET /api/rider/stops/[stopId]` exists on the F03 backend API but is not called by `rider-shift-view.tsx`).
  7. **`Rider Delivery Execution & Next-Stop UI (F04/F05)`** (`rider/start-delivery.tsx`, `rider/attempt-controls.tsx` [Client], hydrated by `rider/page.tsx`, `shifts/[shiftId]/page.tsx`, `stops/[stopId]/page.tsx` [SSR data pages]): Client calls `POST /api/rider/shifts/[shiftId]/stops/[stopId]/start` and `POST /api/rider/attempts/[id]`.

*Rationale on Parallel Rider UIs:* Keeping components #6 and #7 separate faithfully mirrors the actual codebase rather than hiding an architectural duplication. Both the component diagram and specification table will explicitly distinguish their responsibilities (read-only F03 shift view vs interactive F04/F05 delivery execution & guidance) and disclose the overlapping shift/stop-listing functionality.

### 5. Backend Level 3 Component Design & Auth Guard Grouping

Zooming into **`Application Server`**, model **9 components** inside `Application Server` (with external **`Web Application`** sending browser page navigation to `SSR Route Entry & Data-Loading Pages` and API `fetch` calls to `/api/**` components):

1. **`SSR Route Entry & Data-Loading Pages`** (`src/app/page.tsx`, `layout.tsx`, `orders/page.tsx`, `shifts/page.tsx`, `rider/shift/page.tsx`, `dispatch/{page.tsx,[orderId]/page.tsx,access.ts}`, `rider/{page.tsx,shifts/[shiftId]/page.tsx,stops/[stopId]/page.tsx,data.ts}`): Runs **inside `Application Server`**; renders SSR HTML/RSC payloads, invokes `Authentication & Authorization` guards in-process, calls `Rider Execution Component` (`listShifts`, `readShift`) and `Delivery Outcome, Proof & Resolution` (`monitoring`, `orderHistory`), and executes direct `publishedGuide.findUnique()` via `Data Access Layer`.
2. **`Authentication & Authorization`** (`src/app/api/auth/[...all]/route.ts`, `src/lib/auth/server.ts`, `password.mjs`, and grouped guards `require-f02-dispatcher.ts`, `require-role.ts`, `require-hub-role.ts`): Better Auth session lifecycle and strict `401`/`403` role+hub enforcement (`ADMIN` denied Dispatcher/Rider routes).
3. **`Health Endpoint`** (`src/app/api/health/route.ts`): `GET /api/health` static JSON liveness probe without DB access.
4. **`Order Intake Component (F02)`** (`src/app/api/orders/**`, `src/lib/orders/{service,validation,csv,http}.ts`): Owns `RepeatableRead` transactions (`listOrders`, `importOrders`) and `FOR UPDATE` row locking (`lockForIntake`, shift load lock on `weight_kg` edit) executed via `Data Access Layer` (`tx.$queryRaw` / Prisma).
5. **`Shift Planning Component (F03)`** (`src/app/api/shifts/**`, `/api/rider/shift`, `/api/rider/stops/[stopId]`, `src/lib/shifts/{service,validation,dto,http}.ts`): Owns F03 shift transactions and `FOR UPDATE` locking (`lockOrders`, `lockRiders`, `lockShifts`), and serves F03 rider endpoints (`getRiderPublishedShift`, `getRiderStop`).
6. **`Rider Execution Component (F04)`** (`src/app/api/rider/shifts/**`, `src/lib/rider/{service,start-input,http}.ts`): Owns `RepeatableRead` + PostgreSQL `SAVEPOINT rider_recommendation` in `readShift` and canonical `Order -> User -> Shift -> ShiftStop` `FOR UPDATE` locking + `StartReceipt` idempotency in `startDelivery`.
7. **`Next-Stop Recommendation Engine (F05)`** (`src/lib/rider/recommendation.ts`): Pure deterministic rule-based ranker invoked in-process by `Rider Execution Component (F04)` inside its `SAVEPOINT`.
8. **`Delivery Outcome, Proof & Resolution (F04)`** (`src/app/api/rider/attempts/[id]/route.ts`, `src/app/api/dispatch/resolutions/[id]/route.ts`, `src/app/api/dispatch/proof/[id]/route.ts`, `src/lib/delivery/{events,photo,rules,dispatch,error}.ts`): Owns `$transaction` + canonical `Order -> User -> Shift -> ShiftStop -> DeliveryAttempt` `FOR UPDATE` locking (`events.ts`), Sharp JPEG/PNG decoding (`photo.ts`), `RepeatableRead` history reads and atomic `FailureResolution` transactions (`dispatch.ts`), plus direct `deliveryProof.findFirst` read in `proof/[id]/route.ts`.
9. **`Data Access Layer (Prisma Client)`** (`src/lib/db.ts`, `src/generated/prisma/**`, `src/prisma/schema.prisma`): Singleton `PrismaClient` + `@prisma/adapter-pg` connection pool exposing query/transaction primitives to domain services and SSR pages; does NOT own business transaction boundaries, `SAVEPOINT`, or `FOR UPDATE` locking policies itself.

### 6. Representative Action Verification, Diagram Readability & Export Contract

`Frontend-Backend-Components.md` focuses strictly on the PA4/Jira Section C deliverables (Frontend L3 diagram + table + parallel Rider note, Backend L3 diagram + table, Sources/Provenance) without a standalone E2E or AC2 walkthrough section.

The single **BOOYAH-37 AC2 representative action walkthrough** (e.g., Rider submitting a Successful delivery with POD photo via `attempt-controls.tsx` → `POST /api/rider/attempts/[id]` → `Authentication & Authorization` → `Delivery Outcome, Proof & Resolution` → `Data Access Layer` → PostgreSQL `DeliveryAttempt`/`DeliveryProof`/`Order`) is recorded and checked in `docs/test/pa4-architecture/README.md` and `check.py` against both Level 3 diagrams and `src/`.

**Diagram simplification & PDF orientation decision:** Simplify Mermaid diagram node labels (keeping detailed file paths and exhaustive endpoint lists in the specification tables rather than cramming them into Mermaid boxes), shorten edge labels, and minimize crossing edges. **Keep A4 portrait layout via the team's unmodified `docs/management/pa3/export-pdf.py`** rather than introducing landscape CSS/script forks or mixed portrait/landscape pages that diverge from BOOYAH-35 and complicate BOOYAH-44 packaging; evaluate landscape only if simplified portrait diagrams still fail visual legibility checks.

## Risks / Trade-offs

- **Source drift vs final BOOYAH-45 verified SHA** → Phase 3 explicitly compares `HEAD` against `origin/dev` and `docs/test/PA4-F03-F04-verification.md`; any code delta triggers diagram/table updates and PDF regeneration before handoff, while pending final BOOYAH-45 sign-off is disclosed truthfully.
- **Section B vs Sections C/D F05 status difference** → BOOYAH-35 (`Technology-System-Context.md`) was audited at `668292e` before F05 merged; Sections C/D will accurately document F05 as implemented at `2f0f688` and explicitly note the revision gap without modifying BOOYAH-35's files.
- **Mermaid label readability in A4 PDF** → Render at scale 2 with `mmdc`, use concise C4-style labels, apply `<!-- pagebreak -->` cleanly where needed, and visually inspect every `pdftoppm` page image.
- **Pending human reviews (Đăng & Khánh)** → Keep `Reviewed by: pending (...)` in report headings and verification docs until actual human review occurs.

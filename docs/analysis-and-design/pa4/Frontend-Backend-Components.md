# C. Frontend and Backend Component Architecture
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

**Document status:** Drafted 2 December 2026; pending independent peer review by Phạm Công Khánh and final BOOYAH-45 QA sign-off<br>
**Inspected source baseline:** `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` (`origin/dev` and `docs/booyah-36-37-architecture`, verified 2 December 2026)<br>
**Container inheritance:** Inherits the canonical Level 2 containers **`Web Application`**, **`Application Server`**, and **`Relational Database`** defined in [Containers-and-Deployment.md](Containers-and-Deployment.md).<br>
**QA provenance note:** [PA4-F03-F04-verification.md](../../test/PA4-F03-F04-verification.md) records earlier Run 1/2 evidence on `951c996` with Final/retest pending; subsequent fixes (PRs #32–#35) landed in `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`. This document reflects actual code at `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` without claiming unverified integrated QA.

## C.1. C4 Level 3 — Frontend Components (`Web Application`)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

Inside **`Web Application`**, browser-executed React Client Components render each workspace and communicate with one **`Application Server`** container (which serves both SSR/RSC pages and `/api/**` Route Handlers) and `OSM Tile Service`. Access is role-separated: `Admin` signs in and out via `App Shell & Auth Client` but is denied Dispatcher and Rider workspaces (FR-01-2).

```mermaid
flowchart LR
  admin["Admin [Person]<br/>Sign-in only"]
  dispatcher["Hub Dispatcher [Person]<br/>F02, F03, F04"]
  rider["Delivery Rider [Person]<br/>F03 view, F04/F05 mobile"]

  subgraph web["Web Application [Container: Browser Runtime]"]
    fe_shell["App Shell & Auth Client<br/>[Component] /sign-in, nav, sign-out"]
    fe_orders["Order Intake Workspace (F02)<br/>[Component] CRUD & CSV import"]
    fe_dispatch["Delivery Monitoring & Resolution UI (F04)<br/>[Component] Monitoring & resolution"]
    fe_rider_f03["Rider Assigned Shift Reader (F03)<br/>[Component] Parallel read-only view"]
    fe_rider_f04["Rider Delivery Execution & Next-Stop UI (F04/F05)<br/>[Component] Stop actions, POD & F05"]
    fe_shifts["Shift Planning Workspace (F03)<br/>[Component] Shifts & stop order"]
    fe_map["Route Preview Map (F03)<br/>[Component] Leaflet map widget"]
  end

  app_srv["Application Server [Container: Node.js 24]<br/>Next.js 16.4.6 SSR Pages & /api/** Route Handlers"]
  osm["OSM Tile Service [External]<br/>tile.openstreetmap.org"]

  admin -->|"Sign-in / out"| fe_shell
  dispatcher -->|"Orders"| fe_orders
  dispatcher -->|"Monitoring"| fe_dispatch
  dispatcher -->|"Shifts"| fe_shifts
  rider -->|"Shift read"| fe_rider_f03
  rider -->|"Execution"| fe_rider_f04

  fe_shell -->|"SSR, /api/auth/[...all], /api/health"| app_srv
  fe_orders -->|"SSR & /api/orders/**"| app_srv
  fe_dispatch -->|"SSR & /api/dispatch/**"| app_srv
  fe_rider_f03 -->|"SSR & GET /api/rider/shift"| app_srv
  fe_rider_f04 -->|"SSR, /api/rider/shifts/**,<br/>/api/rider/attempts/[id]"| app_srv
  fe_shifts -->|"SSR & /api/shifts/**"| app_srv

  fe_shifts -->|"Stops"| fe_map
  fe_map -->|"HTTPS GET: tiles"| osm

  classDef person fill:#e7f1ff,stroke:#245b8f,color:#102a43,stroke-width:1.5px;
  classDef comp fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:1.5px;
  classDef ext fill:#eef3f2,stroke:#355c54,color:#142b28,stroke-width:1.5px;
  classDef osm fill:#fff4df,stroke:#9a6412,color:#573700,stroke-width:1.5px;
  class admin,dispatcher,rider person;
  class fe_shell,fe_orders,fe_shifts,fe_map,fe_dispatch,fe_rider_f03,fe_rider_f04 comp;
  class app_srv ext;
  class osm osm;
```

[Rendered PNG](assets/c4-component-frontend.png)

**Legend:** All three staff roles may use `App Shell & Auth Client` for `/sign-in` and sign-out; role arrows highlight authorized operational workspaces. Server-side `page.tsx`, `data.ts`, and `access.ts` files execute inside **`Application Server`** (`SSR Route Entry & Data-Loading Pages`), not in the browser.

<!-- pagebreak -->

### Frontend Component Specifications
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

| Component | Browser Files & Server SSR Entry | Responsibility | Outgoing Calls & Relationships |
| --- | --- | --- | --- |
| **App Shell & Auth Client** | Browser: [sign-in](../../../src/app/sign-in/page.tsx), [account-control.tsx](../../../src/app/account-control.tsx), [auth/client.ts](../../../src/lib/auth/client.ts). Server SSR shell: [layout.tsx](../../../src/app/layout.tsx), [page.tsx](../../../src/app/page.tsx) | Workspace links, `/api/health` probe link, Better Auth email/password sign-in, session indicator, and sign-out control. | `authClient` calls `/api/auth/[...all]`; home page provides `<a href="/api/health">` and links to `/orders`, `/shifts`, `/dispatch`, `/rider`, `/rider/shift`. |
| **Order Intake Workspace (F02)** | Browser: [workspace.tsx](../../../src/app/orders/workspace.tsx), [order-form.mjs](../../../src/app/orders/order-form.mjs). Server SSR shell: [orders/page.tsx](../../../src/app/orders/page.tsx), [forbidden.tsx](../../../src/app/orders/forbidden.tsx) | Dispatcher order search/filtering, paginated listing, order create/edit/cancel with `version`, CSV template download, and two-step CSV preview/import. | Requests SSR `/orders`; `fetch` calls `GET/POST /api/orders`, `GET/PATCH /api/orders/[id]`, `POST /api/orders/[id]/cancel`, `POST /api/orders/import/preview`, `POST /api/orders/import`, and `GET /api/orders/template`. |
| **Shift Planning Workspace (F03)** | Browser: [workspace.tsx](../../../src/app/shifts/workspace.tsx). Server SSR shell: [shifts/page.tsx](../../../src/app/shifts/page.tsx), [forbidden.tsx](../../../src/app/shifts/forbidden.tsx) | Dispatcher shift create/publish, rider/capacity assignment, stop sequencing, rider replacement, stop transfer, and stop removal. | Requests SSR `/shifts`; passes stops to **Route Preview Map (F03)** and calls `GET /api/shifts/planning-context`, `GET/POST /api/shifts`, `GET/PATCH /api/shifts/[id]`, `POST /api/shifts/[id]/publish`, `POST /api/shifts/[id]/replace-rider`, `POST /api/shifts/[id]/stops/[stopId]/transfer`, and `POST /api/shifts/[id]/stops/[stopId]/remove`. |
| **Route Preview Map (F03)** | Browser: [route-map.tsx](../../../src/app/shifts/route-map.tsx), [tile-tracker.ts](../../../src/app/shifts/tile-tracker.ts) | Renders numbered Leaflet markers and route polylines, handles missing coordinates, and exposes tile-unavailable fallback notices. | Embedded in **Shift Planning Workspace (F03)**; issues browser `HTTPS GET` requests to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`. |
| **Delivery Monitoring & Resolution UI (F04)** | Browser: [resolution-form.tsx](../../../src/app/dispatch/resolution-form.tsx) + proof links. Server SSR pages: [dispatch/page.tsx](../../../src/app/dispatch/page.tsx), [orderId/page.tsx](../../../src/app/dispatch/%5BorderId%5D/page.tsx), [access.ts](../../../src/app/dispatch/access.ts), [layout.tsx](../../../src/app/dispatch/layout.tsx) | Displays Dispatcher hub shift monitoring, attempt history, proof viewing, and `REDISPATCH` / `TERMINAL_CLOSE` forms. | Navigates to SSR `/dispatch` and `/dispatch/[orderId]`; submits `POST /api/dispatch/resolutions/[id]` and links to `GET /api/dispatch/proof/[id]`. |
| **Rider Assigned Shift Reader (F03)** | Browser: [rider-shift-view.tsx](../../../src/app/rider/shift/rider-shift-view.tsx). Server SSR shell: [rider/shift/page.tsx](../../../src/app/rider/shift/page.tsx), [forbidden.tsx](../../../src/app/rider/shift/forbidden.tsx) | Parallel F03 read-only Rider view displaying published shift metadata and stop list. | Navigates to SSR `/rider/shift`; calls `GET /api/rider/shift` (`GET /api/rider/stops/[stopId]` exists in F03 backend API but is not called by `rider-shift-view.tsx`). |
| **Rider Delivery Execution & Next-Stop UI (F04/F05)** | Browser: [start-delivery.tsx](../../../src/app/rider/start-delivery.tsx), [attempt-controls.tsx](../../../src/app/rider/attempt-controls.tsx). Server SSR pages: [rider/page.tsx](../../../src/app/rider/page.tsx), [shifts/[shiftId]/page.tsx](../../../src/app/rider/shifts/%5BshiftId%5D/page.tsx), [stops/[stopId]/page.tsx](../../../src/app/rider/shifts/%5BshiftId%5D/stops/%5BstopId%5D/page.tsx), [data.ts](../../../src/app/rider/data.ts) | Mobile (`360×800`) Rider workflow: shift/stop lists, F05 suggestion + `View reason`, `PublishedGuide`, Start, Arrival, JPEG/PNG POD, Failure, Abort. | Navigates to SSR `/rider/**`; `fetch` posts `POST /api/rider/shifts/[shiftId]/stops/[stopId]/start` and `POST /api/rider/attempts/[id]` (`multipart/form-data`). |

### Parallel Rider UI Surfaces Note
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

Home navigation ([page.tsx](../../../src/app/page.tsx)) links two parallel Rider surfaces: **`Rider Assigned Shift Reader (F03)`** (`/rider/shift`, read-only shift/stop view via `GET /api/rider/shift`) and **`Rider Delivery Execution & Next-Stop UI (F04/F05)`** (`/rider/**`, stop selection, F05 suggestion, `PublishedGuide`, and full attempt lifecycle). Both duplicate published shift/stop list viewing; both are retained here to match commit `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`.

<!-- pagebreak -->

## C.2. C4 Level 3 — Backend Components (`Application Server`)
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

Inside **`Application Server`**, both `SSR Route Entry & Data-Loading Pages` and `/api/**` Route Handlers execute in the same Node.js 24 process. Domain service components own `$transaction`, `SAVEPOINT`, and `FOR UPDATE` locking policies, using **`Data Access Layer (Prisma Client)`** for pooled PostgreSQL execution.

```mermaid
flowchart LR
  web_ext["Web Application<br/>[Container: Browser]<br/>Nav & /api/** calls"]

  subgraph app["Application Server [Container: Node.js 24 — Next.js 16.4.6]"]
    direction LR
    be_health["Health Endpoint<br/>[Component]<br/>GET /api/health"]
    be_ssr["SSR Route Entry &<br/>Data-Loading Pages<br/>[Component] Auth shells,<br/>dispatch/**, rider/**"]
    be_deliv["Delivery Outcome, Proof<br/>& Resolution (F04)<br/>[Component] /api/rider/attempts/[id],<br/>/api/dispatch/** & Sharp"]
    be_orders["Order Intake<br/>Component (F02)<br/>[Component] /api/orders/**<br/>& orders/service"]
    be_shifts["Shift Planning<br/>Component (F03)<br/>[Component] /api/shifts/**,<br/>/api/rider/shift, /api/rider/stops/[stopId]"]
    be_rider["Rider Execution<br/>Component (F04)<br/>[Component] /api/rider/shifts/**<br/>& rider/service"]
    be_auth["Authentication &<br/>Authorization<br/>[Component] Better Auth<br/>+ grouped guards"]
    be_rec["Next-Stop Recommendation<br/>Engine (F05)<br/>[Component]<br/>recommendation.ts"]
    be_dal["Data Access Layer<br/>(Prisma Client)<br/>[Component] db.ts +<br/>@prisma/adapter-pg"]
  end

  db_ext["Relational Database<br/>[Container: PostgreSQL 18]<br/>Domain tables &<br/>POD BYTEA"]
  ai_ext["AI Language Service<br/>[External]<br/>Planned; provider<br/>unspecified"]

  web_ext -->|"GET /api/health"| be_health
  web_ext -->|"SSR nav"| be_ssr
  web_ext -->|"/api/rider/attempts/[id],<br/>/api/dispatch/**"| be_deliv
  web_ext -->|"/api/orders/**"| be_orders
  web_ext -->|"/api/shifts/**, /api/rider/shift,<br/>/api/rider/stops/[stopId]"| be_shifts
  web_ext -->|"/api/rider/shifts/**"| be_rider
  web_ext -->|"/api/auth/[...all]"| be_auth

  be_ssr -->|"monitoring"| be_deliv
  be_ssr -->|"Guards"| be_auth
  be_ssr -->|"listShifts/read"| be_rider
  be_ssr -->|"publishedGuide"| be_dal

  be_deliv -->|"Guard"| be_auth
  be_orders -->|"Guard"| be_auth
  be_shifts -->|"Guard"| be_auth
  be_rider -->|"Guard"| be_auth
  be_rider -->|"rankNextStops"| be_rec

  be_deliv -->|"Tx/locks/proof"| be_dal
  be_orders -->|"Tx/locks"| be_dal
  be_shifts -->|"Tx/locks"| be_dal
  be_rider -->|"Tx/SAVEPOINT/locks"| be_dal
  be_auth -->|"Queries"| be_dal

  be_dal -->|"TCP (PgSQL)"| db_ext
  app -.->|"HTTPS [Planned]"| ai_ext

  classDef ext fill:#eef3f2,stroke:#355c54,color:#142b28,stroke-width:1.5px;
  classDef comp fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:1.5px;
  classDef db fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:2px;
  classDef planned fill:#fff4df,stroke:#9a6412,color:#573700,stroke-width:1.5px;
  class web_ext ext;
  class be_ssr,be_health,be_auth,be_orders,be_shifts,be_rider,be_rec,be_deliv,be_dal comp;
  class db_ext db;
  class ai_ext planned;
```

[Rendered PNG](assets/c4-component-backend.png)

<!-- pagebreak -->

### Backend Component Specifications
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

| Component | Entry Points, Source Files & Responsibility | Internal Calls & DB Reads/Writes/Locks |
| --- | --- | --- |
| **SSR Route Entry & Data-Loading Pages** | Server entries: [layout.tsx](../../../src/app/layout.tsx), [page.tsx](../../../src/app/page.tsx), [orders/page.tsx](../../../src/app/orders/page.tsx), [shifts/page.tsx](../../../src/app/shifts/page.tsx), [rider/shift/page.tsx](../../../src/app/rider/shift/page.tsx), [dispatch](../../../src/app/dispatch/page.tsx), [orderId](../../../src/app/dispatch/%5BorderId%5D/page.tsx), [access.ts](../../../src/app/dispatch/access.ts), [rider](../../../src/app/rider/page.tsx), [shifts/[shiftId]](../../../src/app/rider/shifts/%5BshiftId%5D/page.tsx), [stops/[stopId]](../../../src/app/rider/shifts/%5BshiftId%5D/stops/%5BstopId%5D/page.tsx), [data.ts](../../../src/app/rider/data.ts). Renders SSR HTML/RSC payloads and guards protected routes inside `Application Server`. | Invokes **Authentication & Authorization** guards, **Rider Execution Component (F04)** (`listShifts`, `readShift`), and **Delivery Outcome, Proof & Resolution (F04)** (`monitoring`, `orderHistory`). Direct DB via **Data Access Layer**: **Reads** `PublishedGuide` (no direct writes or locks). |
| **Health Endpoint** | `GET /api/health` ([health/route.ts](../../../src/app/api/health/route.ts)). Returns static liveness JSON (`status: "ok", service: "veylo", scope: "application"`) without requiring `DATABASE_URL`. | No internal service calls; no DB reads, writes, or locks. |
| **Authentication & Authorization** | `GET/POST /api/auth/[...all]` ([auth/route.ts](../../../src/app/api/auth/%5B...all%5D/route.ts)), [server.ts](../../../src/lib/auth/server.ts), [password.mjs](../../../src/lib/auth/password.mjs), grouped guards [require-f02-dispatcher.ts](../../../src/lib/auth/require-f02-dispatcher.ts), [require-role.ts](../../../src/lib/auth/require-role.ts), [require-hub-role.ts](../../../src/lib/auth/require-hub-role.ts). Manages Better Auth sessions (sign-up disabled, scrypt hashes, 8-hour non-refreshing sessions) and enforces `401` / `403` role+hub checks (`ADMIN` denied Dispatcher and Rider routes). | Invoked by protected Route Handlers and SSR pages. Via **Data Access Layer**: **Reads/writes** `Session`; **reads** `User`, `Account`, `Verification` (`disableSignUp: true`; guards read `User` role/hub; no `FOR UPDATE` locks). |
| **Order Intake Component (F02)** | `/api/orders`, `/api/orders/[id]`, `/api/orders/[id]/cancel`, `/api/orders/import`, `/api/orders/import/preview`, `/api/orders/template`; [orders/service.ts](../../../src/lib/orders/service.ts), [csv.ts](../../../src/lib/orders/csv.ts), [validation.ts](../../../src/lib/orders/validation.ts), [http.ts](../../../src/lib/orders/http.ts). Validates payloads/`Asia/Ho_Chi_Minh` windows, enforces hub `normalized_code` uniqueness, executes atomic CSV import, and owns `RepeatableRead` + `FOR UPDATE` intake/weight-capacity locks (D1). | Calls **Authentication & Authorization** (`requireF02Dispatcher`). Via **Data Access Layer**: **Reads** `Order`, `DeliveryAttempt`, `Shift`, `ShiftStop`; **writes** `Order` (`create`, `createMany`, `updateMany`), `Shift` (`version` increment on weight change); **locks (`FOR UPDATE`)** `Order`, `Shift`. |
| **Shift Planning Component (F03)** | `/api/shifts`, `/api/shifts/planning-context`, `/api/shifts/[id]`, `/api/shifts/[id]/publish`, `/api/shifts/[id]/replace-rider`, `/api/shifts/[id]/stops/[stopId]/transfer`, `/api/shifts/[id]/stops/[stopId]/remove`, `/api/rider/shift`, `/api/rider/stops/[stopId]`; [shifts/service.ts](../../../src/lib/shifts/service.ts), [validation.ts](../../../src/lib/shifts/validation.ts), [dto.ts](../../../src/lib/shifts/dto.ts), [http.ts](../../../src/lib/shifts/http.ts). Manages shift lifecycle, overlap/capacity rules, stop resequencing/transfer/removal, and F03 rider queries (`getRiderPublishedShift`, `getRiderStop`); owns shift `$transaction` and `FOR UPDATE` locks. | Calls **Authentication & Authorization** (`requireDispatcher`, `requireRider`). Via **Data Access Layer**: **Reads** `Shift`, `ShiftStop`, `Order`, `User`, `DeliveryAttempt`, `DeliveryProof` (metadata via nested includes); **writes** `Shift`, `ShiftStop`; **locks (`FOR UPDATE`)** `Order`, `User`, `Shift`. |
| **Rider Execution Component (F04)** | `/api/rider/shifts`, `/api/rider/shifts/[shiftId]`, `/api/rider/shifts/[shiftId]/stops/[stopId]`, `/api/rider/shifts/[shiftId]/stops/[stopId]/start`; [rider/service.ts](../../../src/lib/rider/service.ts), [start-input.ts](../../../src/lib/rider/start-input.ts), [http.ts](../../../src/lib/rider/http.ts). Owns `RepeatableRead` + PostgreSQL `SAVEPOINT rider_recommendation` in `readShift` and canonical `Order -> User -> Shift -> ShiftStop` `FOR UPDATE` locking + `StartReceipt` idempotency in `startDelivery`. | Calls **Authentication & Authorization** (`requireHubRole`) and **Next-Stop Recommendation Engine (F05)** (`rankNextStops`). Via **Data Access Layer**: **Reads** `Shift`, `ShiftStop`, `Order`, `User`, `DeliveryAttempt`, `StartReceipt`; **writes** `DeliveryAttempt`, `StartReceipt`; **locks (`FOR UPDATE`)** `Order`, `User`, `Shift`, `ShiftStop`. |
| **Next-Stop Recommendation Engine (F05)** | In-process pure module: [recommendation.ts](../../../src/lib/rider/recommendation.ts). Deterministically ranks eligible stops by `windowGroup`, `windowEnd`, `priority`, Haversine distance from last completed attempt with valid coordinates, `sequence`, and `stopId`, returning `ReasonCode`. | Invoked in-process by **Rider Execution Component (F04)** inside `SAVEPOINT rider_recommendation`; no DB reads, writes, or locks. |
| **Delivery Outcome, Proof & Resolution (F04)** | `POST /api/rider/attempts/[id]`, `GET /api/dispatch/proof/[id]`, `POST /api/dispatch/resolutions/[id]`; [events.ts](../../../src/lib/delivery/events.ts), [photo.ts](../../../src/lib/delivery/photo.ts), [rules.ts](../../../src/lib/delivery/rules.ts), [dispatch.ts](../../../src/lib/delivery/dispatch.ts), [error.ts](../../../src/lib/delivery/error.ts), [proof/route.ts](../../../src/app/api/dispatch/proof/%5Bid%5D/route.ts). Owns canonical `FOR UPDATE` transactions (`events.ts`), Sharp JPEG/PNG decode (≤ 5 MB), failure rules (3-attempt limit), atomic `FailureResolution`, and direct proof byte reads in `proof/[id]/route.ts`. | Calls **Authentication & Authorization** (`requireHubRole`). Via **Data Access Layer**: **Reads** `DeliveryAttempt`, `DeliveryProof`, `FailureResolution`, `Order`, `Shift`, `ShiftStop`, `User`; **writes** `DeliveryAttempt`, `DeliveryProof`, `FailureResolution`, `Order`, `Shift`, `ShiftStop`; **locks (`FOR UPDATE`)** `Order`, `User`, `Shift`, `ShiftStop`, `DeliveryAttempt`. |
| **Data Access Layer (Prisma Client)** | Singleton module: [db.ts](../../../src/lib/db.ts), generated client (`src/generated/prisma`), [schema.prisma](../../../src/prisma/schema.prisma). Provides pooled `PrismaClient` (`@prisma/adapter-pg`) and typed/raw SQL execution primitives to domain services and SSR pages without owning business transaction or locking policies. | Sole application-runtime boundary communicating with **Relational Database** over `TCP / PostgreSQL Wire Protocol` (Prisma migrations, seed scripts, and DB tools connect outside the Next.js server runtime). |

## Sources and Verification Provenance
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Phạm Công Khánh). Edited by: Antigravity (AI-assisted).

All components, routes, runtime boundaries, and database mappings match commit `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`. Automated checks, PDF inspection, output SHA-256 hashes, and the BOOYAH-37 AC2 representative-action walkthrough are recorded in [the PA4 architecture verification record](../../test/pa4-architecture/README.md). Independent peer review by Phạm Công Khánh (BOOYAH-37) and final BOOYAH-45 QA sign-off remain pending.

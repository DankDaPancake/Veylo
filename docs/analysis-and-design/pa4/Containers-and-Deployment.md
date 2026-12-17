# C & D. Containers and Deployment Architecture
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Lý Huỳnh Minh Đăng). Edited by: Antigravity (AI-assisted).

**Document status:** Drafted 2 December 2026; pending independent peer review by Lý Huỳnh Minh Đăng and final BOOYAH-45 QA sign-off<br>
**Inspected source baseline:** `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` (`origin/dev` and `docs/booyah-36-37-architecture`, verified 2 December 2026; `git diff origin/dev -- src compose.yaml` empty)<br>
**QA provenance note:** [PA4-F03-F04-verification.md](../../test/PA4-F03-F04-verification.md) currently records earlier Run 1/2 evidence on `951c996ccf0c6ebfec40658bbc664908d5510385` with Final/retest still pending. Subsequent fixes (including PRs #32–#35) landed in `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`. This architecture report inspects `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` directly and does not claim completed integrated QA on that commit.<br>
**BOOYAH-35 alignment note:** Section B ([Technology-System-Context.md](Technology-System-Context.md)) was audited earlier at `668292ec0cdbe7243a6e4e342839cf85916136fc` before PR #28 merged F05. At `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`, F05 deterministic next-stop recommendations are implemented, while full F01 administration, full F06 guide workflows, F07 AI note normalization, F08 reporting, and external navigation link-out remain planned.

## C. C4 Level 2 — Container Architecture
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Lý Huỳnh Minh Đăng). Edited by: Antigravity (AI-assisted).

Veylo is implemented as a single Next.js 16.4.6 monolith backed by PostgreSQL rather than separate backend microservices or external object storage. At runtime, code executes across three canonical containers: the browser-side **`Web Application`**, the Node.js **`Application Server`**, and the **`Relational Database`**.

```mermaid
flowchart TB
  admin["Admin [Person]<br/>Sign-in only; admin flows planned"]
  dispatcher["Hub Dispatcher [Person]<br/>Orders, shifts, resolution"]
  rider["Delivery Rider [Person]<br/>Shifts, POD, next-stop"]

  subgraph boundary["Veylo System Boundary"]
    web["Web Application [Container: Browser]<br/>React 19.3.1, Next.js Client UI,<br/>Tailwind CSS 4.3.5, Leaflet 1.9.4"]
    app["Application Server [Container: Node.js 24]<br/>Next.js 16.4.6 SSR & Route Handlers,<br/>Better Auth 1.7.26, Prisma 7.10.1, Sharp 0.35.5"]
    db["Relational Database [Container: PostgreSQL 18]<br/>Domain tables, sessions & POD BYTEA"]
  end

  osm["OSM Tile Service [External]<br/>tile.openstreetmap.org"]
  ai["AI Language Service [External]<br/>Planned; provider unspecified"]

  admin -->|"HTTPS/HTTP: sign-in"| web
  dispatcher -->|"HTTPS/HTTP: F02–F04"| web
  rider -->|"HTTPS/HTTP: F03–F05"| web

  web -->|"HTTPS/HTTP: SSR, /api/**, cookies"| app
  web -->|"HTTPS GET: map tiles"| osm
  app -->|"TCP (PostgreSQL Wire Protocol)"| db
  app -.->|"HTTPS [Planned]: note normalization"| ai

  classDef person fill:#e7f1ff,stroke:#245b8f,color:#102a43,stroke-width:1.5px;
  classDef container fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:2px;
  classDef external fill:#fff4df,stroke:#9a6412,color:#573700,stroke-width:1.5px;
  class admin,dispatcher,rider person;
  class web,app,db container;
  class osm,ai external;
```

[Rendered PNG](assets/c4-container.png)

**Legend:** Solid arrows indicate implemented runtime communication at `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3`; dashed arrows labeled `[Planned]` represent future integrations independently of color. External actors and systems preserve the exact Section B boundaries in [Technology-System-Context.md](Technology-System-Context.md). Because `RouteMap` executes in the browser, OpenStreetMap tile requests originate directly from `Web Application`, not `Application Server`.

<!-- pagebreak -->

### Container Specifications
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Lý Huỳnh Minh Đăng). Edited by: Antigravity (AI-assisted).

| Container | Responsibility & Technology | Runtime Boundary & Protocols | Source Evidence |
| --- | --- | --- | --- |
| **Web Application** | Renders desktop and mobile-viewport (`360×800`) UIs for sign-in, F02 intake/CSV, F03 shift planning & map, F04/F05 Rider execution/POD, and F04 monitoring/resolution. Built with React `19.3.1`, Next.js `16.4.6` Client Components, Tailwind `4.3.5`, Leaflet `1.9.4`, `better-auth/react`. | Runs in the user's browser after SSR hydration. Calls `Application Server` via `HTTP/HTTPS` (SSR/RSC, JSON `fetch`, `multipart/form-data`, session cookies) and fetches map tiles directly from `OSM Tile Service` via `HTTPS GET`. | [package.json](../../../src/package.json), [orders](../../../src/app/orders/workspace.tsx), [shifts](../../../src/app/shifts/workspace.tsx), [route-map](../../../src/app/shifts/route-map.tsx), [rider](../../../src/app/rider/page.tsx), [dispatch](../../../src/app/dispatch/page.tsx) |
| **Application Server** | Hosts App Router SSR/Server Components and REST Route Handlers (`/api/**`) in one Node.js process. Enforces Better Auth sessions, role/hub guards (`ADMIN` denied Dispatcher/Rider routes), domain-service `$transaction`/`SAVEPOINT`/`FOR UPDATE` locking, F02–F05 rules, and Sharp POD validation. Built with Node.js `24`, TypeScript `5.9.3`, Next.js `16.4.6`, Better Auth `1.7.26`, Prisma `7.10.1`, Sharp `0.35.5`. | Single Node.js server (`next start` / `next dev`). Accepts `HTTP/HTTPS` from `Web Application`, runs services in-process or via `/api/**`, and connects to `Relational Database` via `@prisma/adapter-pg` over `TCP`. Outbound `AI Language Service` `HTTPS` call is `[Planned]`. | [next.config.ts](../../../src/next.config.ts), [auth/server](../../../src/lib/auth/server.ts), [health](../../../src/app/api/health/route.ts), [orders](../../../src/lib/orders/service.ts), [shifts](../../../src/lib/shifts/service.ts), [rider](../../../src/lib/rider/service.ts), [events](../../../src/lib/delivery/events.ts), [photo](../../../src/lib/delivery/photo.ts) |
| **Relational Database** | Persists hubs, accounts, 8-hour Better Auth sessions, orders, shifts, stops, attempts, start receipts, resolutions, guides, and binary POD images (`DeliveryProof.bytes` `BYTEA`). Managed by 4 Prisma migrations (`timezone = 'UTC'` on verification DBs). | Dedicated PostgreSQL process. During application runtime, accepts `TCP` / PostgreSQL Wire Protocol exclusively from `Application Server` via `DATABASE_URL` (operational CLI tools such as Prisma migrations, demo seed scripts, and database inspection utilities connect separately during setup/verification). No external object store or cache is used. | [schema.prisma](../../../src/prisma/schema.prisma), [db.ts](../../../src/lib/db.ts), [compose.yaml](../../../compose.yaml), [migrations](../../../src/prisma/migrations/migration_lock.toml) |

<!-- pagebreak -->

## D. Deployment Architecture
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Lý Huỳnh Minh Đăng). Edited by: Antigravity (AI-assisted).

Per PA4-2026 Section D and BOOYAH-36 AC1–AC2, no cloud hosting provider has been selected or deployed. Veylo runs on a single local verification workstation over loopback interfaces (`127.0.0.1`), so each Level 2 container is nested 1:1 inside a separate logical deployment node reflecting the exact repository startup configuration. Mobile Rider layouts (`360×800` CSS px) are exercised locally using browser mobile-viewport emulation against `127.0.0.1:3000`.

```mermaid
flowchart TB
  subgraph local["Local Workstation (Loopback 127.0.0.1)"]
    direction TB
    subgraph node_client["Client Device [Logical Node]"]
      c_web["Web Application [Hosted Container]<br/>Browser / 360x800 Emulation<br/>React Client Bundles & Leaflet"]
    end

    subgraph node_app["Application Server Node [Logical Node]"]
      c_app["Application Server [Hosted Container]<br/>Node.js 24 — 127.0.0.1:3000<br/>Next.js 16.4.6 SSR & /api/**"]
    end

    subgraph node_db["Database Server Node [Logical Node]"]
      c_db["Relational Database [Hosted Container]<br/>PostgreSQL 18 — 127.0.0.1:54339<br/>UTC; Compose 18.7 configured"]
    end
  end

  ext_osm["OpenStreetMap Tile Infrastructure [External]<br/>tile.openstreetmap.org:443"]
  ext_ai["AI Language Service [External]<br/>Planned; hosting/provider unspecified"]

  c_web -->|"HTTP/1.1 (127.0.0.1:3000; HTTPS in prod)<br/>SSR pages, JSON & multipart API"| c_app
  c_web -->|"HTTPS (TLS:443)<br/>Leaflet tile GET"| ext_osm
  c_app -->|"TCP (127.0.0.1:54339;<br/>54339->5432 in Docker Compose)<br/>PostgreSQL Wire Protocol"| c_db
  c_app -.->|"HTTPS [Planned]<br/>Note normalization"| ext_ai

  classDef node fill:#f3f7f6,stroke:#355c54,color:#142b28,stroke-width:1.5px;
  classDef container fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:2px;
  classDef external fill:#fff4df,stroke:#9a6412,color:#573700,stroke-width:1.5px;
  class node_client,node_app,node_db node;
  class c_web,c_app,c_db container;
  class ext_osm,ext_ai external;
```

[Rendered PNG](assets/deployment.png)

<!-- pagebreak -->

### Container-to-Node Mapping & Node Descriptions
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Lý Huỳnh Minh Đăng). Edited by: Antigravity (AI-assisted).

| Container → Logical Node | Machine / Service Configuration & Deployed Artifacts | Inter-Node Communication Protocols |
| --- | --- | --- |
| **Web Application** → **Client Device** | Local workstation browser (desktop viewport for Dispatcher `/orders`, `/shifts`, `/dispatch`; `360×800` CSS px browser mobile-viewport emulation for Rider `/rider`, `/rider/shift`). Hosts React `19.3.1` client bundles, Tailwind `4.3.5`, Leaflet `1.9.4` (`route-map.tsx`), and Better Auth session cookies. | Calls `Application Server Node` over loopback `HTTP/1.1` at `http://127.0.0.1:3000` (matching `BETTER_AUTH_URL`; `HTTPS` in target deployment) and `OpenStreetMap Tile Infrastructure` over `HTTPS` (port `443`). |
| **Application Server** → **Application Server Node** | Local Node.js (`>=24.20.0 <25`), [package.json](../../../src/package.json) (`next dev` / `next start --hostname 127.0.0.1`). Hosts `src/.next`, SSR/API handlers, Prisma Client (`src/generated/prisma`), `sharp` (`0.35.5`), and ignored `src/.env`. Build-only `experimental.cpus: 1` in [next.config.ts](../../../src/next.config.ts) caps Next.js build workers, not workstation hardware or runtime CPU. | Listens on `127.0.0.1:3000` (`HTTP/1.1`); opens pooled `TCP` (PostgreSQL Wire Protocol) to `Database Server Node` on `127.0.0.1:54339`. `AI Language Service` `HTTPS` link is `[Planned]`. |
| **Relational Database** → **Database Server Node** | **Configured:** [compose.yaml](../../../compose.yaml) defines `postgres:18.7` (`veylo-local`, `127.0.0.1:54339:5432`, `veylo_local_pg`); per [src/README.md](../../../src/README.md), Compose execution is unverified. **Verified:** Isolated local PostgreSQL 18 on `127.0.0.1:54339` (`veylo_demo`, `timezone = 'UTC'`) with 4 migrations and demo seeds (`VEYLO_ENABLE_DEMO_SEED=1`). | During application runtime, accepts `TCP` on `127.0.0.1:54339` exclusively from `Application Server Node` via PostgreSQL Wire Protocol (port mapping `54339 → 5432` applies only to Docker Compose; Prisma migrations, seed scripts, and DB tools may connect directly during maintenance/verification). |

## Sources and Verification Provenance
Performed by: Trần Lê Hải (thepenguinguy123) / Antigravity (AI-assisted). Reviewed by: Pending (Lý Huỳnh Minh Đăng). Edited by: Antigravity (AI-assisted).

All container definitions, versions, and deployment node settings above are verified directly against commit `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` (`compose.yaml`, `src/package.json`, `src/next.config.ts`, `src/prisma/schema.prisma`, `src/.env.example`, `src/README.md`, `src/app/**`, and `src/lib/**`). Automated diagram/link/hash verification and PDF inspection details are recorded in [the PA4 architecture verification record](../../test/pa4-architecture/README.md). Independent peer review by Lý Huỳnh Minh Đăng (BOOYAH-36) and final BOOYAH-45 integrated QA sign-off on `2f0f6883a179c2d8b056a7f63f61eae80e11a8d3` remain pending.

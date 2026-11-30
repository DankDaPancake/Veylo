# B. Technology Stack and System Context
Performed by: Codex (AI-assisted; implementation draft). Reviewed by: Nguyễn Thành Trung (Yelgsef; user-confirmed review and approval, 30 November 2026). Edited by: Codex (AI-assisted).

**Document status:** Reviewed and approved by Nguyễn Thành Trung (Yelgsef), 30 November 2026; final integrated-source verification pending<br>
**Inspected source revision:** `1962674618e2a3fa300de96a02e8db27cb1130d9` (`docs/booyah-35-tech-stack-context`)<br>
**Scope:** Current repository implementation at the identified revision, placed in the whole-project PA1–PA4 context required by PA4. Configured versions and local development settings are not runtime or deployment verification. PA4-2026 handout, Section B (p. 1), submission guidelines (p. 4), and grading criteria (p. 5) were checked against the supplied source: [PDF](https://drive.google.com/file/d/1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR/view), [course folder](https://drive.google.com/drive/folders/1iKH8a5MynEa-bWu6f3-w8_Ppbo5Qf211). The handout requires whole-project PA1–PA4 coverage, a described technology stack, and an explained Mermaid C4 Level 1 context. This report addresses Section B; container/component and deployment diagrams are separate Sections C and D.

## Technology inventory
Performed by: Codex (AI-assisted draft). Reviewed by: Nguyễn Thành Trung (Yelgsef; user-confirmed review and approval, 30 November 2026). Edited by: Codex (AI-assisted).

| Area | Technology and role | Status at inspected revision | Evidence |
| --- | --- | --- | --- |
| Frontend | Next.js App Router 16.4.6, React 19.3.1 and TypeScript 5.9.3 provide the web application. Tailwind CSS 4.3.5 and CSS modules provide styling. | Implemented for the application foundation and F02 order workspace. Manifest versions are configured dependencies, not runtime measurements. | [`src/package.json`](../../src/package.json), [`src/app/orders/workspace.tsx`](../../src/app/orders/workspace.tsx), [`src/app/globals.css`](../../src/app/globals.css), [`src/app/orders/workspace.module.css`](../../src/app/orders/workspace.module.css) |
| Backend | Next.js Route Handlers implement same-application HTTP endpoints; shared order services validate, import and query orders. No separate backend service is evidenced. | Implemented for sign-in and F02 order intake/list/detail/update/cancel and CSV import flows. | [`src/app/api/auth/[...all]/route.ts`](../../src/app/api/auth/%5B...all%5D/route.ts), [`src/app/api/orders/route.ts`](../../src/app/api/orders/route.ts), [`src/lib/orders/service.ts`](../../src/lib/orders/service.ts), [`src/lib/orders/http.ts`](../../src/lib/orders/http.ts) |
| Database and ORM | PostgreSQL with Prisma ORM 7.10.1 and the `@prisma/adapter-pg` PostgreSQL adapter. | Implemented in source for users, sessions, accounts, hubs and orders. Compose declares PostgreSQL image `18.7` for local use only; no deployed database or runtime server version was verified. Delivery attempts, guides and POD media are absent from the schema. | [`src/package.json`](../../src/package.json), [`src/prisma/schema.prisma`](../../src/prisma/schema.prisma), [`src/lib/db.ts`](../../src/lib/db.ts), [`compose.yaml`](../../compose.yaml) |
| Authentication and authorization | Better Auth 1.7.26 with a Prisma PostgreSQL adapter, email/password sign-in, sign-up disabled and eight-hour sessions without refresh. F02 checks for an authenticated user with `DISPATCHER` role and an assigned hub. | Implemented for sign-in support and F02 Dispatcher access. This does not implement all Administrator, Dispatcher or Rider workflows. Administrator does not inherit Dispatcher access. | [`src/package.json`](../../src/package.json), [`src/lib/auth/server.ts`](../../src/lib/auth/server.ts), [`src/lib/auth/require-f02-dispatcher.ts`](../../src/lib/auth/require-f02-dispatcher.ts), [`src/app/orders/page.tsx`](../../src/app/orders/page.tsx) |
| Storage | PostgreSQL persistence stores the implemented relational records. CSV import reads an uploaded file for validation and order import. | Database-backed hub, user/authentication and order persistence is implemented. No object-storage provider, photo/POD upload persistence or media lifecycle is implemented or selected. | [`src/prisma/schema.prisma`](../../src/prisma/schema.prisma), [`src/lib/orders/csv.ts`](../../src/lib/orders/csv.ts), [`src/app/api/orders/import/route.ts`](../../src/app/api/orders/import/route.ts) |
| External integrations | Leaflet with OpenStreetMap tiles, a rider navigation link-out and an AI language service are described for later product capabilities. | Planned; no map SDK, tile-host integration, navigation link-out or AI client/provider is present in the inspected application source. The tile host and AI provider are unselected. | [`docs/requirements/VisionDocument.md`](../requirements/VisionDocument.md) §§4.2, 5.1 (F07), 5.3 (F07 requirements); [`constitution.md`](../../constitution.md) §§1.1, 3.1, 3.3 |

The order workspace supports manual entry and CSV preview/import, then list and detail flows. The Order model represents a delivery request; individual delivery attempts are a separate planned concept and are not represented in the current schema. The product Vision describes proof-of-delivery, location notes and guide drafts, but those capabilities must not be read as implemented by this source snapshot. Raw notes, generated drafts and dispatcher-approved published guidance remain distinct concepts in the planned product behavior.

## C4 Level 1 system context
Performed by: Codex (AI-assisted draft). Reviewed by: Nguyễn Thành Trung (Yelgsef; user-confirmed review and approval, 30 November 2026). Edited by: Codex (AI-assisted).

The context below uses “Admin” as the diagram label for the **System Administrator** role named in Vision. The three human roles are separate. The current code supports sign-in and a hub-scoped F02 Dispatcher workflow. Administrator functions and Rider delivery operations are not implemented in this snapshot. A shared sign-in capability does not grant Administrator any Dispatcher permission.

```mermaid
flowchart LR
  admin["Admin<br/>[Person]<br/>System Administrator"]
  dispatcher["Hub Dispatcher<br/>[Person]"]
  rider["Delivery Rider<br/>[Person]"]

  subgraph boundary["Veylo system boundary"]
    veylo["Veylo<br/>[Software System]<br/>Responsive web application"]
  end

  maps["OSM tile service<br/>[External Software System]<br/>Planned; host unspecified"]
  ai["AI language service<br/>[External Software System]<br/>Planned; provider unspecified"]

  admin -->|"Staff sign-in: implemented;<br/>admin workflows: planned"| veylo
  dispatcher -->|"Staff sign-in and F02 hub-scoped<br/>order intake: implemented"| veylo
  rider -->|"Staff sign-in support: implemented;<br/>delivery workflows: planned"| veylo
  veylo -.->|"Map tile requests: planned"| maps
  veylo -.->|"Note normalization: planned"| ai

  classDef person fill:#e7f1ff,stroke:#245b8f,color:#102a43,stroke-width:1.5px;
  classDef system fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:2px;
  classDef external fill:#fff4df,stroke:#9a6412,color:#573700,stroke-dasharray:5 4;
  class admin,dispatcher,rider person;
  class veylo system;
  class maps,ai external;
```

[Rendered PNG](assets/system-context.png)

## PA1–PA4 feature coverage
Performed by: Codex (AI-assisted draft). Reviewed by: Nguyễn Thành Trung (Yelgsef; user-confirmed review and approval, 30 November 2026). Edited by: Codex (AI-assisted).

At source revision `1962674618e2a3fa300de96a02e8db27cb1130d9`, F01 access is partially implemented for sign-in and F02 Dispatcher authorization; full Administrator and Rider workflows are absent. F02 order intake is implemented. F03 shift planning, F04 delivery attempts, F05 rule-based recommendations, F06 location guides, F07 AI note normalization, and F08 shift and rider reporting remain planned in Vision and PA3 models/prototypes; none is implemented in this source snapshot. This records the handout's whole-project PA1–PA4 scope while distinguishing planned features from current implementation.

**Legend:** Solid arrows label interactions supported in the inspected implementation; text after the semicolon identifies planned role workflows. Dashed arrows and “Planned” labels identify future integrations independently of color. `[Person]` nodes are human roles. The single `[Software System]` node inside the Veylo boundary is the subject of this Level 1 view. The OSM tile and AI language services are external systems described as future dependencies; neither is represented as currently connected. A future rider navigation link-out is described in the constitution, but no destination application has been selected or integrated. Frontend, Route Handlers, PostgreSQL, Prisma and Better Auth are internal implementation technologies, not external systems in this context diagram.

## Sources and verification
Performed by: Codex (AI-assisted draft). Reviewed by: Nguyễn Thành Trung (Yelgsef; user-confirmed review and approval, 30 November 2026). Edited by: Codex (AI-assisted).

Implementation status was checked against the cited source paths, Vision boundaries, and F02 use-case specification. The PA4 handout was checked for Section B scope, submission format/attribution and grading criteria; it requires Markdown plus PDF and attribution after each heading. Export commands, hashes, checks and page inspection are in the [verification record](../test/pa4-system-context/README.md). Nguyễn Thành Trung (Yelgsef) confirmed review and approval of this document in chat on 30 November 2026. Independent review by Hải is not asserted. Integrated source verification against BOOYAH-45, Jira acceptance and submission approval remain pending.

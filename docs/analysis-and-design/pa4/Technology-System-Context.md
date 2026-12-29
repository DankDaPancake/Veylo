# B. Technology Stack and System Context
Performed by: Nguyễn Thành Trung / Codex (AI-assisted). Reviewed by: Pending independent re-review approval. Edited by: Codex (AI-assisted).

**Document status:** Updated 1 December 2026; pending independent re-review approval and final T12 integrated QA<br>
**Inspected source revision:** `668292ec0cdbe7243a6e4e342839cf85916136fc` (`origin/dev`, merged into `docs/booyah-35-tech-stack-context`)<br>
**Scope:** Current repository implementation at the identified revision, placed in the whole-project PA1–PA4 context required by PA4. Configured versions and local development settings are not runtime or deployment verification. PA4-2026 handout, Section B (p. 1), submission guidelines (p. 4), and grading criteria (p. 5) were checked against the supplied source: [PDF](https://drive.google.com/file/d/1ncEG-lw87Ed5-Oo233pxlHNeiqjCuNuR/view), [course folder](https://drive.google.com/drive/folders/1iKH8a5MynEa-bWu6f3-w8_Ppbo5Qf211). The handout requires whole-project PA1–PA4 coverage, a described technology stack, and an explained Mermaid C4 Level 1 context. This report addresses Section B; container/component and deployment diagrams are separate Sections C and D.

## Technology inventory
Performed by: Nguyễn Thành Trung / Codex (AI-assisted). Reviewed by: Pending independent re-review approval. Edited by: Codex (AI-assisted).

| Area | Technology and role | Status at inspected revision | Evidence |
| --- | --- | --- | --- |
| Frontend | Next.js App Router 16.4.6, React 19.3.1 and TypeScript 5.9.3; Tailwind CSS 4.3.5 and CSS modules. Leaflet 1.9.4 renders route previews. | Implemented: `/orders`, `/shifts`, `/rider` and `/dispatch` workspaces for F02–F04. Versions are configured dependencies, not runtime measurements. | [Manifest](../../../src/package.json), [lockfile](../../../src/package-lock.json), [orders](../../../src/app/orders/workspace.tsx), [shifts](../../../src/app/shifts/page.tsx), [rider](../../../src/app/rider/page.tsx), [dispatch](../../../src/app/dispatch/page.tsx), [map](../../../src/app/shifts/route-map.tsx) |
| Backend | Next.js Route Handlers expose same-application HTTP endpoints. Shared services handle orders, shifts and delivery attempts. Sharp 0.35.5 validates JPEG/PNG POD images by decoding their bytes. | Implemented: sign-in, F02 orders/import, F03 planning/publication and F04 attempt events, proof access and failure resolution. Routes include `/api/orders/**`, `/api/shifts/**`, `/api/rider/**` and `/api/dispatch/**`. No separate backend service is evidenced. | [API routes](../../../src/app/api), [orders](../../../src/lib/orders/service.ts), [shifts](../../../src/lib/shifts/service.ts), [rider](../../../src/lib/rider/service.ts), [delivery](../../../src/lib/delivery), [photo validation](../../../src/lib/delivery/photo.ts) |
| Database and ORM | PostgreSQL with Prisma ORM 7.10.1 and `@prisma/adapter-pg`. | Implemented models include auth/hubs/orders, `Shift`, `ShiftStop`, `DeliveryAttempt`, `StartReceipt`, `DeliveryProof`, `FailureResolution` and `PublishedGuide`. Current migrations cover F02, rider start, delivery resolution and F03 planning. Compose declares PostgreSQL `18.7` for local use; no deployed version was verified. | [Manifest](../../../src/package.json), [schema](../../../src/prisma/schema.prisma), [migrations](../../../src/prisma/migrations), [database client](../../../src/lib/db.ts), [Compose](../../../compose.yaml) |
| Authentication and authorization | Better Auth 1.7.26 with Prisma PostgreSQL adapter, email/password, sign-up disabled and eight-hour sessions without refresh. Guards require an authenticated user, exact `DISPATCHER` or `RIDER` role and assigned hub. | Implemented: sign-in and hub-scoped F02–F04 access. Rider services also restrict shifts/attempts to the assigned rider. Full F01 administration remains planned; Administrator does not inherit Dispatcher access. | [Auth configuration](../../../src/lib/auth/server.ts), [F02 guard](../../../src/lib/auth/require-f02-dispatcher.ts), [hub-role guard](../../../src/lib/auth/require-hub-role.ts), [role guard](../../../src/lib/auth/require-role.ts), [rider service](../../../src/lib/rider/service.ts) |
| Storage | PostgreSQL stores relational records and POD image bytes in `DeliveryProof.bytes` (`BYTEA`); proof metadata includes media type and digest. CSV upload is parsed for order import. | Implemented: database-backed orders, shifts, attempts, outcomes, published guidance and POD persistence. Proof retrieval is Dispatcher/hub guarded. No external object-storage provider is used. | [Schema](../../../src/prisma/schema.prisma), [delivery migration](../../../src/prisma/migrations/20261130000200_delivery_resolution/migration.sql), [POD write](../../../src/lib/delivery/events.ts), [proof retrieval](../../../src/app/api/dispatch/proof/%5Bid%5D/route.ts), [CSV import](../../../src/lib/orders/csv.ts) |
| External integrations | Leaflet requests OpenStreetMap tiles from `https://tile.openstreetmap.org/{z}/{x}/{y}.png` for route previews. AI note normalization and rider navigation link-out are planned. | OSM tile integration is implemented in source; live availability was not tested here. AI client/provider and navigation destination remain unimplemented/unselected. | [Route map](../../../src/app/shifts/route-map.tsx), [Vision](../../requirements/VisionDocument.md) §§4.2, 5.1 (F07), 5.3 (F07 requirements); [constitution](../../../constitution.md) §§1.1, 3.1, 3.3 |

Orders remain delivery requests; `DeliveryAttempt` records individual executions through assigned shift stops. POD and failure resolution are implemented. `PublishedGuide` supports reading existing guidance, but does not establish the full F06 contribution/review/publication workflow. Raw notes, generated drafts and dispatcher-approved guidance remain distinct concepts; AI draft generation is still planned.

## C4 Level 1 system context
Performed by: Nguyễn Thành Trung / Codex (AI-assisted). Reviewed by: Pending independent re-review approval. Edited by: Codex (AI-assisted).

The context below uses “Admin” as the diagram label for the **System Administrator** role named in Vision. The three human roles are separate. The current code supports sign-in, hub-scoped Dispatcher order intake, shift planning and delivery monitoring/resolution (F02–F04), and Rider shift viewing and delivery attempt execution (F03–F04). Full Administrator functions remain planned. A shared sign-in capability does not grant Administrator any Dispatcher permission.

```mermaid
flowchart LR
  admin["Admin<br/>[Person]<br/>System Administrator"]
  dispatcher["Hub Dispatcher<br/>[Person]"]
  rider["Delivery Rider<br/>[Person]"]

  subgraph boundary["Veylo system boundary"]
    veylo["Veylo<br/>[Software System]<br/>Responsive web application"]
  end

  maps["OSM tile service<br/>[External Software System]<br/>tile.openstreetmap.org"]
  ai["AI language service<br/>[External Software System]<br/>Planned; provider unspecified"]

  admin -->|"Staff sign-in: implemented;<br/>admin workflows: planned"| veylo
  dispatcher -->|"F02 orders, F03 shift planning,<br/>F04 monitoring/resolution: implemented"| veylo
  rider -->|"F03 shift viewing, F04 attempts<br/>and POD: implemented"| veylo
  veylo -->|"HTTPS map tile requests: implemented"| maps
  veylo -.->|"Note normalization: planned"| ai

  classDef person fill:#e7f1ff,stroke:#245b8f,color:#102a43,stroke-width:1.5px;
  classDef system fill:#e5f5ed,stroke:#28734c,color:#153c29,stroke-width:2px;
  classDef external fill:#fff4df,stroke:#9a6412,color:#573700;
  class admin,dispatcher,rider person;
  class veylo system;
  class maps,ai external;
```

[Rendered PNG](assets/system-context.png)

## PA1–PA4 feature coverage
Performed by: Nguyễn Thành Trung / Codex (AI-assisted). Reviewed by: Pending independent re-review approval. Edited by: Codex (AI-assisted).

At source revision `668292ec0cdbe7243a6e4e342839cf85916136fc`, F01 access is partially implemented for sign-in and hub/role authorization; full administration remains planned. F02 order intake is implemented. F03 shift planning is implemented, including rider assignment, stop ordering, publication, reassignment and route preview. F04 delivery execution is implemented, including start, arrival, success/POD, failure, abort and Dispatcher resolution/history. F05 rule-based recommendations, F06 full location-guide workflows, F07 AI note normalization and F08 shift/rider reporting remain planned. Existing published-guide reads and F04 monitoring do not establish completed F06 or F08 features. This records whole-project PA1–PA4 coverage without claiming final integrated QA.

**Legend:** Solid arrows label implemented interactions; the Admin label separately marks planned administration. The dashed AI arrow and “Planned” label mark a future integration independently of color. `[Person]` nodes are human roles. The single `[Software System]` node inside the Veylo boundary is the subject of this Level 1 view. OSM is an implemented external tile dependency; the AI language service is planned with no selected provider. Rider navigation link-out remains planned with no selected destination application. Frontend, Route Handlers, PostgreSQL, Prisma and Better Auth are internal technologies, not external systems in this diagram.

<!-- pagebreak -->

## Sources and verification
Performed by: Nguyễn Thành Trung / Codex (AI-assisted). Reviewed by: Pending independent re-review approval. Edited by: Codex (AI-assisted).

Implementation status was checked against the cited source paths, manifest/lockfile, migrations and Vision boundaries. The PA4 handout requires whole-project Section B coverage, Markdown plus PDF and attribution after each heading. Export commands, hashes, checks and page inspection are in the [verification record](../../test/pa4-system-context/README.md). Nguyễn Thành Trung (Yelgsef) confirmed review and approval of the earlier report on 30 November 2026. That owner confirmation does not approve this materially refreshed revision or replace independent peer review. Independent re-review approval, final T12 QA against the final BOOYAH-45 integrated SHA, Jira acceptance and submission approval remain pending.

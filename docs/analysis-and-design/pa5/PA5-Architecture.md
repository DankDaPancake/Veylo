# Veylo · PA5 technical overview
Performed by: AI-assisted preparation for Nguyễn Thành Trung (source review and diagrams). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**Scene 11 · 08:45–09:40 · Trung.** The [demo script v2](https://drive.google.com/drive/folders/13nlZtc6Ch5t0wzz9FfnhuAZjzJJTjrgi) and [QA report](../../test/TestReport.md) both target [c60178d](https://github.com/DankDaPancake/Veylo/commit/c60178d635a74943a2f6815ecdd898269a001fa1). Show the [container diagram](assets/pa5-containers.png) on page 2. Keep page 3 ready for questions. The [course handout](https://drive.google.com/file/d/1g50g2HOQv2FJt80KhVEpoaCLGfIreqfu/view) suggests 2–3 minutes for the technical overview. The team’s current script allocates 55 seconds.

## C4 level 1 · Who uses Veylo?
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

```mermaid
flowchart TB
  A["Administrator<br/>Person"] -->|Staff, hub and audit| V
  D["Hub Dispatcher<br/>Person"] -->|Orders, shifts, guides and reports| V
  R["Delivery Rider<br/>Person"] -->|Attempts, proof and notes| V
  V["Veylo<br/>Last-mile delivery system"]
  V -->|Route preview tiles| M["OpenStreetMap<br/>External tile service"]
  V -->|Trimmed note in live mode| O["OpenRouter<br/>External AI service"]
  classDef core fill:#075854,color:#fff,stroke:#073b38
  classDef ext fill:#fff2d9,color:#51370b,stroke:#ab761e
  classDef person fill:#e5f0fa,color:#183c5a,stroke:#3975a4
  class V core
  class M,O ext
  class A,D,R person
```
[Rendered PNG](assets/pa5-context.png)

**Demo opening.** A Dispatcher plans work for a hub. A Rider records an attempt against an order. A failed attempt can lead to another attempt on the same order. The [reporting metrics](../../../src/lib/reports/metrics.ts) keep those units separate. An Administrator manages access and inspects audit events without inheriting Dispatcher permissions.

**What changed since [PA4](../pa4/Technology-System-Context.md).** The [route preview](../../../src/app/shifts/route-map.tsx) still requests tiles from the browser. The server now has an [F07 adapter](../../../src/lib/guides/adapters/f07-normalizer.ts) for private draft preparation. A Dispatcher decides what reaches Riders. A fixture demonstration cannot establish live provider quality.

<!-- pagebreak -->

## C4 level 2 · Containers and local deployment
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

```mermaid
flowchart TB
  subgraph V["Veylo"]
    B["Browser UI · React and Tailwind<br/>Role-specific workspaces"]
    S["Next.js · Node 24 and TypeScript<br/>Better Auth · Role and hub checks"]
    P[("PostgreSQL 18<br/>Operational data, proof and audit")]
    B -->|HTTP on loopback · session cookie| S
    S -->|Prisma · SQL| P
  end
  B -->|HTTPS · Leaflet| M["OSM tiles"]
  S -->|HTTPS · live notes only| O["OpenRouter · Gemma"]
  classDef app fill:#def2ec,stroke:#14715e,color:#143c32
  classDef ext fill:#fff2d9,stroke:#ab761e,color:#51370b
  class B,S,P app
  class M,O ext
  style V fill:#f5f8fb,stroke:#7b97ab
```
[Rendered PNG](assets/pa5-containers.png)

**Deployment.** One [Next.js application](../../../src/package.json) serves the browser assets and server routes. The API and UI share an origin. The [database schema](../../../src/prisma/schema.prisma) stores proof bytes, raw notes, drafts, publication versions and audit events. [Compose](../../../compose.yaml) defines only PostgreSQL on host port 54339. The [six migrations](../../../src/prisma/migrations) include PA5 storage and integrity checks. The default database differs from the isolated QA database. This view describes local deployment only.

**Live demo.** Follow [DemoSetup.md](https://drive.google.com/drive/folders/13nlZtc6Ch5t0wzz9FfnhuAZjzJJTjrgi) with four browser profiles, `hub-a`, PostgreSQL 18 on loopback port 54329 and Next.js on 3151. Apply the base, PA4, Rider and PA5 seeds in order. Set `VEYLO_GUIDES_STORAGE=prisma` and `VEYLO_F07_MODE=live`. Use synthetic notes only. Trimming and removing control characters cannot remove all personal data. Keep the key private. If the request fails, show the original note and record the failure. Do not substitute a simulated result.

**QA setup.** [Test Report §6.2](../../test/TestReport.md) uses `pa4-a` and `VEYLO_F07_MODE=fixture` with PostgreSQL. That combination tests persistence with simulated inference. Setting guide storage to `fixture` would also replace persistence and its audit writer.

<!-- pagebreak -->

## C4 level 3 · From a raw note to a published guide
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

```mermaid
flowchart TB
  UI["Rider and Dispatcher workspaces"] -->|Session request| H
  subgraph S["Next.js server"]
    H["Guide handlers<br/>Check role and hub"] --> G["Guide service<br/>Note, draft and decision"]
    G -->|Prepare| N["F07 adapter<br/>Sanitize and normalize"]
    N -->|Draft or fallback| G
    G -->|Save or approve| P["Prisma repository<br/>Revision and version checks"]
    P -->|Inside approval transaction| A["Shared audit writer"]
  end
  N -->|Live only| O["OpenRouter"]
  P --> DB[("PostgreSQL")]
  A --> DB
  classDef app fill:#def2ec,stroke:#14715e,color:#143c32
  class H,G,N,P,A app
  style S fill:#f5f8fb,stroke:#7b97ab
  style O fill:#fff2d9,stroke:#ab761e,color:#51370b
```
[Rendered PNG](assets/pa5-components.png)

**Walkthrough.** The [runtime](../../../src/lib/guides/runtime.ts) selects adapters. The [service](../../../src/lib/guides/service.ts) preserves the raw note. The Dispatcher checks uncertain details or drafts manually if preparation fails. The [editor](../../../src/app/dispatch/guides/review-workspace.tsx) pairs fields with the revision that supplied them. After refreshing a newer draft, a title-only save must preserve its guidance and flags.

**Publication.** The [repository](../../../src/lib/guides/adapters/prisma-repository.ts) commits approval, the publication version, the Rider-facing projection and the audit event together. Rejection leaves the published guide unchanged. See the [earlier transaction analysis](PA5-Admin-Guides.md) and [revision regression evidence](../../management/pa5/Dang-PA5-Integration-Handoff.md).

**OpenSpec example.** The [guide specification](../../../openspec/specs/location-guides/spec.md) limits Rider access to published guidance. Trace the rule to the [archived tasks](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/tasks.md) and [UC18 cases](../../test/booyah-50/UC18-cases.md). The Dispatcher decides what to publish. The next-stop recommendation uses [local rules](../../../src/lib/rider/recommendation.ts).

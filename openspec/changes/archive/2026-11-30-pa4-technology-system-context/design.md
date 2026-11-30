## Context

See [proposal.md](proposal.md) for purpose and scope. Planning inspected commit `1962674618e2a3fa300de96a02e8db27cb1130d9` on `docs/booyah-35-tech-stack-context`. The supplied PA4 handout could not be located in the checkout or by filename search under `/home/yelgsef/Learning`; implementation must retain that limitation if the handout remains unavailable.

Observed source evidence:

| Area | Evidence and current interpretation |
| --- | --- |
| Frontend | `src/package.json`, `src/app/orders/workspace.tsx`, `src/app/orders/page.tsx`: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 5.9.3, Tailwind 4.3.5 and CSS modules; F02 screens exist. |
| Backend | `src/app/api/orders/**/route.ts`, `src/lib/orders/`: Next.js Route Handlers in the same application; no separate backend service evidenced. |
| Database | `src/prisma/schema.prisma`, `src/lib/db.ts`, `compose.yaml`: PostgreSQL, Prisma 7.10.1 with PostgreSQL adapter; local Compose declares PostgreSQL 18.7, not proof of a deployed instance. Models include authentication, hubs and orders, but no delivery-attempt/POD/guide models. |
| Authentication | `src/lib/auth/server.ts`, `src/lib/auth/require-f02-dispatcher.ts`: Better Auth 1.7.26, Prisma-backed sessions, email/password, sign-up disabled, eight-hour non-refreshing sessions; only hub-associated DISPATCHER accesses F02. Admin has no implicit Dispatcher permission. |
| Storage | Database persistence exists; CSV files are submitted for parsing/import. No photo/object-storage implementation or selected hosting service is evidenced. A local database volume is not a POD storage solution. |
| Integrations | The current source/dependency scan shows no Leaflet, map tile, AI provider or navigation integration. Constitution describes Leaflet/OSM; Vision describes later maps, note normalization, photo POD and navigation. Describe these as planned and keep unspecified providers unspecified. |
| Product boundary | `docs/requirements/VisionDocument.md`, related use-case specs: three concrete roles; one operating hub with extra hubs as test fixtures; orders and attempts distinct; raw notes, drafts and published guides distinct. |

`src/README.md` still calls order screens future work despite their presence. Root foundation-era statements also predate the business schema. Cite current files for implementation claims and distinguish historical documentation rather than editing these sources in this change.

## Goals / Non-Goals

**Goals:** A compact section B usable as a report fragment, with source revision, technology inventory, context diagram, explanation and reproducible export evidence. Design is included because context-level boundaries and implementation status can otherwise be misrepresented.

**Non-Goals:** Container/component diagrams, infrastructure selection, full product specification, runtime verification claims or final package certification.

## Decisions

### Document and evidence structure

Use `docs/analysis-and-design/Technology-System-Context.md` as the sole editable report source and `.pdf` as its export. Start with `B. Technology Stack and System Context` and actual performer/reviewer/editor attribution immediately after the heading; use pending for human review not performed. Keep revision/status, inventory, Mermaid diagram, explanation and sources together. A separate short `docs/test/pa4-system-context/README.md` holds commands, hashes and inspection results. Avoid a second competing report or generic documentation framework.

Each inventory row covers technology, role in Veylo, implemented/planned status and a relative source reference. Record versions from manifests/lock/config with their meaning: configured version is not runtime or deployment evidence. Cover frontend, backend, database/ORM, authentication, storage and external integrations even when the correct entry is absent or unspecified.

### Context representation

Use Mermaid `flowchart` with explicit C4 types in labels: exactly three `[Person]` actors named Admin, Hub Dispatcher and Delivery Rider, one `[Software System]` Veylo node inside a clear boundary, and only evidenced/planned external software systems outside. Explain Admin as the Administrator/System Administrator name used in the Vision. Do not add Staff User, recipients or internal components as actors. An ordinary Mermaid flowchart with C4 semantics avoids requiring experimental C4 rendering syntax.

Keep Next.js, PostgreSQL, Prisma and Better Auth in the technology inventory/explanation, not as peer external systems or Level 1 components. Describe roles and relationships in business language. Mark planned relationships explicitly in text and with dashed lines; a legend must remain understandable without color. Actual sign-in and Dispatcher order intake are implemented; broader administration and rider operations remain planned at the inspected revision. External map/navigation and AI dependencies may be shown only as planned with source-backed purposes and no invented provider selection; avoid treating an upload mechanism as an external system.

### Export and verification

Retain the Mermaid block in Markdown followed by `[Rendered PNG](assets/system-context.png)` to fit the existing `docs/management/pa3/export-pdf.py` contract. Render that source into the PNG, then invoke the existing exporter on the report. Inspect available local tooling first: planning found `pandoc`, `pdftotext`, `pdfinfo` and `markdown_it`, but no `mmdc` on PATH or `weasyprint` in the default Python environment; historical `/tmp` exporter environments are absent. Reuse any available environment/cache. If required tools are still absent, provision isolated document tools with recorded versions, without changing application dependencies. Do not claim a successful export until it runs.

Keep one small standard-library checker under `docs/test/pa4-system-context/` to catch missing inventory categories, wrong actor count/names in the Mermaid source, broken local links, missing image/PDF and stale recorded source/image/PDF hashes. Use `pdftotext` for expected headings/actor text and inspect every rendered PDF page for clipped labels, legibility and attribution. Record visual inspection separately from automated checks. No application tests or database writes are required by this docs-only change.

## Risks / Trade-offs

- Source drift: record the actual inspected application SHA and source paths; any later integration revision requires a fresh comparison before claiming alignment.
- Planned features mistaken for implementation: status appears in inventory, relationship labels and explanation, not just one disclaimer.
- Missing handout: retain request-derived scope and disclose missing independent assignment verification; do not invent its text.
- Rendering tool availability: verify tools before export and preserve actual versions/commands; no new runtime dependencies.
- Completion confused with acceptance: report remains a review draft until actual review. Documentation checks and local completion do not establish human review or final integrated QA.

## Migration Plan

No application deployment, database migration or compatibility change. Add the report pair, image and verification record, update the docs index, then record actual checks and AI work. A later correction updates Markdown and regenerates dependent outputs together.

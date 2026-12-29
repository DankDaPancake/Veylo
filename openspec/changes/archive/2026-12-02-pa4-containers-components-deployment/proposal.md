# Proposal

## Why

BOOYAH-36 (PA4-T03: Sections C-L2 Containers and D Deployment, reviewer Lý Huỳnh Minh Đăng) and BOOYAH-37 (PA4-T04: Section C-L3 Frontend and Backend Components, reviewer Phạm Công Khánh) require source-accurate English architecture documentation (Markdown, Mermaid diagrams, rendered PNGs, and matching PDFs) complementing BOOYAH-35's Section B (`docs/analysis-and-design/pa4/Technology-System-Context.md`). Because C4 Level 3 diagrams zoom directly into C4 Level 2 containers and Section D maps every Level 2 container 1:1 to logical deployment nodes, planning both deliverables in a single cohesive OpenSpec change prevents container-naming drift and cross-diagram inconsistency.

## What Changes

- **Phase 1 — BOOYAH-36 (Containers & Deployment):** Produce `docs/analysis-and-design/pa4/Containers-and-Deployment.md` and matching `.pdf`, plus `docs/analysis-and-design/pa4/assets/c4-container.png` and `docs/analysis-and-design/pa4/assets/deployment.png`, documenting Veylo's three runtime containers (`Web Application`, `Application Server`, `Relational Database`), their responsibilities/technologies/protocols, and their 1:1 logical deployment node mapping derived from `compose.yaml`, `src/package.json`, `src/next.config.ts`, and `src/README.md`.
- **Phase 2 — BOOYAH-37 (Frontend & Backend Components):** Produce `docs/analysis-and-design/pa4/Frontend-Backend-Components.md` and matching `.pdf`, plus `docs/analysis-and-design/pa4/assets/c4-component-frontend.png` and `docs/analysis-and-design/pa4/assets/c4-component-backend.png`, zooming into `Web Application` (7 browser components) and `Application Server` (9 server components, explicitly including `SSR Route Entry & Data-Loading Pages` inside the server boundary) with each component's responsibility and call/read/write relationships so a reviewer can follow a representative action from UI through application logic to database persistence (BOOYAH-37 AC1–AC2).
- **Phase 3 — Verification & BOOYAH-45 Alignment:** Add lightweight local verification support (`docs/test/pa4-architecture/check.py` and `docs/test/pa4-architecture/README.md`, holding the BOOYAH-37 AC2 representative-action walkthrough and verification evidence rather than an extra PA4 report deliverable), update `docs/README.md` with links to the new deliverables, validate cross-diagram/source consistency and PDF legibility, and reconcile the inspected commit SHA against the verified BOOYAH-45 commit (truthfully recording pending status if final BOOYAH-45 sign-off has not yet completed).
- **Phase 4 — Review Corrections & Re-Verification:** Address C4 runtime-boundary, DAL-vs-service transaction ownership, source API-label accuracy, Frontend role-access separation, nested deployment-node containment/wording, AC2 walkthrough placement, and diagram simplification findings across the existing reports, verification records, and PDF exports without expanding task scope.
- **In-scope:** Documentation of the actual implemented architecture at the inspected source revision (`2f0f688` on `docs/booyah-36-37-architecture`, or an updated verified BOOYAH-45 revision if merged), transparent implemented-vs-planned separation (noting that F05 next-stop recommendations are implemented at `2f0f688` whereas BOOYAH-35 Section B was audited earlier at `668292e`), immediate `Performed by / Reviewed by / Edited by` attribution lines after every report heading, and reproducible local document verification.
- **Out-of-scope:** Application source code edits, functional requirement changes, database schema/migration changes, refactoring parallel Rider UIs (`/rider/shift` vs `/rider/**`) or consolidating the three auth guard modules in code, standalone multi-flow E2E sections or standalone walkthrough sections inside Section C deliverables, modifying shared repository PDF exporter `docs/tools/export-pdf.py`, selecting cloud hosting/AI provider/navigation apps, modifying BOOYAH-35's `docs/analysis-and-design/pa4/Technology-System-Context.md` or `openspec/specs/pa4-architecture-documentation/spec.md`, Jira updates, PR submission, or fabricating human review / BOOYAH-45 QA acceptance.

## Capabilities

### New Capabilities

- `pa4-containers-components-deployment`: Verifiable documentation contract for PA4 Section C (C4 Level 2 Container Diagram, C4 Level 3 Frontend and Backend Component Diagrams) and Section D (Deployment Diagram), complementing `pa4-architecture-documentation` (Section B) without duplicating its technology-inventory or C4 Level 1 requirements.

### Modified Capabilities

None. Existing application capability specifications and `pa4-architecture-documentation` remain unchanged.

## Impact

- **Planned documentation deliverables:** `docs/analysis-and-design/Containers-and-Deployment.{md,pdf}`, `docs/analysis-and-design/Frontend-Backend-Components.{md,pdf}`, four rendered PNGs under `docs/analysis-and-design/assets/`, `docs/test/pa4-architecture/{README.md,check.py}`, `docs/README.md`, and append-only AI usage log updates in `docs/ai-log/PA4/thepenguinguy123.md`.
- **Tooling & code impact:** Reuses the repository's existing PDF exporter (`docs/tools/export-pdf.py`); zero production code, dependency, lockfile, or database schema changes.
- **External dependencies:** Final confirmation against the BOOYAH-45 verified commit SHA and independent human peer reviews by Lý Huỳnh Minh Đăng (BOOYAH-36) and Phạm Công Khánh (BOOYAH-37) remain external acceptance gates.

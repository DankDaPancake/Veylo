# pa4-containers-components-deployment Specification

## Purpose

Provide a verifiable PA4 documentation contract for Veylo's C4 Level 2 containers, logical deployment mapping, and C4 Level 3 frontend and backend components, complementing Section B with source-accurate Mermaid diagrams and matching PDFs.

## Requirements

### Requirement: C4 Level 2 container architecture fidelity

The documentation SHALL include an editable Mermaid C4 Level 2 container diagram and container descriptions covering responsibilities, technologies, and communication protocols for Veylo's containers, consistent with BOOYAH-35 actors, external systems, and current source code.

#### Scenario: Reviewer checks container inventory and protocols

- **WHEN** a reviewer inspects the C4 Level 2 section and diagram
- **THEN** each container states its responsibility, services, technology/framework, and inter-container or external communication protocols
- **AND** no unimplemented microservices, external object storage, or unselected providers are depicted as active containers

#### Scenario: Reviewer checks implemented versus planned scope

- **WHEN** a reader compares the container diagram against the inspected revision
- **THEN** implemented F02, F03, F04, and F05 capabilities and active OpenStreetMap tile requests are distinguished from planned F01 administration, F06–F08 workflows, and planned AI or navigation integrations

### Requirement: Deployment diagram and 1:1 container-to-node mapping

The documentation SHALL include an editable Mermaid deployment diagram nesting each C4 Level 2 container 1:1 inside its logical deployment node for local execution, stating local loopback and viewport boundaries, configured versus verified database status, build-only settings, and inter-node protocols.

#### Scenario: Reviewer verifies container-to-node coverage

- **WHEN** a reviewer cross-checks Section C containers against Section D deployment nodes
- **THEN** every Level 2 container is visibly hosted inside its logical node with no orphan containers or unmapped nodes
- **AND** each node description states local loopback (`127.0.0.1`), browser mobile-viewport emulation (`360×800`), hosted container, and inter-node protocols

#### Scenario: Reviewer traces startup configuration

- **WHEN** a reviewer compares the deployment description with repository startup files
- **THEN** local server origin, configured `compose.yaml` settings (noting Compose execution unverified) versus verified local PostgreSQL 18 UTC (`veylo_demo`), and Next.js build-only settings (`experimental.cpus: 1` not presented as hardware/runtime CPU limits) match repository files

### Requirement: C4 Level 3 frontend and backend component diagrams

The documentation SHALL include separate editable Mermaid C4 Level 3 frontend and backend component diagrams with accurate browser versus server runtime boundaries, distinct Admin/Dispatcher/Rider role access, accurate DAL versus service transaction ownership, exact source-verified API labels, parallel Rider surfaces, and grouped authorization.

#### Scenario: Reviewer inspects Frontend Level 3 components

- **WHEN** a reviewer inspects the Frontend Component diagram and table
- **THEN** `Web Application` contains only browser-executed components communicating with a single `Application Server` box and `OSM Tile Service`
- **AND** `Admin` (sign-in only), `Hub Dispatcher`, and `Delivery Rider` actors are distinct, exact client API/navigation targets match `src/`, and the parallel Rider list-viewing overlap is disclosed

#### Scenario: Reviewer inspects Backend Level 3 components

- **WHEN** a reviewer inspects the Backend Component diagram and table
- **THEN** `SSR Route Entry & Data-Loading Pages` executes inside `Application Server`, grouped `Authentication & Authorization` guards are shown, and `/api/rider/stops/[stopId]` maps to Shift Planning (F03)
- **AND** `Data Access Layer` owns Prisma client/pooling while domain services own `$transaction`, `SAVEPOINT`, and `FOR UPDATE` row locking

### Requirement: Representative action path verifiability

The Frontend and Backend Level 3 diagrams and component tables SHALL preserve consistent route, service, and table relationships so one representative UI-to-logic-to-DB action can be verified and recorded in the local verification record without adding a separate walkthrough section to the Section C report.

#### Scenario: Reviewer traces one representative action across both Level 3 diagrams

- **WHEN** a reviewer verifies a representative user action recorded in `docs/test/pa4-architecture/README.md` against both Level 3 diagrams and `src/`
- **THEN** every hop matches the call, read, and write relationships in both Level 3 diagrams and component tables with no broken links or mismatched names

### Requirement: Cross-diagram consistency, Markdown/PDF export, and truthful verification

The deliverables SHALL be English UTF-8 Markdown with rendered PNGs and visually inspected A4 PDFs, immediate heading attribution, consistent container names across all diagrams, an automated checker, and truthful commit/BOOYAH-45 reconciliation without fabricated review.

#### Scenario: Deliverables and exports are verified locally

- **WHEN** Markdown or Mermaid sources are prepared for review
- **THEN** rendered PNGs and A4 PDFs are generated and visually inspected with no clipped content
- **AND** `Performed by / Reviewed by / Edited by` attribution appears immediately after every report heading, local links resolve, and the automated checker passes with matching SHA-256 records

#### Scenario: Source revision and review status are audited

- **WHEN** the documentation is checked against BOOYAH-45 and peer review status
- **THEN** the exact inspected commit SHA is recorded and any pending human review or pending BOOYAH-45 re-verification is disclosed honestly without fabricated approval

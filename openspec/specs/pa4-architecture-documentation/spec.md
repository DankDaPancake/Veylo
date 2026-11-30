# pa4-architecture-documentation Specification

## Purpose

Provide a source-traceable PA4 technology inventory and C4 Level 1 system-context report whose readable export preserves implementation status and review provenance.

## Requirements

### Requirement: Evidence-based technology inventory

The documentation SHALL cover frontend, backend, database/ORM, authentication, storage and external integrations, with source references and explicit implemented or planned/absent status. It SHALL identify the inspected application revision and distinguish configured versions from verified runtime/deployment facts. It SHALL NOT introduce product requirements, schema changes or provider/hosting selections.

#### Scenario: Reader checks technology status

- **WHEN** a reader inspects any inventory entry
- **THEN** its function, implementation status and evidence are visible
- **AND** a proposed integration or unevidenced storage provider is not presented as deployed or implemented

### Requirement: C4 Level 1 scope and role fidelity

The documentation SHALL include editable Mermaid context source and rendering, and explain Veylo's boundary, users, and external systems. It SHALL show exactly three human actors: Admin, Hub Dispatcher, and Delivery Rider; explain Admin's correspondence to Administrator in the Vision and their distinct permissions. Internal frontend, backend, database, and authentication components SHALL NOT appear as external systems. Planned interactions SHALL be marked without relying on color.

#### Scenario: Reviewer reads the context diagram

- **WHEN** the diagram and explanation are inspected
- **THEN** one Veylo software system, exactly three human roles and any source-backed external systems are distinguishable
- **AND** planned operations are visibly separated from implemented interactions without implying Admin can dispatch orders

### Requirement: Matching English report and PDF

The report SHALL be English UTF-8 Markdown with a matching PDF, accessible from the documentation index. Actual performer/reviewer/editor attribution SHALL follow report section headings, with unknown or unperformed human review marked pending. The PDF SHALL render the same diagram and inventory as its source with readable text and no clipped content. Export provenance SHALL identify source, image and PDF hashes and actual commands/results.

#### Scenario: Report is prepared for review

- **WHEN** Markdown or its diagram changes
- **THEN** the image and PDF are regenerated as needed, local links and content checks pass, and every PDF page is visually inspected
- **AND** the evidence identifies the exact checked files without fabricating review

### Requirement: Bounded completion and truthful evidence

The documentation SHALL distinguish local document verification from human acceptance and future integration checks. Unavailable assignment evidence or later source revisions SHALL be disclosed as evidence limitations without fabricated results. Existing order/attempt and note/draft/publication distinctions and excluded product scope SHALL remain intact.

#### Scenario: Later integrated code is unavailable

- **WHEN** the report is complete against an inspected revision but a later integrated revision has not been supplied or verified
- **THEN** the report identifies only its actual source revision and review status
- **AND** local completion does not claim future QA, human approval or final submission acceptance

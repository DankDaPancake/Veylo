## Why

BOOYAH-35 needs a reviewable PA4 section B describing Veylo's actual technologies and C4 Level 1 context. Existing foundation-era prose does not fully reflect the implemented authentication and F02 order intake, while planned map, AI and photo capabilities must not appear implemented.

## What Changes

- Produce an English Markdown technology inventory and system-context explanation with a matching PDF under `docs/analysis-and-design/`.
- Include editable Mermaid source, its rendered image, source revision evidence, and explicit implemented/planned status.
- Link the deliverable from the documentation index and retain concise export/verification evidence.
- In scope: documentation of existing implementation and already described product boundaries, honest draft/review attribution, and reproducible document checks.
- Out of scope: application changes, product requirements, database changes, new stack/provider/hosting selections, deployment, C4 Level 2 design, Jira acceptance and future integrated QA.

## Capabilities

### New Capabilities

- `pa4-architecture-documentation`: A verifiable documentation deliverable contract for the technology inventory, system context and matching export; no application behavior is introduced.

### Modified Capabilities

None. Existing application capability specs remain unchanged.

## Impact

Expected outputs: `docs/analysis-and-design/pa4/Technology-System-Context.md`, matching `.pdf`, `docs/analysis-and-design/pa4/assets/system-context.png`, `docs/test/pa4-system-context/README.md` and one small document checker, plus documentation-index and factual PA4 AI-log updates. Reuse the existing PDF exporter; no production dependency or schema changes.

The request supplies a review-ready target of 6 December 2026 at 16:00 ICT and submission deadline of 7 December 2026 at 15:30 ICT. The local PA4 handout was not found during planning; these are request-supplied constraints, not independently verified assignment quotations. Completion of this bounded documentation change does not certify the final PA4 package or human approval.

# Project Documentation

The folders below group editable documents by purpose. Phase folders keep assignment-specific records separate; use the PA5 links for the final product.

| Folder | Contents |
| --- | --- |
| `requirements/` | Vision and requirements, including historical PA1 sources |
| `analysis-and-design/use-cases/` | Use-case specifications, prototypes and fixtures |
| `analysis-and-design/pa4/`, `analysis-and-design/pa5/` | Architecture reports and their local image assets |
| `management/pa3/`, `management/pa4/`, `management/pa5/` | Phase-specific changes, reports and handoffs |
| `management/pa5/plans/` | Supporting implementation plans; not final submitted reports |
| `test/` | QA reports, verification evidence and stable shared fixtures |
| `ai-log/` | Historical AI usage records |
| `tools/` | Shared documentation tooling, including `export-pdf.py` |

The PA3 and PA4 change ledgers are distinct records under their respective `management/` phase folders.

## PA5 demo and submission review

- [Final product and use cases](management/pa5/PA5-Product.md) · [PDF](management/pa5/PA5-Product.pdf). Use these workflows and the PA5 architecture for current behavior. Earlier implementation labels describe the builds reviewed in those assignments.
- [Reflective Report](management/pa5/ReflectiveReport.md) · [PDF](management/pa5/ReflectiveReport.pdf) and [AI Usage Report](management/pa5/AIUsageReport.md) · [PDF](management/pa5/AIUsageReport.pdf).
- [Test Report](test/TestReport.md) · [PDF](test/TestReport.pdf) · [workbook](test/TestReport.xlsx).
- [Technical overview and C4 diagrams](analysis-and-design/pa5/PA5-Architecture.md) · [PDF](analysis-and-design/pa5/PA5-Architecture.pdf) for the demo.
- [PA1–PA5 document review](management/pa5/PA5-Inventory.md) · [PDF](management/pa5/PA5-Inventory.pdf) · [file inventory](management/pa5/PA5-Inventory.csv) for packaging.
- [Test Plan](test/TestPlan.md) · [PDF](test/TestPlan.pdf) and [Test Cases](test/TestCases.md) · [PDF](test/TestCases.pdf) · [workbook](test/TestCases.xlsx).
- [AI usage log index](ai-log/README.md) for existing records by assignment.

Course project: **Veylo (Group 09)**.

## PA1 reference materials

- [Project proposal](requirements/project-proposal.md): existing scope text under the Veylo name; review and attribution remain pending.
- [Existing-app survey](requirements/existing-app-survey.md): add the team's actual two-app report, screenshots, and comparison.
- [Team contract](management/team-contract.md): fill in and acknowledge actual agreements.
- [Tools and process](management/tools-and-process.md): verified repository setup and blank fields for other tools/evidence.
- [Weekly report](management/weekly-report.md): blank planning, two Scrum meetings, and review/retrospective sections.
- [AI usage declaration](management/ai-usage.md): complete the team declaration using the actual [PA1 AI log](ai-log/PA1/AI_LOG.md).
- [Submission checklist](management/submission-checklist.md): remaining checks and packaging.

## PA1 submission guidance

Use English Markdown and actual performer/reviewer/editor attribution immediately after report section headings. Add real screenshots with captions beside the relevant report or in an evidence subfolder, and link them using relative paths. Export matching PDFs only after review, rendering Mermaid where appropriate. No final PDFs or invented evidence are supplied by these templates.

Original course handouts, broader research, obsolete exports, and older setup notes stay local and ignored. Published documents do not require those ignored paths. Later assignments have their own design and verification records below.

## PA3 application foundation

- [Application setup and verification](../src/README.md)
- [Actual AI log for Kiệt](ai-log/PA3/kiettheis0702.md)

## PA3 revised planning

- [Project Plan v2.0-review](management/ProjectPlan.md) and [PDF](management/ProjectPlan.pdf)
- [Section A Changes handoff and review evidence](management/pa3/ProjectPlan-Changes.md)

## PA3 detailed vision

- [Vision Document (PA3 baseline integrated BOOYAH-26 + BOOYAH-27; PA4 Workflow 1 consistency update)](requirements/VisionDocument.md) and [PDF](requirements/VisionDocument.pdf)
- [Vision sections 2–4 (BOOYAH-27)](requirements/Vision-Sections-2-4.md) and [PDF](requirements/Vision-Sections-2-4.pdf)

## Use-case model and specifications

The PA3 package remains the historical baseline. The Use-Case Model, F02, F03/F05, and F04/F08 Markdown/PDF pairs below contain the BOOYAH-34 PA4 Section A revision; F01 and F06/F07 retain their PA3 scope. The requester confirmed Hải's approval of the PA4 documentation review on 3 December 2026.

- Use-Case Model (BOOYAH-24; PA4 revision BOOYAH-34): [Markdown](analysis-and-design/use-cases/UseCaseModel.md), [PDF](analysis-and-design/use-cases/UseCaseModel.pdf)
- F01 Access and Administration (UC01–UC04): [Markdown](analysis-and-design/use-cases/UC-F01-Access.md), [PDF](analysis-and-design/use-cases/UC-F01-Access.pdf), [source and verification](test/f01-deliverables/README.md). Includes 18 original screens and one authorized supplementary result screen; reviewed by Group 09 (21 November 2026).
- F02 Order Intake (UC05–UC08): [Markdown](analysis-and-design/use-cases/UC-F02-Orders.md), [PDF](analysis-and-design/use-cases/UC-F02-Orders.pdf)
- F03 & F05 Shift Planning and Next-Order Recommendation (UC09–UC10, UC14): [Markdown](analysis-and-design/use-cases/UC-F03-F05-Shifts.md), [PDF](analysis-and-design/use-cases/UC-F03-F05-Shifts.pdf)
- F04 & F08 Delivery Execution and Reporting (UC11–UC13, UC19): [Markdown](analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md), [PDF](analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.pdf)
- F06 & F07 Location Guides and AI Normalization (UC15–UC16, UC18): [Markdown](analysis-and-design/use-cases/UC-F06-F07-Guides.md), [PDF](analysis-and-design/use-cases/UC-F06-F07-Guides.pdf)

### PA4 Section A — BOOYAH-34

- Single PA4 change ledger: [Markdown](management/pa4/Changes.md), [PDF](management/pa4/Changes.pdf)
- [Use-case source and QA handoff](test/booyah-34/README.md)
- The PA3 [shared change ledger](management/pa3/Changes.md) and [PDF](management/pa3/Changes.pdf) remain unchanged; include `docs/management/pa4/Changes.md` as the one PA4 change ledger.

## PA4 technology and system context

- [Technology Stack and System Context](analysis-and-design/pa4/Technology-System-Context.md), [PDF](analysis-and-design/pa4/Technology-System-Context.pdf), [verification record](test/pa4-system-context/README.md)

## PA4 containers, components and deployment

- [Containers and Deployment (BOOYAH-36)](analysis-and-design/pa4/Containers-and-Deployment.md), [PDF](analysis-and-design/pa4/Containers-and-Deployment.pdf)
- [Frontend and Backend Components (BOOYAH-37)](analysis-and-design/pa4/Frontend-Backend-Components.md), [PDF](analysis-and-design/pa4/Frontend-Backend-Components.pdf)
- [PA4 architecture verification record](test/pa4-architecture/README.md)

## PA3 shared change record

- Canonical A/B ledger: [Changes.md](management/pa3/Changes.md), [Changes.pdf](management/pa3/Changes.pdf), [source mapping and verification](test/pa3-shared-changes/README.md). Integrates BOOYAH-23/26/27; reviewed by Group 09 (21 November 2026).

## PA5 standalone note normalization — BOOYAH-50

- [Adapter and evaluation handoff](test/booyah-50/README.md)
- [Local runtime and timeout evidence](test/booyah-50/runtime.md)
- [UC18 case sheet](test/booyah-50/UC18-cases.md)
- [Sanitized Gemma evidence](test/booyah-50/evidence/Gemma-UC18.md), [PDF](test/booyah-50/evidence/Gemma-UC18.pdf) and [attempts](test/booyah-50/evidence/gemma-cases.csv)

The standalone evaluation isolates draft preparation. The [integrated runtime](../src/lib/guides/runtime.ts) also connects F06 to F07 for Dispatcher review. Evaluation and human/integrated acceptance status are recorded in the linked handoff.

## PA5 architecture and contribution evidence

- [Admin, audit and location guide integration](analysis-and-design/pa5/PA5-Admin-Guides.md) and [PDF](analysis-and-design/pa5/PA5-Admin-Guides.pdf)

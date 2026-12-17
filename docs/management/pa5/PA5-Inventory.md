# PA1–PA5 document review
Performed by: AI-assisted preparation for Nguyễn Thành Trung (inventory and source comparison). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**BOOYAH-56 · 17 December 2026 · Package selection for Group 09.** This review uses [c60178d](https://github.com/DankDaPancake/Veylo/commit/c60178d635a74943a2f6815ecdd898269a001fa1) plus the accompanying documentation. The [course handout](https://drive.google.com/file/d/1g50g2HOQv2FJt80KhVEpoaCLGfIreqfu/view) requires consistent final documents, editable sources, PDFs, diagrams and attribution. The [QA report](../../test/TestReport.md) identifies this revision as the tested build. Final package review remains open.

## What belongs in the final package?
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

The [file inventory](PA5-Inventory.csv) lists Markdown paths under `docs/` outside the separate [AI records](../../ai-log/README.md). The selection column distinguishes current reports, earlier editions, supporting files and drafts. A blank PDF column means no same-name PDF was found. Use the following selection notes before copying files.

- **PA1** · [Proposal](../../requirements/project-proposal.md), [survey](../../requirements/existing-app-survey.md), [contract](../team-contract.md), [tools](../tools-and-process.md), [weekly report](../weekly-report.md) and [declaration](../ai-usage.md) include draft or incomplete records. Use the [PA1 submission](https://drive.google.com/drive/folders/1I3iQga2d503Nggv6QFQfGcifMl7265mQ) for the combined Markdown, PDF and images. Check the extracted package against the [checklist](../submission-checklist.md).
- **PA2** · The [constitution](../../../constitution.md), [OpenSpec tree](../../../openspec/) and [setup guide](../../../src/README.md) show the working layout. The [PA2 submission](https://drive.google.com/drive/folders/1flu_loc0ATiPj7oRhw8MlcA1GVJsOQph) includes a separate AI Usage Report with five dated member entries. Verify training evidence and source layout against that bundle.
- **PA3** · Keep all parts of the [split submission](https://drive.google.com/drive/folders/1-PWl54Oq0zSHDE_mBXKfKdL9gEprxkgv) together for extraction. Start with [Changes](../pa3/Changes.md), [Project Plan](../ProjectPlan.md), [integrated Vision](../../requirements/VisionDocument.md), [use-case model](../../analysis-and-design/use-cases/UseCaseModel.md) and [F02 verification](../../test/PA3-F02-verification.md). Preserve the section draft and integration candidate as supporting history.
- **PA4** · Check the [submitted reports](https://drive.google.com/drive/folders/1dZ0HRUZPxvNHG6b2WgAURcIuixCp9-Ru) alongside the distinct [PA4 ledger](../pa4/Changes.md), [context](../../analysis-and-design/pa4/Technology-System-Context.md), [deployment](../../analysis-and-design/pa4/Containers-and-Deployment.md) and [components](../../analysis-and-design/pa4/Frontend-Backend-Components.md). Include the five baseline feature specifications listed on the next page with their prototype and image paths intact.
- **PA5** · Use the [C4 overview](../../analysis-and-design/pa5/PA5-Architecture.md), [transaction analysis](../../analysis-and-design/pa5/PA5-Admin-Guides.md), [Test Plan](../../test/TestPlan.md), [Test Cases](../../test/TestCases.md), [workbook](../../test/TestCases.xlsx) and [UC18 evidence](../../test/booyah-50/evidence/Gemma-UC18.md). Include the [Test Report](../../test/TestReport.md) and [workbook](../../test/TestReport.xlsx).

<!-- pagebreak -->

## What must match the demo build?
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

Use [Final product and use cases](PA5-Product.md) for the release status, both Vision workflows and all 18 active use cases. Use [PA5 architecture](../../analysis-and-design/pa5/PA5-Architecture.md) for C4 and deployment. Package these updates alongside the original editions. Earlier implementation labels and reviews apply to the builds identified in those editions.

| Earlier document | PA5 interpretation |
| --- | --- |
| [Plan](../ProjectPlan.md) and [Vision](../../requirements/VisionDocument.md) | The December targets are planning dates. QA ran on 16 December. Workflow 1 allows independent reporting. In Workflow 2 the Dispatcher initiates preparation after note storage. |
| [F01](../../analysis-and-design/use-cases/UC-F01-Access.md) and [F02](../../analysis-and-design/use-cases/UC-F02-Orders.md) | Account, hub and audit screens are available. Administrator access does not confer Dispatcher privileges. Order intake is hub-scoped. |
| [F03 and F05](../../analysis-and-design/use-cases/UC-F03-F05-Shifts.md) | Published shifts feed Rider views. The [recommendation](../../../src/lib/rider/recommendation.ts) uses local rules. |
| [F04 and F08](../../analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md) | UC19 is implemented. The [report](../../../src/app/dispatch/reports/) distinguishes attempts from orders, including retries. |
| [F06 and F07](../../analysis-and-design/use-cases/UC-F06-F07-Guides.md) | Search, preparation and review are available. N10 failed on A-18. Retain B006 in the [QA report](../../test/TestReport.md). |

## Demo and package handoff
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Hải · [demo script v2](https://drive.google.com/drive/folders/13nlZtc6Ch5t0wzz9FfnhuAZjzJJTjrgi).** For Scene 11 (08:45–09:40), use [Level 2](../../analysis-and-design/pa5/assets/pa5-containers.png) and keep [Level 3](../../analysis-and-design/pa5/assets/pa5-components.png) available. Both demo and QA target `c60178d`. Demo uses live F07 on `hub-a`. QA uses fixture inference on `pa4-a`. Record the actual rehearsal SHA and outcome separately.
- **Reports.** Include [ReflectiveReport](ReflectiveReport.md) and [AIUsageReport](AIUsageReport.md) with both PDFs from `docs/management/pa5/`. Both pairs entered `dev` in [f66fbf1](https://github.com/DankDaPancake/Veylo/commit/f66fbf1da58d8db79e21e9f0bb64d9bfdd97244f).
- **Khánh · [package](https://thaikiet291006.atlassian.net/browse/BOOYAH-57).** Copy the reviewed BOOYAH-56 tree with both PA5 asset folders and the CSV. Keep earlier submissions in separate phase folders. Preserve relative assets, source, OpenSpec artifacts and the Git history export. Exclude secrets, dependencies and build products. Verify the extracted package against the QA revision.

<!-- pagebreak -->

## Submission files outside the repository inventory
Performed by: AI-assisted preparation (submission comparison). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

The [group Drive](https://drive.google.com/drive/folders/1jSer0BK3M2-ofS_o5U4_HK09Xwkscr2u) holds the historical submissions. Keep each listed report with its matching Markdown and PDF. The paths below are relative to the original submission roots. Preserve the directories to avoid overwriting reports with identical names.

| Submission | Files and version guidance |
| --- | --- |
| [PA1](https://drive.google.com/drive/folders/1I3iQga2d503Nggv6QFQfGcifMl7265mQ) | `PA1-Group09.md`, `PA1-Group09.pdf` and `images/`. Keep the combined submission together. |
| [PA2](https://drive.google.com/drive/folders/1flu_loc0ATiPj7oRhw8MlcA1GVJsOQph) | Report pairs for `ProjectPlan`, `VisionDocument`, `constitution`, `AIUsageReport`, `WeeklyReports`, `OpenSpec_Training_Log` and `SpecKit_Training_Log`. Retain the original Jira image and Git export. Use the later integrated Plan and Vision for current behavior. |
| [PA3](https://drive.google.com/drive/folders/1-PWl54Oq0zSHDE_mBXKfKdL9gEprxkgv) | The archive index lists `PA3-Group09/docs/reports/AIUsageReport` and `WeeklyReports` pairs with `jira-1.png` and `jira-2.png`. Extract from the complete set of 16 numbered volumes and the final ZIP. |
| [PA4](https://drive.google.com/drive/folders/1dZ0HRUZPxvNHG6b2WgAURcIuixCp9-Ru) | `docs/reports/AIUsageReport` and `WeeklyReports` pairs with `jira-pa4-progress.png`. Use the PA5 technical overview for the current OpenRouter and persistence paths. |

**Release comparison.** The QA evidence landed in [4322ba2](https://github.com/DankDaPancake/Veylo/commit/4322ba2019e6324ae07b2a64b35e9d9639ddcc84). Its `src/` tree matches the tested revision. Recheck the final package revision and distinguish setup documentation edits from runtime changes.

**Review boundary.** This list identifies the historical files. Automated checks cover repository files. They do not certify external archives or human review. Verify extracted assets, diagrams, report credits and the final file selection before submission.

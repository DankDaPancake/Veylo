# Sprint 5 AI usage report
Performed by: AI-assisted preparation for Nguyễn Thành Trung. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**Group 09 · Veylo · PA5 Section D · Sprints 1–5 · 17 December 2026**

## Team declaration
Performed by: Group 09 (member accounts). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

All five members used AI during the project. In PA1, Codex helped review the [proposal, team contract and sprint records](https://drive.google.com/file/d/1bxKeE8WFbdfWnU4mGyEXN_j9uFidyIKv/view). In PA2, we used ChatGPT GPT-5 for the Project Plan, Vision, setup checklist and weekly reports. From PA3 to PA5, we checked generated designs, code and tests against OpenSpec and the running application.

The table counts dated headings in each member’s files. A single task can have several entries.

| Member | Entries | Primary AI-assisted scope | Human decisions and validation |
| --- | ---: | --- | --- |
| Thái Kiệt | 14 | Application setup, delivery and reporting | Approved the foundation design and reviewed shift planning. |
| Lý Huỳnh Minh Đăng | 113 | Authentication, storage and administration | Chose the password hashing approach and verified data durability. |
| Phạm Công Khánh | 41 | Order intake, shifts and guide review | Checked business rules and preserved the original Rider note. |
| Trần Lê Hải | 70 | Prototypes, architecture and testing | Checked navigation and reconciled cases with actual behavior. |
| Nguyễn Thành Trung | 101 | Project planning, recommendations and AI drafts | Checked the design against OpenSpec and evaluated draft accuracy. |

## 1. Thái Kiệt (`kiettheis0702`) — Delivery and reporting
Performed by: Thái Kiệt (project work). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Date range** · 6 November–12 December 2026
- **Tool and model** · ChatGPT GPT-5 and OpenAI Codex
- **Scope** · Sprint reporting, application setup, delivery attempts and shift reports.
- **Representative request** · Correct an empty Rider row and restore lost report filters.
- **AI-generated content** · Report queries, calculation tests and browser checks.
- **Human validation** · Kiệt approved the delivery workflow and isolated database checks. Khánh reported issues with the Rider row and filters.
- **Source and limitations** · [Reporting tests](../../test/PA5-F08-verification.md) and [PA5 log](../../ai-log/PA5/kiettheis0702.md). The exact Codex version for the retest was unrecorded.

<!-- pagebreak -->

## 2. Lý Huỳnh Minh Đăng (`DankDaPancake`) — Storage and administration
Performed by: Lý Huỳnh Minh Đăng (project work). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Date range** · 25 October–16 December 2026
- **Tool and model** · ChatGPT GPT-5, Codex, Gemini 4 Neon and OpenCode (GPT-6.2 Sol and GPT-6.3 Astra)
- **Scope** · Feature requirements, authentication, shared storage and audit history.
- **Representative request** · Add pagination to the audit view without changing access rules.
- **AI-generated content** · A 100-row page limit, navigation controls and tests for invalid requests.
- **Human validation** · Đăng compared clean installation with a PA4 upgrade. The integration tests covered restart persistence and rollback after an audit failure.
- **Source and limitations** · [Storage verification](../../test/pa5-fixtures/PA5-storage-verification.md) and [PA5 log](../../ai-log/PA5/DankDaPancake.md). The 14 December entry at 23:14 ICT identifies Astra’s review as automated.

## 3. Phạm Công Khánh (`Cee-Ka`) — Orders, shifts and guides
Performed by: Phạm Công Khánh (project work). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Date range** · 2 November–16 December 2026
- **Tool and model** · ChatGPT GPT-5, Codex GPT-6 and Antigravity Gemini 4 Neon
- **Scope** · Framework setup, order import, shift planning and guide review.
- **Representative request** · Restore the correct guide after sign-in and support older guide links.
- **AI-generated content** · Guide ID validation, redirect handling and regression tests.
- **Human validation** · Khánh checked the workflow against the business rules and kept the raw note visible so Dispatchers could compare it with the proposed text before publication.
- **Source and limitations** · [PA5 log](../../ai-log/PA5/Cee-Ka.md). The browser check used simulated AI responses.

## 4. Trần Lê Hải (`thepenguinguy123`) — Design and testing
Performed by: Trần Lê Hải (project work). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Date range** · 4 November–16 December 2026
- **Tool and model** · ChatGPT GPT-5, Codex GPT-6 and Antigravity Gemini 4 Neon
- **Scope** · Vision, use cases, prototypes, architecture diagrams and functional testing.
- **Representative request** · Create editable order intake screens and check their navigation.
- **AI-generated content** · Figma frames, exported screens and test scenarios.
- **Human validation** · Hải checked 255 prototype interactions, reviewed the team’s cases against the specifications and worked with feature owners to correct defects.
- **Source and limitations** · [Prototype record](../../ai-log/PA3/thepenguinguy123.md) and [Test Report](../../test/TestReport.md). The latter distinguishes new execution from reused evidence.

<!-- pagebreak -->

## 5. Nguyễn Thành Trung (`Yelgsef`) — Planning and AI evaluation
Performed by: Nguyễn Thành Trung (project work). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Date range** · 5 November–17 December 2026
- **Tool and model** · ChatGPT GPT-5, Codex GPT-6 and Antigravity Gemini 4 Neon
- **Scope** · Project Plan, system context, next-stop recommendations and Rider note normalization.
- **Representative request** · Check whether the AI draft feature met its evaluation criteria.
- **AI-generated content** · OpenSpec drafts, the normalization adapter and evaluation scripts.
- **Human validation** · Trung checked AI output against OpenSpec and approved the scoring criteria. In case A-18, the model classified a glass door condition under the wrong field. The revised accuracy check failed because it permits no unsupported facts.
- **Source and limitations** · [PA5 log](../../ai-log/PA5/Yelgsef.md) and [evaluation results](../../test/booyah-50/evidence/Gemma-UC18.md). The [Test Report](../../test/TestReport.md) lists B006 separately from the 94 passing functional cases.

## 6. Historical and unassigned records
Performed by: AI-assisted preparation (record consolidation). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

- **Date range** · 21 October–21 November 2026
- **Tool and model** · Codex GPT-6.1 Sol, GPT-6 and Luna review agents
- **Scope** · Initial setup, order intake verification and OpenSpec archival.
- **Representative requests** · Plan the repository layout and check CSV import against the prototype.
- **AI-generated content** · Setup plan, import preview changes and regression evidence.
- **Human validation** · The PA3 requester confirmed the closure checks and authorized publication.
- **Source and limitations** · The [PA1 history](../../ai-log/PA1/AI_LOG.md) includes cross-references. The [45 unassigned PA3 entries](../../ai-log/PA3/unassigned.md) lack a verified requester handle.

## 7. Detailed usage log inventory
Performed by: AI-assisted preparation (record consolidation). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

| Records | Entries | Dates in 2026 | Work covered |
| --- | ---: | --- | --- |
| [PA1](../../ai-log/PA1/AI_LOG.md) | 17 | 21 Oct–17 Nov | Setup, proposal and sprint review |
| [PA2](../../ai-log/PA2/DankDaPancake.md) | 3 | 25 Oct | Governance and record organization |
| [PA3](../../ai-log/README.md) | 167 | 17–21 Nov | Requirements, prototypes and order intake |
| [PA4](https://drive.google.com/file/d/1kXdJh_ZCblzRja_UATKxl6sW0b6rorm9/view) | 61 | 25 Nov–3 Dec | Architecture and delivery workflows |
| [PA5](../../ai-log/README.md) | 153 | 11–16 Dec | Integration, AI evaluation and testing |
| **Total** | **401** | **21 Oct–16 Dec** | **Dated entries across 18 files** |

The counts include cross-references and do not measure unique AI sessions. The [PA2 report](https://drive.google.com/file/d/1zZ6atpNsJEFPGGvhRLSVepu5LybVkZ9x/view) also records all five members’ prompts and session times for 2–6 November. Those sessions are outside the PA2 log count.

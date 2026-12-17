# Veylo · Final product and use cases
Performed by: AI-assisted preparation for Nguyễn Thành Trung. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**Group 09 · 17 December 2026.** This update supersedes implementation labels in the [Project Plan](../ProjectPlan.md), [Vision](../../requirements/VisionDocument.md), [use-case model](../../analysis-and-design/use-cases/UseCaseModel.md) and PA3–PA4 prototypes for the [tested build](../../test/TestReport.md). The original requirements, dates and review records remain with their respective editions.

## From proposal to tested build
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

Veylo retains the PA1 focus on last-mile delivery. The PA3 revision of the PA2 plan targeted 24 December for the release candidate and 28 December for the demo. On 16 December, QA recorded 94 passing functional cases across F01–F08 at `c60178d`. These results establish functional coverage. The demo and human AI assessment have separate outcomes.

| Feature and use cases | Behavior in the tested version |
| --- | --- |
| [F01 · UC01–04](../../analysis-and-design/use-cases/UC-F01-Access.md) | Staff sign in. [Administrators](../../../src/app/admin/) manage accounts and hub settings and inspect audit events. Dispatcher access requires its own role. |
| [F02 · UC05–08](../../analysis-and-design/use-cases/UC-F02-Orders.md) | Dispatchers create or import orders, inspect validation errors, search within their hub and edit or cancel eligible orders. |
| [F03 · UC09–10](../../analysis-and-design/use-cases/UC-F03-F05-Shifts.md) | Dispatchers assign orders to a Rider, adjust the shift and publish the assignments. |
| [F04 · UC11–13](../../analysis-and-design/use-cases/UC-F04-F08-Delivery-Reporting.md) | Riders record attempts. Dispatchers monitor outcomes and resolve eligible failures. |
| [F05 · UC14](../../../src/lib/rider/recommendation.ts) | Local rules explain a suggested next stop. The Rider chooses where to go next. |
| [F06 · UC15–16, UC18](../../../src/app/rider/guides/) | Riders can search published guides and submit notes. Dispatchers control publication. |
| [F07 · UC18](../../analysis-and-design/use-cases/UC-F06-F07-Guides.md) | The Dispatcher requests a private draft and checks it against the original text. UC17 remains retired. |
| [F08 · UC19](../../../src/app/dispatch/reports/) | Dispatchers can filter reports by date, shift and Rider while deliveries continue. |

<!-- pagebreak -->

## Workflow 1 · Delivery and reporting
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

```mermaid
flowchart TB
  A["Dispatcher validates orders and publishes a shift"] --> B["Rider chooses an assigned stop"]
  B --> C["Start an attempt"]
  C --> D["Arrival and proof for success<br/>or a permitted failure with reason"]
  D --> E{"More eligible stops?"}
  E -->|Yes| B
  E -->|No| F["Rider finishes current work"]
  D -.->|Saved outcome| G["Dispatcher monitors attempts"]
  G -->|Eligible failure| H["Reassign the same order or close with reason"]
  D -.->|Recorded data| I["Dispatcher views reports independently"]
  classDef staff fill:#def2ec,stroke:#14715e,color:#143c32
  class A,G,H,I staff
```
[Rendered PNG](assets/delivery.png)

**Rider.** The [assignment view](../../../src/app/rider/) remains usable without a suggestion or matching guide. Success requires recorded arrival and readable JPEG or PNG proof. Before arrival, failure is limited to an incorrect or unlocatable address or unsafe access. Either saved outcome leads directly to the remaining stops.

**Dispatcher.** Resolution applies to a same-hub NEW order with a latest failed attempt on an assigned stop, no active attempt and no saved decision. Reassignment requires fewer than three failures and an eligible draft or published destination shift. A reason is required for terminal closure. Both paths retain the attempt history.

**Reports.** UC19 does not depend on the Rider finishing the shift. In the [retry example](../../test/pa5-fixtures/README.md), one order has a failed attempt and a successful retry. Counting both as orders would double the workload. The [report](../../../src/lib/reports/metrics.ts) distinguishes orders from attempts. The [date filter](../../../src/lib/reports/filters.ts) includes the selected last day and defaults to today.

<!-- pagebreak -->

## Workflow 2 · From a Rider note to published guidance
Performed by: AI-assisted preparation. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #71; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

```mermaid
flowchart TB
  R["Rider submits a note"] --> N["Save original text, hub and address key"]
  N --> D{"Dispatcher chooses preparation"}
  D -->|AI| A["Request structured draft"]
  D -->|Manual| M["Write from the original note"]
  A -->|Unavailable or invalid| M
  A -->|Draft ready| V["Compare with original and check uncertainty"]
  M --> V
  V -->|Edit| V
  V -->|Reject| X["Keep current publication"]
  V -->|Approve| P["Publish a version and record the decision"]
  P --> S["Same-hub Riders can find the guide"]
  classDef review fill:#def2ec,stroke:#14715e,color:#143c32
  class D,M,V,P review
```
[Rendered PNG](assets/guides.png)

**Storage and review.** The [data model](../../../src/prisma/schema.prisma) stores the raw note before preparation. The [review workspace](../../../src/app/dispatch/guides/review-workspace.tsx) lets the Dispatcher compare the draft with the original, correct uncertain details and decide whether to publish. Riders can search the published repository independently of a stop preview.

**Quality limitation.** In the [standalone benchmark](../../test/booyah-50/evidence/Gemma-UC18.md), N09 and N12 passed automated evaluation. N10 failed because A-18 placed a door condition under entrance instead of access. Both rates were below 15%, but one unsupported fact exceeded the allowed zero. B006 remains open and non-blocking. The 94 functional cases exclude this benchmark.

For service boundaries and the difference between fixture and live inference, see the [PA5 architecture](../../analysis-and-design/pa5/PA5-Architecture.md).

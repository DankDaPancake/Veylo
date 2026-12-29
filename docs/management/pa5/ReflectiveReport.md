# Veylo · Reflective Report
Performed by: Nguyễn Thành Trung, Lý Huỳnh Minh Đăng, Thái Kiệt, Phạm Công Khánh and Trần Lê Hải (member accounts). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

**Group 09 · PA5 C · 17 December 2026 · For review**
Report owner — Nguyễn Thành Trung · Assigned reviewer — Lý Huỳnh Minh Đăng

## 1. Team experience
Performed by: Thái Kiệt and Trần Lê Hải (member accounts). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

The short assignments left little time for one member to wait for another. Kiệt split the work into tasks that could proceed independently on separate branches. That let members develop features in parallel, but coordinating reviews still took time. Authors posted requests in the group chat, waited for feedback, made changes and sometimes repeated that cycle several times before merging.

Hải saw a similar coordination problem when combining [test cases](../../test/TestCases.md). Each contributor had written cases for a particular feature. Hải went back through the use cases, compared the expected results with the running system and worked with the feature owners to fill gaps and resolve defects.

## 2. Specification-driven development with OpenSpec
Performed by: Nguyễn Thành Trung, Thái Kiệt, Phạm Công Khánh and Trần Lê Hải (member accounts). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

Group 09 used OpenSpec for specification-driven development. Compared with relying on chat messages and code review alone, a written specification gave Hải a way to track changes and Trung a way to check the coding assistant's work against the intended scope. For example, the [guide workflow](../../../openspec/specs/location-guides/spec.md) and its [task list](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/tasks.md) let a reviewer trace how the Dispatcher should handle a Rider's original note.

Maintaining those records took work. Khánh found that the coding assistant sometimes skipped requirements or OpenSpec files. Kiệt also found that archiving changes and coordinating pull request reviews still required manual steps.

## 3. AI tools in development
Performed by: Lý Huỳnh Minh Đăng, Phạm Công Khánh, Trần Lê Hải and Nguyễn Thành Trung (member accounts). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

AI helped Hải design interfaces and prepare architecture documents and tests. Đăng used it to draft cases and find gaps, then checked the results against a specific revision. For example, the [storage checks](../../test/pa5-fixtures/PA5-storage-verification.md) covered both a clean installation and an upgrade with existing PA4 data.

The product's AI posed a different problem. Khánh kept the source note visible to the Dispatcher because a generated draft could change its meaning. In [case A-18](../../test/booyah-50/evidence/Gemma-UC18.md), the model retained a detail about a glass door but put it in the wrong field. This example illustrates why Trung found it difficult to judge when draft quality was good enough.

<!-- pagebreak -->

## 4. Feedback on the course workflow
Performed by: Thái Kiệt, Phạm Công Khánh and Trần Lê Hải (recommendations). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

Hải and Khánh would move test design earlier in each assignment. Agreeing on test criteria and preparing shared data before coding would give each contributor a chance to identify exceptions while planning the task. Kiệt would automate review notifications and test runs so authors could act on failures while waiting for feedback.

## 5. Individual contributions and learning
Performed by: Nguyễn Thành Trung, Lý Huỳnh Minh Đăng, Thái Kiệt, Phạm Công Khánh and Trần Lê Hải. Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited with AI assistance (translation and formatting).

**Nguyễn Thành Trung · [F07](../../test/booyah-50/evidence/Gemma-UC18.md)**

I worked on the AI feature that turns Rider notes into draft location guides. The hardest part for me was finding a model that could produce drafts reliable enough for this task. I found OpenSpec useful because it helped me stay in control of what the AI coding assistant did. If I could start over, I would devote more time to the AI feature.

**Lý Huỳnh Minh Đăng · [Storage and administration](../../analysis-and-design/pa5/PA5-Admin-Guides.md)**

In PA5, I worked on Veylo’s shared storage and administration features, including audit logging for administrative changes. Comparing a clean install with an upgrade from PA4 taught me to check that migrations preserve existing records as well as support new workflows. I also learned to test what happens when an audit write fails and to check that saved data is still there after a restart, because a successful screen alone does not prove that the underlying data is consistent or durable. AI helped me draft test cases and spot gaps, but I still needed test results tied to a specific commit before handing work over to QA.

<!-- pagebreak -->

**Thái Kiệt · Task planning and integration**

With so little time for each assignment, my biggest challenge was organizing the work so that people could make progress without waiting for one another. I learned to reduce dependencies by splitting the work into fairly independent tasks, having each person work on a separate branch and integrating the changes later. OpenSpec and AI helped me manage requirements and write code faster, but archiving changes and coordinating pull request reviews still involved a lot of manual work. We sometimes had to ask for a review in the group chat, make changes and wait for another review several times before we could merge. If I did the project again, I would automate review notifications and test runs.

**Phạm Công Khánh · [Guide review](../../../openspec/specs/location-guides/spec.md)**

My biggest challenge was integrating AI into the review process without changing what the Rider meant. I kept the original note so the Dispatcher could compare it with the draft before approving it. OpenSpec helped me understand the requirements, and AI helped me code faster, but it sometimes misunderstood business rules or overlooked requirements and OpenSpec artifacts. I learned to break work into smaller tasks and check AI output carefully. Next time, I would define test cases before starting each task and consider edge cases from the outset.

**Trần Lê Hải · [Test execution](../../test/TestReport.md)**

My biggest challenge was making sure everyone's test cases matched both the specifications and the way the system actually behaved. I reviewed each use case, added missing scenarios and worked with teammates to fix the defects we found. OpenSpec helped me track requirements and changes, while AI saved me time on interface design, architecture documentation and test cases. I still had to check the results because AI sometimes misunderstood business rules or missed exceptions. I learned to look at the whole system from design through testing, and next time I would agree on testing standards with the team and prepare test data early to reduce rework near the deadline.

## Appendix B · AI Usage Notes
Performed by: AI-assisted preparation (assistance disclosure). Reviewed by: Phạm Công Khánh (Cee-Ka), prior document in PR #70; closeout accepted by requester (17 December 2026). Edited by: AI-assisted editing.

The team used AI to translate and organize members’ reflections, as described in the [AI Usage Report](AIUsageReport.md).

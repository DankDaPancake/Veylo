# PA5 work plan for Lý Huỳnh Minh Đăng
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

**Goal** — Deliver the shared data contract (T02) and Administrator workflows (T03), then provide a reproducible build and evidence for QA. Snapshot taken on 13 December 2026 ICT. Dates below are internal targets. The requester approved D1–D2 for synthetic data on the existing schema.

**Architecture** — Keep database ownership in T02. Reuse server-side authentication in F01 and pass the verified actor to audit producers in the owning transaction. Feature owners can use synthetic examples independently.

**Stack** — Existing Next.js App Router, TypeScript, Better Auth, Prisma, PostgreSQL, Node.js 24 and OpenSpec 1.16.0. Use the repository lockfile.

**Spec and execution** — Follow the [T02 plan](BOOYAH-47-Implementation-Plan.md) and [T02 tasks](../../../openspec/changes/pa5-shared-data-contract/tasks.md). For T03 use the [proposal](../../../openspec/changes/booyah-48-staff-hub-audit/proposal.md), [scenarios](../../../openspec/changes/booyah-48-staff-hub-audit/specs/staff-hub-audit/spec.md), [decision table and file map](../../../openspec/changes/booyah-48-staff-hub-audit/design.md) and [implementation checklist](../../../openspec/changes/booyah-48-staff-hub-audit/tasks.md). Track completion in those checklists with evidence.

## Source of truth and change control
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

Freeze the reference at [dev 6ce809c](https://github.com/DankDaPancake/Veylo/commit/6ce809ca95dcbfaa543290c638757b2d91ccc829). Keep the same reference for implementation, review and case design until an approved change is recorded.

| Question | Controlling source | Application |
| --- | --- | --- |
| What must PA5 submit? | PA5-2026 handout, sections A–D | Testing, running product and demo, reflection and final documents. Respect the handout even if a Jira description omits a deliverable. |
| What must the product do? | [Vision 2.2-review with PA4 update](https://github.com/DankDaPancake/Veylo/blob/6ce809ca95dcbfaa543290c638757b2d91ccc829/docs/requirements/VisionDocument.md#L228-L246) and [NFRs](https://github.com/DankDaPancake/Veylo/blob/6ce809ca95dcbfaa543290c638757b2d91ccc829/docs/requirements/VisionDocument.md#L388-L443) | Vision controls product scope. FR-01-1–5, FR-06-4, N05 and N18 constrain the design. No new actors, permissions or business rules by inference. |
| What are the detailed flows? | [UC01–04](https://github.com/DankDaPancake/Veylo/blob/6ce809ca95dcbfaa543290c638757b2d91ccc829/docs/analysis-and-design/use-cases/UC-F01-Access.md) | Use basic and alternate flows and screen IDs. Escalate conflicts with Vision before changing the affected path. Pending decisions remain open. |
| What permits implementation? | [Constitution](../../../constitution.md), [OpenSpec rules](../../../openspec/config.yaml), reviewed feature delta and explicit approvals | The F01 use-case package covers documentation. Record approval of this runtime delta separately. Changes to requirements or storage need explicit approval of their own scope. |
| Which data can others depend on? | [T02 specification](https://github.com/DankDaPancake/Veylo/blob/6ce809ca95dcbfaa543290c638757b2d91ccc829/openspec/changes/pa5-shared-data-contract/specs/shared-data-contract/spec.md), [fixture v0.1.1](https://github.com/DankDaPancake/Veylo/blob/6ce809ca95dcbfaa543290c638757b2d91ccc829/docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json) | Pin the version and expected results. The JSON is a synthetic oracle. Production DTOs, seed execution and schema approval require separate evidence. |
| Who owns each handoff? | Jira BOOYAH-46–57, read 13 Dec ICT | Use Jira for assignees, reviewers, deadlines and acceptance checks. PRs establish the actual reviewed revision. Code and tests establish observed behavior. |

Before implementation, after upstream integration and before QA, run from the repository root against the candidate working tree. Also compare the candidate commit to the pin with `git diff <pin> HEAD -- <same paths>` if local edits are present.

```powershell
git diff --exit-code 6ce809ca95dcbfaa543290c638757b2d91ccc829 -- docs/requirements/VisionDocument.md docs/analysis-and-design/use-cases/UC-F01-Access.md openspec/changes/pa5-shared-data-contract/specs/shared-data-contract/spec.md docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json
```

On drift, identify the changed requirement, affected consumers and cases. Pause only the affected path. Record the old and new SHA, reason, approval and retest results before replacing the pin. Review the T03 delta itself against its approved PR revision once one exists. Preserve `00556691af0f452676cb9c3e1e127d00807b80d1` as the PA4 **upgrade input** throughout.

## Work order and dependencies
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Priority and owner | State at readback | Next evidence |
| --- | --- | --- |
| Đăng, [BOOYAH-47](https://thaikiet291006.atlassian.net/browse/BOOYAH-47) · assigned reviewer Khánh | **Approved and merged** via [PR #44](https://github.com/DankDaPancake/Veylo/pull/44) at `6ce809c`. Khánh commented and `thepenguinguy123` approved. Jira still showed In QA Review on 13 Dec. | Use the reviewed contract and v0.1.1 fixtures immediately for T03. Track the database and integration work below separately from the completed PR review. |
| P0 · Đăng, [BOOYAH-48](https://thaikiet291006.atlassian.net/browse/BOOYAH-48) · reviewer Kiệt | Jira readback was To Do. D1–D2 implemented and tested locally on 13 Dec. | Confirm D3–D4 and T02 storage before hub and audit integration. Independent review remains pending. |
| P0 · Trung, [BOOYAH-50](https://thaikiet291006.atlassian.net/browse/BOOYAH-50) and Khánh, [BOOYAH-49](https://thaikiet291006.atlassian.net/browse/BOOYAH-49) | Both In Progress. Typed F07 handoff remains to be verified. | Match request identity, fields, visibility, missing facts, timeout and retry to Trung's versioned interface. Khánh owns F06 review and publication. Agree on the audit call before integration. |

Prioritize T03 (15h). The Jira status lag does not block it. The T02 checklist estimates a further 3.5h for storage, migration verification and integration outside PR #44. These estimates exclude reviews, waiting and defect fixes. Report any missing decision or producer separately from the verified subset.

## T02 approved handoff and integration follow-up
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

- [x] AC1/AC3 examples — PR #44 approval supersedes the earlier pending review notes for its contract and fixtures. Retain stable fixture IDs, role boundaries, note outcomes, retry across two Riders and legacy gaps. Recheck with `node --test src/tests/pa5-data-contract.test.mjs`.
- [ ] 13 Dec · task 2.1 (1.5h) — reconcile the [proposed storage delta](../../../openspec/changes/pa5-shared-data-contract/design.md) with D1–D4 and the F07 examples. Present exact columns, relations, constraints, nullability, compatibility and recovery plan. Wait for explicit approval before changing `src/prisma/schema.prisma`, migrations or shared seeds. Keep pending F07 fields out of any independently approved subset.
- [ ] 13–14 Dec · task 2.2 (1h) · AC2 — follow the [database procedure](../../test/pa5-fixtures/README.md) on distinct disposable local UTC databases. Test a clean install and a PA4 upgrade. The PA4 seed has zero attempts, so create a synthetic attempt through the PA4 flow before the upgrade snapshot. Compare IDs, statuses, timestamps and relationships for users, hubs, guides, Orders, stops and attempts. Replay the seed and check migration history, counts, duplicates and readability.
- [ ] 14–15 Dec · task 3.1 (1h) · AC1/AC3 — exercise the real F06/F07 mapping. Preserve the raw note on all outcomes, keep drafts private, flag missing facts, allow manual fallback on timeout and leave the current guide intact on rejection. Check F08 cutoff, replay, retry and missing outcome times. Wire only confirmed routes and verify role-specific links and direct access. Supply SHA, configuration, seed and evidence to Hải.

## T03 traceability and acceptance
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

| Source and acceptance | Expected evidence | Proposed verification |
| --- | --- | --- |
| UC01 · FR-01-1/2 · AC3 | Valid sign-in and sign-out, generic failure, inactive/missing-hub denial, safe return path and active-session status change | Test the sign-in page and shared guards. Separate 401, 403 and documented scoped 404 behavior. |
| UC02 · FR-01-2/3 · AC1 | Authorized maintenance, rejected invalid changes, confirmed deactivation and authorization after the write | Run the cases below against the UI and API with fresh database reads. D1 and D2 control eligibility and session effects. |
| UC03 · FR-01-4, FR-06-4 · AC1 | Persist single-hub settings, retain invalid input, deny other-hub writes, preserve Rider service area | Verify D3 on reload. Do not add multi-hub or deactivation workflows without approval. |
| UC04 · FR-01-5, N18 · AC2 | Read-only actor, time and action filters, date error and clearable empty results | Verify D4 against database history. Compare every covered committed action with its event, including F03/F04 and F06. Inspect rejected writes, replay, rollback and actor changes. |
| Cross-cutting · N05, N06, N18 · AC2/3 | Server-side role, hub and Rider assignment enforcement and protected history | Contribute automated cases to the system-wide ≥24 authenticated 403 matrix. Exclude 401 and scoped 404 from that count. Use only synthetic inputs. Require all N18 producers before claiming full coverage. |

## UC02 proposed case inventory for Hải
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

The [UC02 case sheet](../../test/PA5-UC02-cases.md) contains the 13 designs summarized below and four D1–D2 policy cases for [BOOYAH-52](https://thaikiet291006.atlassian.net/browse/BOOYAH-52). IDs follow the draft [Test Plan PR #46](https://github.com/DankDaPancake/Veylo/pull/46). Reconcile with the accepted workbook. Start each case from fresh synthetic data. Use `pa5-admin` and `pa5-hub-a` unless stated. Developer checks are documented separately from official QA execution.

| ID | Preconditions and action | Observable result |
| --- | --- | --- |
| UC02-01 | Open the account list as the active hubless Administrator. | Authorized list shows current account roles, memberships and status. |
| UC02-02 | Submit an unused synthetic email and valid Dispatcher assignment to hub A. Reload. | One account persists with the selected role and hub. Verify the actor and action. |
| UC02-03 | Change an eligible synthetic account with no active work to another permitted role. Retry the previous protected action. | The new role persists and previous privileges no longer apply. |
| UC02-04 | Supply a permitted hub assignment for an eligible staff record and reload. | Membership persists and resource access follows the assigned scope. |
| UC02-05 | Reuse the identifier of `pa5-dispatcher-a` on creation. | Duplicate error appears by the field, safe input remains and row count is unchanged. |
| UC02-06 | Submit an invalid email with other valid fields. | Field validation preserves safe input and creates no account. |
| UC02-07 | Submit a role that requires a hub with no hub selected. | Hub validation blocks the write. |
| UC02-08 | Start deactivating another active account and cancel. | The account remains active after reload. |
| UC02-09 | Confirm deactivation of another account with an existing session. Retry that session and sign in again. | Inactive status persists, protected access is denied in both checks and history identifies the Administrator. |
| UC02-10 | Submit self-deactivation through the UI and a direct API request. | The server rejects the write and the Administrator stays active. |
| UC02-11 | Use `pa5-dispatcher-a` and `pa5-rider-a` to request the Admin list and mutation endpoint. | Wrong-role API calls return 403 with no account disclosure or mutation. |
| UC02-12 | Use `pa5-admin` to request the Dispatcher order list. | Access returns 403. Administration grants no operational privilege. |
| UC02-13 | Use `pa5-admin-inactive` to sign in and attempt to manage an account. | No protected access and no mutation. Check session state separately from wrong-role 403 cases. |

## Reviews and handoffs by date
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

- [ ] **13 Dec** — Review [BOOYAH-46](https://thaikiet291006.atlassian.net/browse/BOOYAH-46) / [PR #46](https://github.com/DankDaPancake/Veylo/pull/46) for entry/exit criteria, five groups of ≥10 cases, regression F01–F08 and evidence for real AI execution. Review Kiệt's [BOOYAH-51](https://thaikiet291006.atlassian.net/browse/BOOYAH-51) / [PR #45](https://github.com/DankDaPancake/Veylo/pull/45) for first-Start Order cohorts versus attempt outcome time, cross-Rider retry, empty/legacy values and the 1,000-Order exercise. Both PRs were open at readback. Recheck their latest revisions before commenting. Supply the Admin demo outline to Hải for [BOOYAH-54](https://thaikiet291006.atlassian.net/browse/BOOYAH-54).
- [ ] **14 Dec** — Deliver UC02 designs and generated test artifacts to Hải. Authors are Đăng (UC02), Hải (UC06), Khánh (UC09), Trung (UC18) and Kiệt (UC19). Hải consolidates T07. Đăng supplies developer checks. Hải executes functional and regression QA, records outcomes, defects and retests in [BOOYAH-53](https://thaikiet291006.atlassian.net/browse/BOOYAH-53). No peer cross-test assignment.
- [ ] **15 Dec** — Hand Hải a running candidate, exact SHA, synthetic account setup, seed steps, known gaps and actual command results. Send Trung the individual 3–5 sentence reflection and actual [AI log](../../ai-log/PA5/DankDaPancake.md) for [BOOYAH-55](https://thaikiet291006.atlassian.net/browse/BOOYAH-55). Supply owned architecture changes for [BOOYAH-56](https://thaikiet291006.atlassian.net/browse/BOOYAH-56).
- [ ] **16 Dec** — Review T08 and T10 evidence against the final tested SHA. Confirm failures have defect references and retest outcomes. Rehearse Admin and audit in the five-person demo. Reconcile owned English Markdown, attribution and required PDF exports with Trung.
- [ ] **17 Dec** — Supply any final verified references to Khánh for [BOOYAH-57](https://thaikiet291006.atlassian.net/browse/BOOYAH-57). Khánh owns the ZIP and Kiệt reviews extraction. Do not treat a planned handoff as completed.

## Verification before handoff
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Pending. Edited by: Codex.

1. At the root, check the pin above and run `openspec validate pa5-shared-data-contract --strict` and `openspec validate booyah-48-staff-hub-audit --strict` with the pinned CLI. Compare each change to its accepted scope.
2. From `src`, follow the [application setup](../../../src/README.md). Run `npm ci`, `npx --no-install prisma generate`, `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. Check for at least 8 GiB available physical RAM before heavy jobs. Keep failures and skipped checks visible.
3. Start the candidate with the isolated approved database and documented demo seed opt-in. From `src`, run `node --env-file=.env --test --test-concurrency=1 tests/admin.integration.mjs tests/audit.integration.mjs` once implemented. Use the same command with each of `tests/orders.integration.mjs`, `tests/shifts.integration.mjs`, `tests/rider-start.integration.mjs`, `tests/delivery-resolution.integration.mjs` and `tests/next-stop.integration.mjs`, restoring isolated fixtures as needed. Check keyboard access and browser flows on the candidate.
4. Capture the source SHA, fixture version, command, environment, expected and observed result, and evidence path for each check. Keep cases with missing dependencies unexecuted. Record the reviewed PR and resulting integration SHA separately. Obtain human review of material changes and rerun affected checks.

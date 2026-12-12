# BOOYAH-47 Shared Data Contract Implementation Plan
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.

> **For agentic workers:** Use executing-plans for task-by-task implementation. Check off verified steps in the [OpenSpec tasks](../../../openspec/changes/pa5-shared-data-contract/tasks.md).

**Goal:** Deliver the shared versioned examples, then verify an approved schema and seed for independent F01, F06, F08 and integrated QA work.

**Architecture:** Keep deterministic fixture data in the test tree. Use an isolated PostgreSQL baseline for runtime evidence. Preserve note, guide publication and delivery-attempt boundaries in the eventual schema.

**Tech stack:** OpenSpec 1.16.0, Node.js 24, Prisma 7.10.1 and PostgreSQL 18, as pinned by PA4.

**Spec:** [OpenSpec delta](../../../openspec/changes/pa5-shared-data-contract/specs/shared-data-contract/spec.md) and [design](../../../openspec/changes/pa5-shared-data-contract/design.md).

## Constraints and milestones
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- PA4 base: `00556691af0f452676cb9c3e1e127d00807b80d1`. Follow the PA5 handout's English Markdown and testing requirements.
- 12 Dec ICT: versioned examples for BOOYAH-48, 49, 51 and 53. BOOYAH-50 owner Nguyễn Thành Trung supplies draft input/output examples.
- 13 Dec ICT: target for approved schema and seed, and the F07 adapter handoff. Obtain approval for the concrete delta before editing the authoritative schema or applying a PA5 migration.
- 14–15 Dec ICT: integration. BOOYAH-47 and shared navigation closeout are due on 15 Dec. BOOYAH-57 packages the final ZIP on 17 Dec.
- Keep the test database disposable, local and UTC. Keep session credentials and any real order data out of the fixture.

## Review focus
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- Same-Hub role and inactive/cross-hub denial in the F01 and F06 examples.
- Raw note retained on a missing fact or timeout, and no draft visible as a publication.
- An order retried on two shifts, replayed attempt IDs and historical missing outcomes.
- An empty cohort with unavailable rates and durations.
- Repeatable baseline seeds and preservation of PA4 rows through an approved upgrade.

## Task 1 — Pin the contract inputs (1h)
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- [x] Read Jira BOOYAH-47 and the PA5 handout, inspect PA4 schema and seed, and update the handoff milestones to match Jira.
- [x] Author the OpenSpec proposal, spec, design and tasks. Run `npx --no-install openspec validate pa5-shared-data-contract --strict` with the repository-pinned CLI from `src`. Expect one valid change.

## Task 2 — Execute the synthetic fixture handoff (1.5h)
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- [x] Add `src/tests/pa5-data-contract.test.mjs` using the existing Node test runner. Run it before the fixture exists and confirm the missing fixture failure.
- [x] Add `docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json` and a handoff README. Rerun the targeted test. It must check stable keys, references, denied hub access, note/draft visibility and outcomes, audit actor/timestamp, deduplicated retry totals, empty scope and missing historical outcome time.

## Task 3 — Run database lanes (2.5h, two OpenSpec tasks)
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- [x] Run the PA4 baseline clean install and seed/replay on local PostgreSQL. See the tested SHA and [observed results](../../test/pa5-fixtures/README.md#observed-pa4-baseline).
- [ ] After approval, author the additive schema delta and migration, alongside the approved seed changes. Use the existing demo seed safety guard.
- [ ] Run the approved clean and upgrade lanes documented in the handoff README. Compare the pre/post PA4 data snapshot and PA5 seeded values. Record actual counts, SHA and any remaining gaps. A PA4 baseline run is recorded independently of PA5 upgrade acceptance.

## Task 4 — Integrate and hand off (1h)
Performed by: Lý Huỳnh Minh Đăng / Codex (AI-assisted). Reviewed by: Phạm Công Khánh (PR #44 feedback; approval pending). Edited by: Codex.
- [ ] Compare the semantic normalization examples against Trung's typed interface. Record any adapter mapping changes and run the F06 persistence checks with its owning PR.
- [ ] Add shared navigation only after the feature routes exist. Run the documented test, lint, typecheck and build checks for the integrated branch, and record the reviewed SHA and QA handoff.

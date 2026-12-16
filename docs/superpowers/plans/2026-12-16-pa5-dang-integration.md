# PA5 integration and review plan — BOOYAH-47/48

Prepared for Lý Huỳnh Minh Đăng on 16 December 2026 ICT. Baseline: `abf5524e7419fcfe43f74ad5e03fae1711c8e357` (`dev` at plan start). This is a working plan for an integration baseline; Hải records the accepted QA revision under BOOYAH-53.

## 1. Reconcile the shared integration spec

- Read GitHub #61, the shared-data-contract delta and the location-guides navigation scenario. Check links and destination role guards on `/`, `/dispatch`, and `/rider`, and classify the static entries in `/orders` and `/shifts` against the existing requirements.
- Clarify the existing entry points in the delta and record #61 in Task 3.1. If the team wants clickable entries on the two other pages, propose the three existing destinations and obtain approval before editing UI requirements or code. No migration is needed for this option.
- Match the shared-fixture outcome labels to the current F07 adapter. Record what success, missing-fact and timeout evidence actually demonstrates. Leave unfinished verification unchecked.

## 2. Prepare BOOYAH-47/48 evidence for Hải

- Write a single handoff with the exact baseline and linked storage, F01/N18 and F06/F07 evidence. Include the four-seed setup, test ordering for mutating suites, and the mapping from 17 UC02 designs and 12 UC03/UC04 designs to the synthetic fixture identities.
- On the pinned baseline, validate both OpenSpec targets, run the shared-fixture and Windows capture tests, and attempt the disposable PostgreSQL checks and production build documented in `src/README.md`. For a production build sample whole-system physical RAM every five seconds; terminate only its process tree if use exceeds 95%. Record actual command results and distinguish developer evidence from official case execution.
- Hải consolidates under BOOYAH-52 and records the accepted SHA, case-level applicability, failures and retests under BOOYAH-53. Once #62/#63 are settled, map changes to targeted retests before 17 December packaging.

## 3. Review the follow-up PRs and local changes

- Review #62 at `7681ff7`: late preparation after draft switch, late queue refresh after cancel/manual save or retry, and whether tests protect both. Review #63 at `664af88`: single decode of PA4 IDs, the reported long-ID boundary and post-login return. Pin each finding and the limits of the reviewed evidence to its PR head; do not apply fixes on the owners' branches.
- Request an independent GPT-6.3 Astra [1m] medium review of the spec, handoff and the PR findings. Resolve material documentation findings locally and read back the indexed PA5 AI log. Keep GitHub/Jira publication separate from this local task.

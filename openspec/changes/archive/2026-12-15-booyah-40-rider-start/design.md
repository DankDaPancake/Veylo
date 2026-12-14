## Decisions

Use the existing Better Auth session and live role/hub. Expose a list of published shifts so a Rider with several can choose one. The selected shift and stop have stable URLs. Read the authorized order and active attempt on the server on every visit. Present hub-local times in Asia/Ho_Chi_Minh.

Use the T05 v0.1 identifiers and version fields. Within one PostgreSQL transaction, lock the assignment, order and executing membership, recover an existing receipt or active attempt, then check versions/eligibility before first creation. A partial unique index protects one active attempt per order. A receipt binds the Rider, order and request key to the accepted attempt. Return 201 for the first write, 200 for recovery, 409 for conflicts and a generic 403 for inaccessible targets.

Kiệt approved additive schema and isolated local database verification on 30 November 2026. The new tables reference existing users, hubs and orders. Use a separate seed command for T05. Keep the existing F02 status enum, records and demo accounts intact. The current shared database has no published-guide source; a missing guide must allow Start. F05 can attach recommendations to the ordered stops of the shift detail without changing their sequence.

# BOOYAH-48 — D3/D4 decision and BOOYAH-47 integration notes
Performed by: OpenCode GPT-6.3 Astra for Lý Huỳnh Minh Đăng. Reviewed by: Pending. Edited by: OpenCode GPT-6.3 Astra.

14 December 2026 ICT. Lý Huỳnh Minh Đăng approved the F01 implementation on synthetic local data with #49 storage. Cross-feature producers and adapter decisions remain separate. References: [UC03–04](../../analysis-and-design/use-cases/UC-F01-Access.md), [FR-01-4/5 and N18](../../requirements/VisionDocument.md), [F01 design](../../../openspec/changes/booyah-48-staff-hub-audit/design.md).

## Approved: D3 and D4 on synthetic local data
Performed by: OpenCode GPT-6.3 Astra. Reviewed by: Pending. Edited by: OpenCode GPT-6.3 Astra.

**D3 — Configure Hub.** Only an active Administrator can view and update the one operating hub, identified by a server-configured hub code even for a hubless Administrator. If absent or unknown, show a configuration error and block writes. Never default to the first hub. Display code as read-only; edit only trimmed name (required) and service area (optional, blank clears to null). Keep the ID, code and Rider service areas unchanged. Exclude deactivation. Retain invalid input, show field errors, and confirm a valid save after reload.

**D4 — View Audit Log.** Only an active Administrator can read the configured hub's events plus hubless staff administration events. Do not include other hubs' events. Filter by actor ID, action and inclusive ICT dates. Reject reversed dates, show a clearable empty result, and sort newest first with ID as tie-breaker. Display time, actor ID, action and resource identity; omit raw metadata and secrets. No edit/delete controls or mutation API.

**Writes and compatibility.** Reuse `Hub.serviceArea` and `AuditEvent` from [#49](https://github.com/DankDaPancake/Veylo/pull/49), not present in `dev` at `1440d06`. No additional schema, seed, shared deployment or historical backfill proposed. Record staff creation, role/hub edits, deactivation and hub configuration changes in the same transaction as the mutation. Use the target's pre-change hub for edits/deactivation and assigned hub for creation. Derive actor from the session and time from the server. Roll back both on failure. Verify no duplicate success event on replay and no success event on rejection. Verify both roles denied, date boundaries, reload, and rollback using a disposable database.

**N18 follow-up.** Apply the same transaction rule to F03 Rider replacement and stop transfer, F04 attempt lifecycle and redispatch, and F06 publication. Keep Order and Attempt IDs distinct. Do not claim N18 coverage until each producer has a persisted actor/time/action assertion and a rollback check. Coordinate changes to other owners' code separately.

## Integration evidence and outstanding decisions
Performed by: OpenCode GPT-6.3 Astra. Reviewed by: Pending. Edited by: OpenCode GPT-6.3 Astra.

`git merge-tree --write-tree` on all six pairs of #47 `d138f67`, #48 `15df59a`, #49 `311a8b0` and #50 `6413fe7` found one conflicting pair: #49/#50 both append to `docs/ai-log/PA5/DankDaPancake.md`. Preserve both histories after the first PR lands, recheck the second against updated `dev`, and obtain review on the latest revision. Pairwise checks do not establish a working integrated build.

Publication order: [PR #50](https://github.com/DankDaPancake/Veylo/pull/50) uses the exact #49 storage commit `311a8b0` as a dependency and preserves both published log histories. Review and land #49 first. Then sync #50 with the updated `dev` and verify the final integration candidate before merging F01. The F01 commit adds no schema or migration changes.

| Boundary | Evidence and proposed next check |
| --- | --- |
| F06 → F07 | [F06 types](https://github.com/DankDaPancake/Veylo/blob/d138f67/src/lib/guides/types.ts) require title, guidance and string uncertainty. [F07](https://github.com/DankDaPancake/Veylo/blob/15df59a/src/lib/ai/note-normalization/types.ts) supplies excerpt-based facts and structured uncertainty. Agree with Khánh and Trung on deterministic presentation using supplied excerpts only, retaining uncertainty field, kind and source. Never fill missing location facts or publish automatically. |
| F07 errors | `TIMEOUT` matches `timeout`; do not infer quota exhaustion from `PROVIDER_ERROR` or invalid JSON from `INVALID_RESPONSE`. Confirm mapping for invalid input, cancellation and provider errors before integration. Preserve manual fallback and unchanged publication. |
| F06 → storage | [Service](https://github.com/DankDaPancake/Veylo/blob/d138f67/src/lib/guides/service.ts#L164) creates a draft then records preparation separately. Persist both together after inference, with stable request identity for retries. [Publication](https://github.com/DankDaPancake/Veylo/blob/d138f67/src/lib/guides/service.ts#L249) currently precedes audit. Persist approval, version, projection and audit together. Inject a failure between writes to verify rollback. |
| Navigation and QA | Check Administrator links to accounts, hub and audit; Dispatcher links to guides and reports; Rider access to notes and published guides. Verify direct wrong-role access and hand the tested integrated SHA to Hải. |

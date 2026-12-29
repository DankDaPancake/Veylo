# PA5 supplemental test cases — UC03 and UC04
Performed and edited by: OpenCode GPT-6.2 Sol (AI-assisted for Lý Huỳnh Minh Đăng). Reviewed by: Pending.

These are supplemental F01 cases for Hải to consider for [BOOYAH-52](https://thaikiet291006.atlassian.net/browse/BOOYAH-52). The five selected use cases and their minimum case counts remain as agreed. Hải owns execution, results, defect reporting and retest under [BOOYAH-53](https://thaikiet291006.atlassian.net/browse/BOOYAH-53). The execution columns are intentionally blank.

## Setup
Performed and edited by: OpenCode GPT-6.2 Sol (AI-assisted for Lý Huỳnh Minh Đăng). Reviewed by: Pending.

- Follow the [synthetic setup](../../src/README.md#booyah-48--staff-accounts-on-synthetic-data), including all four seeds and `VEYLO_OPERATING_HUB_CODE=pa4-a`. Use a disposable database, separate browser profiles for Administrator and Dispatcher, and synthetic records. Record the tested revision in Remark.
- Reference [UC03–UC04](../analysis-and-design/use-cases/UC-F01-Access.md) and the [approved F01 scenarios](../../openspec/changes/booyah-48-staff-hub-audit/specs/staff-hub-audit/spec.md). The second hub is an isolation fixture. Hub deactivation and F03/F04/F06 audit producer coverage are outside this handoff.
- For selected audit cases, prepare distinct synthetic event IDs using the [Admin integration fixture](../../src/tests/admin.integration.mjs) as a reference. Use separate cluster snapshots for cases that alter setup. Do not delete append-only records to reset state.

## Manual cases
Performed and edited by: OpenCode GPT-6.2 Sol (AI-assisted for Lý Huỳnh Minh Đăng). Reviewed by: Pending.

| Function/Feature ID | Case ID | Test case name | Test step | Expected Result (ER) | Actual Result | Status | Tester | Tested Date | Remark |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| UC03 | UC03-01 | Open settings as hubless Administrator | Sign in as the active hubless demo Administrator. Open Hub settings from Home. | The configured hub `pa4-a` opens; its code is visible and read-only. | | | | | FR-01-4, S03-01 |
| UC03 | UC03-02 | Save and reload | Record the configured hub and a Rider's current area. Save a synthetic name and area with leading and trailing spaces; reload. | Trimmed values persist; hub code and identity, Rider area and other hub are unchanged. One `hub-updated` event identifies the acting Administrator and affected hub. | | | | | S03-01–02 |
| UC03 | UC03-03 | Reject blank name | Enter a spaces-only name and a valid new area; save. | The form reports the name error and retains the area input. No settings change or successful audit event persists. | | | | | S03-03 |
| UC03 | UC03-04 | Clear service area | Start with a nonempty hub area. Save a blank area and reload. | The hub area is cleared and the name is unchanged. Rider-specific areas remain unchanged. | | | | | D3 |
| UC03 | UC03-05 | Reject wrong role and hub override | Open settings and call the hub API as Dispatcher. Then as Administrator submit a hub save that includes the second hub's code. | Dispatcher is denied. The API rejects the additional code field. Neither hub changes. | | | | | S01-05; D3 |
| UC03 | UC03-06 | Unknown operating hub | Start the disposable app with an unknown `VEYLO_OPERATING_HUB_CODE`; visit settings and submit a valid API save. | Settings show a configuration error, the API returns 503, and no fallback hub is written. | | | | | D3 |
| UC04 | UC04-01 | Inspect and scope history | Prepare one F01 event for each hub and one hubless staff event. Open Audit log as Administrator. | The configured hub event and hubless staff event appear; the other hub event does not. Rows show time, actor, action and resource without raw metadata. | | | | | FR-01-5, S04-01 |
| UC04 | UC04-02 | Combine filters across ICT midnight | Prepare matching events just before, at and after an ICT date boundary and a different actor/action inside the range. Filter by the exact actor, action and that single ICT date. | Only matching rows within that ICT date appear; start midnight is included and the following midnight is excluded. | | | | | D4 |
| UC04 | UC04-03 | Show reversed-range error | Set From later than To and apply. Then correct the range and reapply. | First request shows a date error without changing history; the corrected filter returns matching rows. | | | | | S04-02 |
| UC04 | UC04-04 | Clear no-match filters | Enter a nonexistent actor ID; apply, then select Clear filters. | An empty result appears with a clear action; clearing restores the scoped list. | | | | | S04-03 |
| UC04 | UC04-05 | Preserve equal-time order | Prepare two in-scope events with the same timestamp and distinct known IDs. Open the list and reload. | The ID descending tie-breaker gives the same order on both requests. | | | | | D4 |
| UC04 | UC04-06 | Deny unauthorized reads and audit mutations | Try the page and API as Dispatcher, then sign in as Administrator, inspect the list and send a PATCH to the read API. | Dispatcher is denied. The Administrator has no edit/delete controls; PATCH returns 405 and history stays unchanged. | | | | | S01-05; FR-01-5 |

## Demo and developer evidence
Performed and edited by: OpenCode GPT-6.2 Sol (AI-assisted for Lý Huỳnh Minh Đăng). Reviewed by: Pending.

For a short F01 demo, follow UC03-03, then UC03-02, then open Audit log and filter that save by action and ICT date. Use UC04-04 to show the empty state and recovery. The [developer verification record](../../openspec/changes/booyah-48-staff-hub-audit/tasks.md) and [reproduction commands](../../src/README.md#booyah-48--staff-accounts-on-synthetic-data) provide local evidence. Neither establishes official execution of this case sheet or completion of N18.

# Shift planning and next-order recommendation
PA3 baseline: performed by Phạm Công Khánh / Codex and reviewed by Trần Lê Hải and Group 09 on 21 November 2026. PA4 update: performed by Codex (AI-assisted for Yelgsef); reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Group 09 · PA4 Section A · BOOYAH-34 · Documentation revision complete · 3 December 2026**

This PA4 revision aligns UC09, UC10, and UC14 with the current source snapshot. PA3 review history applies only to the baseline; Trần Lê Hải's PA4 documentation review is approved, as confirmed by the requester on 3 December 2026. The Light-theme screens in `prototypes/kit/` are synthetic design examples, not captures of the current application UI.

## UC09 — Plan Delivery Shift
PA3 baseline: performed by Phạm Công Khánh / Codex and reviewed by Trần Lê Hải and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Actor** · Hub Dispatcher. **Requirements** · FR-03-1 to FR-03-3.

**Description and preconditions** · The dispatcher plans a shift in the one operating hub. The planning view loads valid, unassigned `NEW` orders with no prior attempt history and riders in that hub, including unavailable riders labeled with their eligibility reason. Eligible riders are active, have a configured capacity greater than zero, and have no overlapping `PUBLISHED` or `COMPLETED` shift in the requested interval. A draft is saved with a version and remains dispatcher-only until publication.

| Step | Basic flow | Screen |
| --- | --- | --- |
| 1 | Open Shifts, choose New shift and enter the start and end times. When the interval is valid, the system lists same-hub riders, including unavailable riders with their eligibility reason. A rider is eligible only when active, with a configured capacity greater than zero, and without an overlapping `PUBLISHED` or `COMPLETED` shift. | S09-01 |
| 2 | Select eligible orders and an available rider. The system shows the selected workload against that rider's capacity and the ordered stop list. | S09-01 |
| 3 | Change stop order and save the draft. The route overview uses the selected sequence; when coordinates or map data are unavailable, it falls back to the ordered list and keeps planning usable. | S09-02 |
| 4 | Choose Publish. For an existing draft, the UI first saves its edits using PATCH, then requests publication with the returned version. The system rechecks eligibility, rider availability, capacity, and the expected draft version. | S09-02 |
| 5 | The system changes the shift to `PUBLISHED` and displays its rider and assigned work. Only then can the assigned rider open it through UC11. | S09-03 |

| Branch | Alternative flow | Screen |
| --- | --- | --- |
| 1a | A time is missing or the interval is invalid. Ask the dispatcher to correct the start and end times before selecting a rider. | S09-08 |
| 2a | No eligible orders. Show the empty list and offer Return to shifts. | S09-04 |
| 2b | Rider inactive, missing a configured capacity greater than zero, or already assigned during the chosen window. Keep the selected orders and ask the dispatcher to choose another rider. | S09-05 |
| 3a | Selected workload exceeds the rider’s configured weight capacity. Keep the draft editable, show the difference, and block publication until the workload or rider selection fits capacity. | S09-05 |
| 4a | No orders selected. Reject publication and keep the draft editable. | S09-07 |
| 4b | Another dispatcher changed the draft, rider availability or order assignment. Reject stale publication, then reload the latest state for review. | S09-06 |

**Postconditions** · Saving a draft creates no rider-visible work. Successful publication exposes one current version with an assigned rider and ordered stops. A rejected publication exposes no rider work. For an existing draft, edits saved by the preceding PATCH and its new version can remain even when the separate publication request fails; rejecting publication does not undo that successful save. Rider view of a published shift shows its stops in the published sequence; selecting another eligible stop does not rewrite that sequence.

**Special requirements** · Recheck hub scope and the expected version on the server. Offer keyboard controls for changing stop order. Route/map availability does not replace or reorder the saved stop sequence; missing coordinates or map data leave the ordered-list fallback usable.

![S09-01 · Enter shift times, pick an available rider and compare selected weight with capacity](prototypes/UC09/S09-01-plan-shift.png)
![S09-02 · Review workload and stop sequence](prototypes/UC09/S09-02-review-route.png)
![S09-03 · Published shift](prototypes/UC09/S09-03-published.png)
![S09-04 · Empty selection](prototypes/UC09/S09-04-empty.png)
![S09-05 · Rider and capacity warnings](prototypes/UC09/S09-05-rider-capacity.png)
![S09-06 · Stale shift version](prototypes/UC09/S09-06-stale.png)
![S09-07 · Zero orders selected with eligible orders available](prototypes/UC09/S09-07-no-orders-selected.png)
![S09-08 · Branch 1a: Missing or invalid shift times keep inputs and lock rider selection](prototypes/UC09/S09-08-invalid-time.png)

## UC10 — Adjust Shift Assignment
PA3 baseline: performed by Phạm Công Khánh / Codex and reviewed by Trần Lê Hải and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Actor** · Hub Dispatcher. **Requirement** · FR-03-4.

**Description and preconditions** · The dispatcher opens a published shift in the signed-in hub. Rider replacement, stop transfer, and stop removal are distinct operations and require the relevant current shift version. Completed shifts are read-only.

| Step | Basic flow | Screen |
| --- | --- | --- |
| 1 | Open the published shift and inspect the current rider, stop assignments and locks. | S10-01 |
| 2 | Choose one action: replace the shift rider, move a stop to another published shift, or remove a stop without transferring it. Preview the affected assignment(s). | S10-01 |
| 3 | Confirm the action. The system checks the supplied version (both source and destination versions for a move), order eligibility, attempt locks, rider availability, and capacity. | S10-02, S10-10 |
| 4 | The system applies the accepted change and shows the current published assignment. A transfer updates both shifts in one transaction and creates a new stop for the same Order; a removal releases only the assignment and retains the Order. | S10-03, S10-09, S10-11 |

| Branch | Alternative flow | Screen |
| --- | --- | --- |
| 1a | Completed shift. Display it in read-only mode. | S10-04 |
| 2a | Rider replacement is blocked while any stop in that shift has an active attempt. Moving or removing a stop is blocked if that stop has any attempt history, including `ABORTED`, or if the Order has an active attempt. | S10-05 |
| 2b | The replacement rider or destination shift fails eligibility or capacity checks. Preserve the current assignment and let the dispatcher revise the selection. | S10-05, S10-07 |
| 2c | Choose Remove from shift for an eligible stop and confirm its removal without selecting a destination. Recheck the shift version and attempt lock before saving. VL-0124 leaves SH-034 and VL-0152 remains assigned to Rider 07. The order record and attempt history are retained. | S10-08, S10-09 |
| 3a | A concurrent update changes the checked shift version, or an attempt starts after preview. Reject the change and reload the latest assignment before retrying. | S10-06 |
| 3b | Dispatcher dismisses transfer, rider change or removal confirmation. Return to the adjustment view with no committed changes. | S10-02, S10-10, S10-08, S10-01 |

**Postconditions** · Success updates the permitted assignment(s) while retaining the Order and its attempt history. Rejection and dismissal leave shifts, assignments, and attempts unchanged. A moved stop remains the same Order and is placed on a new destination stop only when no attempt history blocks the transfer.

**Special requirements** · Rider replacement requires the current published-shift version, a different eligible rider, capacity fit, and no active attempt on the shift's work. A transfer requires both current published-shift versions, a `NEW` Order, no attempt history for the stop, no active attempt on that Order, and destination capacity. Removal requires the current published-shift version and the same attempt-history/active-attempt guards. Completed shifts are read-only. A failed attempt does not reopen an Order by itself.

![S10-01 · Select a replacement rider or move or remove an order with separate controls](prototypes/UC10/S10-01-adjust.png)
![S10-02 · Confirm moving VL-0124 to SH-038 while VL-0152 remains with Rider 07](prototypes/UC10/S10-02-confirm.png)
![S10-03 · Updated SH-034 after moving VL-0124 to SH-038 with VL-0152 kept under Rider 07](prototypes/UC10/S10-03-updated.png)
![S10-04 · Completed shift](prototypes/UC10/S10-04-completed.png)
![S10-05 · Blocked changes](prototypes/UC10/S10-05-blocked.png)
![S10-06 · Reload after concurrent change](prototypes/UC10/S10-06-stale.png)
![S10-07 · Replacement rider unavailable with current assignment preserved](prototypes/UC10/S10-07-rider-unavailable.png)
![S10-08 · Confirm removal of VL-0124 while keeping VL-0152 assigned to SH-034](prototypes/UC10/S10-08-confirm-removal.png)
![S10-09 · VL-0124 removed, VL-0152 still assigned to Rider 07 on SH-034](prototypes/UC10/S10-09-stop-removed.png)
![S10-10 · Confirm replacing Rider 07 with Rider 09 while keeping VL-0124 and VL-0152 on SH-034](prototypes/UC10/S10-10-confirm-rider-change.png)
![S10-11 · Updated SH-034 with Rider 09 assigned to both VL-0124 and VL-0152](prototypes/UC10/S10-11-rider-updated.png)

## UC14 — View Next-Order Recommendation
PA3 baseline: performed by Phạm Công Khánh / Codex and reviewed by Trần Lê Hải and Group 09 on 21 November 2026. PA4 update: performed by Codex for Yelgsef; reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

**Actor** · Rider. **Requirements** · FR-05-1 and FR-05-2. **Extension point** · UC11 EP11-A after assigned work loads.

**Description and preconditions** · The signed-in rider opens their current published shift in UC11. The system can recommend only a live assigned stop whose Order is `NEW`, with no active attempt for that Order and no `SUCCESSFUL` or `FAILED` attempt already recorded for that stop. An `ABORTED` attempt alone does not disqualify the stop. If a recommendation is available, UC11 marks it without changing the published sequence. UC14 opens when the rider selects **View reason** at EP11-A; the rider may instead open another eligible stop directly from UC11.

| UC11 context before the extension | Screen |
| --- | --- |
| A recommendation is available. Mark the suggested stop without reordering the list. View reason opens UC14. Selecting another assigned stop directly leaves the published sequence intact. | S14-01, S14-07 |
| Assigned stops remain but there is no recommendation. Keep the list and its stop actions available. The View reason action is unavailable. | S14-10 |
| No eligible stops remain. Show the no-eligible-work state. | S14-03 |

| Step | Basic flow | Screen |
| --- | --- | --- |
| 1 | From the automatically marked suggestion in UC11, select View reason to enter UC14 at EP11-A. | S14-01 |
| 2 | The system shows the suggested stop and the deciding reason from the existing ranking. | S14-02, S14-08, S14-09 |
| 3 | Open the suggested stop or return to the UC11 list to choose another eligible stop. | S14-02, S14-01 |

| Branch | Alternative flow | Screen |
| --- | --- | --- |
| 2b | A delivery window, stop coordinates, or a valid distance anchor is missing. Explain which comparison data is unavailable and rank using the remaining signals. | S14-04 |
| 2c | At least one eligible window is known and all known windows have passed. Show an overdue suggestion and its deciding reason. | S14-05 |
| 2d | The compared signals tie. Use the agreed stable tie-break and show it. | S14-06 |
| 3a | The rider chooses a different eligible stop from the list. Open that stop without changing the shift sequence. | S14-07 |

**Postconditions** · Viewing a suggestion leaves assignment, sequence and attempt state unchanged. Opening a stop leaves attempt creation to the delivery workflow.

**Special requirements** · Use the current clock. Rank windows not yet closed first, then overdue windows, then unknown windows; within known groups use ascending closing time. Then compare priority, distance availability and ascending straight-line distance, published stop sequence, and stable stop ID. The distance anchor is the latest `SUCCESSFUL` or `FAILED` attempt with valid coordinates in this rider's same shift. The implementation does not substitute hub coordinates: if no such attempt exists, or a candidate has no coordinates, distance is unavailable and the remaining ranking signals apply. Display the deciding comparison and missing inputs. A rider's alternative choice does not reorder the shift.

| Deciding signal | Example reason shown | Screen |
| --- | --- | --- |
| Delivery-window urgency | Earliest closing window at 10:30. | S14-02 |
| Priority | Higher priority among stops with the same closing time. | S14-08 |
| Distance | Closest of the tied stops with known distance. | S14-09 |
| Missing fields | No delivery window or distance available. Ranked by the remaining known signals and planned order. | S14-04 |
| All windows passed | Earliest missed window closed at 09:15. | S14-05 |
| Stable final tie | Equal urgency, priority and distance. This stop comes first in the planned order. | S14-06 |

![S14-01 · UC11 assigned stops with VL-0124 marked as suggested and a View reason action](prototypes/UC14/S14-01-stops.png)
![S14-02 · Recommendation explanations](prototypes/UC14/S14-02-reasons.png)
![S14-03 · No eligible stops](prototypes/UC14/S14-03-empty.png)
![S14-04 · Missing input](prototypes/UC14/S14-04-fallback.png)
![S14-05 · Overdue work](prototypes/UC14/S14-05-overdue.png)
![S14-06 · Stable tie-break](prototypes/UC14/S14-06-tie.png)
![S14-07 · Rider chooses a different stop](prototypes/UC14/S14-07-choice.png)
![S14-08 · Priority decides the suggestion](prototypes/UC14/S14-08-priority.png)
![S14-09 · Distance decides the suggestion](prototypes/UC14/S14-09-distance.png)
![S14-10 · UC11 retains both openable assigned stops when no recommendation is available](prototypes/UC14/S14-10-no-suggestion.png)

## Decision log
PA3 baseline attribution: Performed by: Phạm Công Khánh / Codex. Reviewed by: Trần Lê Hải and Group 09 (21 November 2026). Edited by: Codex. PA4 revision: performed by Codex (AI-assisted for Yelgsef); reviewed by Trần Lê Hải (approved; requester confirmation recorded on 3 December 2026); edited by Codex.

| Decision | Rule and rationale | Confirmation |
| --- | --- | --- |
| Rider count and overlap | One active rider per shift. Reject time-window overlap for that rider in the same hub to prevent conflicting work. Adjacent non-overlapping shifts are allowed. | Khánh · 19 November 2026 |
| Capacity | Sum the planned stops’ parcel weights in kilograms. Require a configured positive rider capacity, warn during selection and block publication or a published change above capacity. This keeps an editable draft useful without assigning an overloaded shift. | Khánh delegation · 19 November 2026 |
| Eligible orders | Select same-hub validated NEW orders that are not already assigned to another shift. Exclude CANCELLED orders. Keep shift assignment and DeliveryAttempt state separate from Order status. Reconcile future post-attempt eligibility with UC13. | Khánh delegation and BOOYAH-20 · 19 November 2026 |
| Publication | Show the assigned rider only their own published shift, ordered assigned stops and the details needed for delivery under the role policy. Draft work stays in the dispatcher view. | Khánh · 19 November 2026 |
| Post-publication edits | Lock any change that would move an active attempt. Recheck both shifts on a move and commit the transfer together. Completed shifts are read-only. A terminal failed attempt awaits BOOYAH-14/UC13 resolution before it can become eligible for new work. | Khánh delegation · 19 November 2026 |
| Ranking and ties | Compare delivery-window group and closing time, then priority and distance. Missing values fall through to the remaining signals. Use published sequence, then stable stop ID for a repeatable tie-break. Preserve the rider’s choice of another eligible stop. | Khánh delegation · 19 November 2026 |

PA3 provenance: Trần Lê Hải and Group 09 reviewed the 29 synthetic Light-mode design screens on 21 November 2026. They remain design examples in this PA4 document, not captures of the current UI. The requester confirmed on 3 December 2026 that Trần Lê Hải reviewed and approved the PA4 document.

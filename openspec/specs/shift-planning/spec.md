# shift-planning Specification

## Purpose

Enable a Hub Dispatcher to plan, order, preview, and publish same-hub delivery shifts, revise published assignments safely without corrupting active delivery work, and allow an assigned Rider to reload their published stop sequence.

## Requirements

### Requirement: Guard shift planning and rider views by role and hub

The system SHALL authenticate and authorize every shift planning, adjustment, and rider shift page or endpoint using server-resolved user role and hub membership (UC09, UC10, BOOYAH-38). Administrator accounts MUST NOT implicitly inherit Dispatcher or Rider permissions, cross-hub Dispatcher access MUST be rejected, and an unauthorized Rider MUST receive a generic denial without exposing target shift or stop details.

#### Scenario: Unauthenticated, Administrator, and wrong-role callers are denied

- **WHEN** an unauthenticated user, an Administrator, or a Rider requests a Dispatcher shift planning or adjustment endpoint, or a Dispatcher or Administrator requests a Rider shift endpoint
- **THEN** unauthenticated callers receive 401 and authenticated wrong-role or hub-less callers receive 403
- **AND** no shift or order data is returned

#### Scenario: Cross-hub Dispatcher and unassigned Rider access are blocked

- **WHEN** a Dispatcher requests or mutates a shift, rider, or order belonging to another hub, or another Rider directly requests a stop assigned to a different Rider
- **THEN** the cross-hub Dispatcher request is rejected (404 for target shift/order or 400/403 for ineligible payload) without modifying either hub
- **AND** the unassigned Rider receives 403 with a generic `FORBIDDEN` code and zero target details

### Requirement: Validate shift interval and eligible planning pool

The system SHALL require a valid shift time window (`endsAt > startsAt` in `Asia/Ho_Chi_Minh` or UTC) before listing available riders and SHALL restrict the planning pool to same-hub `NEW` orders that have neither a live shift assignment nor prior delivery attempt history (UC09 steps 1–2, branches 1a/2a, BOOYAH-38 D3).

#### Scenario: Missing or invalid shift times lock rider selection [S09-08]

- **WHEN** the Dispatcher omits start or end time or enters an end time not strictly after start time
- **THEN** the system rejects the interval, retains editable time inputs, and prevents rider selection until a valid interval is supplied

#### Scenario: Eligible order pool excludes assigned, cancelled, and attempted orders [S09-04]

- **WHEN** the Dispatcher opens planning for a hub containing `NEW` unassigned orders, `CANCELLED` orders, orders on live shift stops, orders with delivery attempt history, and other-hub orders
- **THEN** only same-hub `NEW` orders with no live shift assignment and no recorded delivery attempts appear as eligible
- **AND** if zero eligible orders exist, an empty-pool state is shown with a way to return to shifts

### Requirement: Enforce rider availability, capacity, and overlap rules

The system SHALL assign exactly one active same-hub Rider with a configured positive weight capacity per shift, reject overlapping shifts for that Rider in the same hub while allowing adjacent non-overlapping windows, and block publication whenever total selected parcel weight exceeds the Rider's capacity (UC09 branches 2b/3a, Decision log).

#### Scenario: Inactive or overlapping rider is rejected while adjacent windows succeed [S09-05]

- **WHEN** the Dispatcher attempts to assign or publish a shift for an inactive rider, a rider in another hub, a rider without positive capacity, or a rider already assigned to a published shift whose interval overlaps `(startsAt, endsAt)`
- **THEN** the system rejects the assignment and keeps selected orders editable
- **AND** a shift whose start time equals the previous shift's end time (or end equals next start) is accepted as non-overlapping

#### Scenario: Over-capacity draft warns and blocks publication [S09-05]

- **WHEN** the sum of selected parcel weights in kilograms exceeds the selected rider's configured capacity
- **THEN** the interface shows the weight excess warning and blocks publication
- **AND** an API attempt to publish an overloaded shift fails with a capacity error without publishing

### Requirement: Reorder stops, preview route with map fallback, and publish shift

The system SHALL let a Dispatcher reorder selected stops interactively and via keyboard controls, display a route overview that stays usable when coordinates or map tiles are unavailable, reject empty or stale publications, and persist a single `PUBLISHED` shift sequence visible to the assigned Rider upon reload (UC09 steps 3–5, branches 4a/4b, AC1).

#### Scenario: Stop reordering and publication persist across Dispatcher and Rider reloads [S09-01, S09-02, S09-03]

- **WHEN** a Dispatcher selects valid same-hub orders, moves a stop up or down in the sequence (including via keyboard controls), and publishes the shift
- **THEN** the shift transitions to `PUBLISHED` with sequential 1-based live stops and a publication timestamp
- **AND** when the assigned Rider loads and reloads their published shift view, only their own `PUBLISHED` shift and the exact persisted stop sequence are returned, while an unassigned Rider receives an empty shift result

#### Scenario: Route overview remains usable when coordinates or map preview fail

- **WHEN** one or more selected orders lack coordinates or the external map tile layer cannot be reached
- **THEN** the route overview identifies missing-coordinate stops or displays a degraded map notice
- **AND** stop reordering and shift publication remain fully operational without requiring map availability

#### Scenario: Zero-order or stale-version publication is rejected [S09-06, S09-07]

- **WHEN** the Dispatcher attempts to publish a shift with zero orders or with an outdated draft version or concurrently claimed order
- **THEN** zero-order publication is rejected while keeping the draft editable
- **AND** stale publication fails with 409 conflict without overwriting newer data and offers a reload of the latest state

### Requirement: Safely revise published shifts post-publication

The system SHALL support post-publication rider replacement, atomic stop transfer between two same-hub published shifts, and stop removal with history preservation, while keeping `COMPLETED` shifts read-only, rejecting invalid/over-capacity/stale edits without corruption, and discarding aborted confirmations (UC10 steps 1–4, branches 1a/2a/2b/2c/3a/3b, AC2).

#### Scenario: Completed shifts are read-only [S10-04]

- **WHEN** a Dispatcher opens a shift in `COMPLETED` state or calls a mutation endpoint on it
- **THEN** the interface presents the shift as read-only with adjustment controls disabled
- **AND** any server mutation request against a `COMPLETED` shift is rejected with 409 without modifying the shift or stops

#### Scenario: Rider replacement updates assignment or rejects ineligible candidates [S10-07, S10-10, S10-11]

- **WHEN** a Dispatcher confirms replacing the rider on an unlocked `PUBLISHED` shift with an eligible active same-hub rider having sufficient capacity and no time overlap
- **THEN** the shift's assigned rider and capacity snapshot update atomically and its version increments
- **AND** if the replacement rider is inactive, cross-hub, overlapping, or under-capacity, the server rejects the request and preserves the current assignment unchanged

#### Scenario: Atomic stop transfer moves a stop between same-hub published shifts [S10-01, S10-02, S10-03]

- **WHEN** a Dispatcher transfers an eligible stop from source shift A to same-hub `PUBLISHED` destination shift B supplying both expected versions and destination B has enough capacity
- **THEN** in a single transaction the source stop is soft-released (`releasedAt` set) and remaining source stops re-compact sequentially, while a new live stop is appended to destination B and both shift versions increment
- **AND** reloading both source and destination shifts shows zero double ownership and exact updated stop sequences
- **AND** if the destination shift is cross-hub, over-capacity, non-published, or either version is stale, both shifts remain completely unchanged

#### Scenario: Stop removal releases order back to eligible pool while retaining history [S10-08, S10-09]

- **WHEN** a Dispatcher confirms removing an unattempted stop from a `PUBLISHED` shift
- **THEN** the live `ShiftStop` row is retained with a non-null `releasedAt` timestamp, remaining stops re-compact sequentially, and the `NEW` order becomes eligible for planning again
- **AND** dismissing a confirmation dialog for rider replacement, stop transfer, or stop removal sends no mutation and leaves all shifts unchanged

### Requirement: Serialize concurrent delivery attempt Start and shift reassignment

The system SHALL lock affected orders, shifts, and stops in a deterministic transaction order so that active delivery attempts lock conflicting shift mutations and committed shift reassignments cause stale attempt Starts to be rejected without double ownership or corrupted state (UC10 branch 2a/3a, AC3, BOOYAH-38).

#### Scenario: Active attempt Start commits before reassignment [S10-05, AC3 Ordering A]

- **WHEN** a Rider starts a delivery attempt (`STARTED` or `ARRIVED`) on a published stop before a Dispatcher submits a stop transfer, stop removal, or rider replacement affecting that stop
- **THEN** the conflicting reassignment is rejected with 409 (`ACTIVE_ATTEMPT_LOCK`)
- **AND** the shift assignment, stop sequence, and active delivery attempt remain intact

#### Scenario: Shift reassignment commits before stale Start [S10-06, AC3 Ordering B]

- **WHEN** a Dispatcher commits a stop transfer, stop removal, or rider replacement incrementing the shift version before a Rider submits a Start using the prior shift or stop version
- **THEN** the stale Start is rejected with 409 (`STALE_ASSIGNMENT`)
- **AND** no delivery attempt is created for the stale request

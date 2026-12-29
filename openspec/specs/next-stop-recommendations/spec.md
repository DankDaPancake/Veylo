# next-stop-recommendations Specification

## Purpose

Help the assigned Rider choose an eligible next stop using repeatable, explained ranking while preserving the published sequence and delivery workflow.

## Requirements

### Requirement: Recommend only currently eligible assigned work

The system SHALL recommend only live stops in the authenticated Rider's same-hub published shift that are eligible for a new Start under existing delivery rules. It MUST exclude non-NEW orders, active attempts and stops with a SUCCESSFUL or FAILED attempt. Aborted-only history SHALL remain eligible when the assignment and order still qualify.

#### Scenario: Mixed eligibility
- **WHEN** a published shift contains NEW stops A with no attempt, B with only ABORTED attempts, C with STARTED, D with ARRIVED, E with FAILED, F with SUCCESSFUL, and G with CANCELLED order status
- **THEN** only A and B are ranked; C and D retain their existing resume actions; E, F and G are not suggested
- **AND** a released stop or a NEW order's old failed stop remains excluded after redispatch; its new live stop can qualify independently

#### Scenario: Scope and authorization
- **WHEN** an anonymous, expired-session, Administrator, Dispatcher, other Rider or other-hub caller requests the shift recommendation
- **THEN** existing sign-in/access-denied behavior applies before any ranking or assignment detail is exposed
- **AND** DRAFT and COMPLETED shifts are not exposed as Rider published work

### Requirement: Rank windows before priority and distance

The ranking SHALL use one reference instant: known closing times at or after it, then known overdue closing times, then unknown windows. Within known groups it SHALL use ascending closing time; ties then use HIGH before NORMAL, ascending comparable straight-line distance with known before unavailable, ascending published sequence, then stable stop ID. Window opening time MUST NOT introduce another ranking signal.

#### Scenario: Exact closing boundary and future opening
- **WHEN** reference time is 2026-12-01T10:00:00+07:00 and stops have closes A=10:00:00, B=10:00:00.001, C=09:59:59.999, D=unknown, and E=11:00 with a future opening at 10:30 on that day
- **THEN** ranking is A, B, E, C, D regardless of priority, distance or published sequence
- **AND** A is not overdue; E remains eligible for ranking even though its window has not opened

#### Scenario: All known windows are overdue
- **WHEN** the same reference time compares A closing 09:15, B closing 09:30, and C without a window
- **THEN** ranking is A, B, C and the suggestion explains the earliest missed window at 09:15

#### Scenario: Priority wins over distance
- **WHEN** A and B close at 10:30, A is HIGH with unavailable distance and B is NORMAL at zero distance
- **THEN** A precedes B and the deciding reason is higher priority among equal closing windows

#### Scenario: Comparable distance and missing coordinates
- **WHEN** A, B, C have equal closing times and priority and distances A=200 metres, B=100 metres, C=unavailable
- **THEN** ranking is B, A, C and B's deciding reason is closer distance
- **AND** if A and B have equal distance, either precedes C because its distance is known, with that distinction explained when it decides the suggestion

#### Scenario: Missing windows fall through
- **WHEN** A, B, C all lack windows, A is HIGH with unavailable distance, B is NORMAL with known distance and C is NORMAL with unavailable distance
- **THEN** ranking is A, B, C; A's reason is higher priority and its missing window and distance are disclosed

### Requirement: Use an honest recorded reference point

Distance SHALL use the latest finished SUCCESSFUL or FAILED attempt with usable order coordinates in the Rider's current shift and hub, belonging to that Rider, by completion time. ABORTED and active attempts SHALL be excluded. Without such history it SHALL use available configured hub coordinates, otherwise unavailable distance. The UI MUST describe completion coordinates as an estimate, not live GPS or proof of arrival.

#### Scenario: Completion time and failed-before-arrival estimate
- **WHEN** SUCCESSFUL A finished at 09:10, FAILED B finished at 09:20 without arrival, and ABORTED C finished at 09:30, all with coordinates
- **THEN** B supplies the reference even if A started later than B, and the explanation labels the reference as estimated from the last completed delivery attempt
- **AND** C does not replace B

#### Scenario: Latest completion has no coordinates
- **WHEN** the latest finished attempt lacks either coordinate and an older qualifying completion has both
- **THEN** the older qualifying completion supplies the reference
- **AND** released historical stops in the current shift can supply a reference without becoming candidates

#### Scenario: Reference fallback
- **WHEN** no qualifying completion exists
- **THEN** available configured hub coordinates supply the reference, or every candidate distance is unavailable if the hub has none
- **AND** ranking still uses windows, priority, published sequence and ID without inventing coordinates

### Requirement: Deterministic ties and missing input behavior

For identical input and reference time, ranking and reason SHALL be identical regardless of input array order. Remaining ties SHALL use ascending published sequence then ordinal stable stop ID. Missing or unusable optional window/coordinate data SHALL be disclosed and handled as unavailable. Ranking MUST NOT mutate its inputs or persist any sequence, assignment or attempt changes.

#### Scenario: Full tie
- **WHEN** A and B have identical windows, priority and coordinates, with sequences A=2 and B=1
- **THEN** ranking is B, A and the deciding reason is earlier published sequence
- **AND** if their sequences also tie, IDs `stop-a` and `stop-b` rank `stop-a` first with stable ID as the deciding reason

#### Scenario: No reference and no windows
- **WHEN** A and B have unknown windows and distances, equal priority, and sequences A=2 and B=1
- **THEN** ranking is B, A; the reason identifies published sequence and discloses both unavailable window and distance

#### Scenario: Invalid optional coordinates
- **WHEN** a coordinate pair is partial, nonfinite or outside latitude [-90,90] or longitude [-180,180]
- **THEN** it is treated as unavailable, never zero distance
- **AND** valid (0,0) and identical coordinates produce a known zero distance

#### Scenario: Repeatable ordering
- **WHEN** the same candidate set is ranked repeatedly with reversed or shuffled input and the same reference instant
- **THEN** the complete ordered IDs and reason data are equal and original input order and values are unchanged

### Requirement: Explain the suggestion without controlling Rider choice

The canonical Rider shift page SHALL mark the suggested stop in the unchanged published list and provide an accessible View reason action. The explanation SHALL identify the first deciding signal against the next-ranked eligible stop and missing inputs affecting that comparison. A sole eligible stop SHALL be described as the only eligible stop. Selection MUST retain existing stop navigation and Start authorization.

#### Scenario: View reason and choose another stop
- **WHEN** the published list is A, B, C and B wins the ranking
- **THEN** the list remains A, B, C, B is marked Suggested, and View reason reveals B's deciding signal
- **AND** selecting A still opens A with no attempt created and no published sequence changed

#### Scenario: One eligible stop
- **WHEN** A is the only eligible stop
- **THEN** A is suggested with reason Only eligible stop and any missing window/distance disclosed, without claiming it beat another stop

#### Scenario: Empty and unavailable recommendation
- **WHEN** no eligible stop exists
- **THEN** no suggestion or View reason action is shown and the page distinguishes remaining in-progress work from no eligible work
- **AND** when recommendation calculation alone is unavailable, loaded assignments and stop actions remain usable, with a recommendation-unavailable message and no stale suggestion

#### Scenario: Refresh after delivery or assignment change
- **WHEN** a completion, abort, cancellation, transfer or redispatch changes the next authorized shift read
- **THEN** the suggestion is recomputed using the new snapshot and one new reference time
- **AND** a stale suggested stop cannot bypass existing Start version and eligibility checks

### Requirement: Reproducible ranking and performance evidence

Verification SHALL include 100 synthetic orders with explicit expected ranking and reason results specified independently of the production comparator. The engine-only benchmark SHALL report p95 at most 500 ms, excluding UI, database access and fixture setup, with reproducible command, reference time, environment, warmup and measured sample counts. Evidence MUST report measured results and failures honestly.

#### Scenario: Oracle agreement
- **WHEN** the fixed 100-order fixture is evaluated at its recorded reference instant
- **THEN** all 100 ordered IDs and expected winning reason match the independent oracle; named boundary cases also match their specified reasons
- **AND** generating expected results by sorting with the implementation under test does not satisfy this check

#### Scenario: Engine budget
- **WHEN** 100 warmup calls and then 1000 individually timed full engine calls rank that fixture
- **THEN** the sorted measured durations' nearest-rank 95th percentile (sample 950, one-based) is recorded with environment and command and must not exceed 500 ms
- **AND** an exceeding result fails verification rather than being omitted or described as passing

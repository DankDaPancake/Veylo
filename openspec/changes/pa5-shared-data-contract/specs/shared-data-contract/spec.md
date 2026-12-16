## ADDED Requirements

### Requirement: Versioned synthetic handoff
The shared example set SHALL identify its contract version and source baseline, use stable synthetic keys, and declare the outcomes for success, missing information, timeout or retry and empty scope.

#### Scenario: Consumer opens the example set
- **WHEN** an F01, F06, F08 or QA consumer loads the versioned fixture
- **THEN** the consumer can resolve the same entity keys and expected results without a shared database or live AI call

#### Scenario: A fixture is reused across features
- **WHEN** a consumer refers to a user, order, shift, stop, note or audit actor by fixture key
- **THEN** the key resolves within the same version and its hub and role remain explicit

### Requirement: Identity and audit examples
The contract SHALL represent Administrator, Dispatcher, Rider, inactive-account and out-of-hub test cases. The audit examples SHALL preserve action type, immutable actor ID, resource ID and UTC timestamp for guide publication, shift reassignment and delivery-attempt logging.

#### Scenario: A scope boundary is exercised
- **WHEN** a consumer uses an inactive rider or a rider from the authorization-test hub to read the operating hub's guide
- **THEN** the example expects denial and no disclosure of guide content

#### Scenario: An account lacks authority for the requested workspace
- **WHEN** an inactive Administrator requests staff administration or an active Administrator requests the Dispatcher order list
- **THEN** the example expects denial in each case

#### Scenario: An operational event is checked
- **WHEN** QA checks a guide publication, shift reassignment or delivery-attempt event in the synthetic example
- **THEN** the expected audit record includes the actor ID, event type, affected resource ID and UTC timestamp

#### Scenario: A Dispatcher transfers a stop before its first attempt
- **WHEN** a Dispatcher transfers an eligible NEW Order between published shifts in the same hub
- **THEN** the example records a released source stop and an active destination stop on the same Order, with the destination stop referenced by the reassignment event

### Requirement: Note and draft preparation outcomes
The contract SHALL retain the raw note and its hub and location key throughout preparation. A successful normalization or a result with uncertainty can supply a private draft for review. Timeout SHALL leave the source intact and permit manual drafting, without producing a publication.

#### Scenario: Normalization succeeds
- **WHEN** the adapter returns a structured candidate consistent with the source
- **THEN** F06 can stage the draft for Dispatcher review and the published guide remains unchanged

#### Scenario: Required facts are missing
- **WHEN** the source omits a relevant access fact
- **THEN** the candidate retains the supported facts, flags the missing fact and leaves publication to Dispatcher review

#### Scenario: Preparation times out
- **WHEN** the agreed preparation timeout is reached
- **THEN** the result carries no AI draft, the raw note stays readable, and the Dispatcher can draft manually

#### Scenario: A Dispatcher rejects a draft
- **WHEN** the Dispatcher rejects a draft revision with a reason
- **THEN** the review records the revision, Dispatcher, decision time and reason, preserves the raw note and current publication, and denies access to the rejected draft when a Rider from the same hub requests it

### Requirement: Retry and historical reporting examples
The reporting fixture SHALL preserve Order, ShiftStop and DeliveryAttempt identities separately. The contract SHALL identify missing historical timestamps explicitly and preserve separate Order and Attempt counts.

#### Scenario: An order is retried on a later shift
- **WHEN** a reporting consumer reads one failed attempt and one successful attempt for the same Order across two shifts
- **THEN** the counts are one Order, two attempts, one failure and one success, with each attempt attributed to its original shift

#### Scenario: The scope includes only the retry shift
- **WHEN** the consumer selects the retry shift or its Rider, excluding the shift and Rider of the first Start
- **THEN** the first-Start Order cohort is empty and the retry remains in the selected scope's attempt outcomes

#### Scenario: The cutoff precedes the successful retry
- **WHEN** the cutoff falls after the failed attempt and before the successful retry
- **THEN** the Order remains in the first-Start cohort with zero delivered Orders at that cutoff

#### Scenario: A historical outcome lacks a timestamp
- **WHEN** the historical read example lacks an outcome time
- **THEN** the example excludes it from the selected outcome window and duration average, and identifies the missing timestamp

#### Scenario: The selected scope has no eligible data
- **WHEN** the authorized filter excludes every fixture record
- **THEN** the Order and Attempt counts are zero and rates and average duration are unavailable

### Requirement: Baseline and migration verification
The change SHALL preserve PA4 records in the upgrade lane, use isolated synthetic databases, and verify replay of the approved seed. Applying a PA5 schema delta requires a recorded approval for that delta.

#### Scenario: A clean database is prepared
- **WHEN** the approved migrations and seed run on a new disposable database
- **THEN** the expected synthetic entities are readable and replay retains their stable identities

#### Scenario: A PA4-seeded database is upgraded
- **WHEN** the approved PA5 migrations run over a PA4-seeded database
- **THEN** the pre-migration order, shift, stop and attempt IDs and their relationships remain readable

### Requirement: Storage integrity for guide publication and preparation
The database SHALL permit at most one current publication per hub and address, preserve preparation history, protect versioned Rider projections, and reject blank or over-limit stored guide input.

#### Scenario: Competing publications for the same address
- **WHEN** two writes would create current versions for the same hub and address
- **THEN** at most one succeeds; replacing a current version and moving the Rider projection can commit together in one transaction

#### Scenario: Historical preparation or projection is removed
- **WHEN** a write tries to change or remove a preparation or delete a versioned Rider projection
- **THEN** the database rejects it; the rule does not prevent deletion of an unversioned PA4 projection

#### Scenario: Stored guide input is invalid
- **WHEN** a location, address key, raw note, title or guidance is blank by the database whitespace check, or a location, raw note, title or guidance exceeds 200, 500, 120 or 1,000 Unicode code points respectively
- **THEN** the database rejects the write without modifying raw evidence

### Requirement: Shared integration readiness
The shared seed SHALL expose the agreed synthetic inputs to integrated QA. Common navigation may link to a feature after the owning route exists, its role rules are known and its integration check passes.

#### Scenario: A feature route has yet to land
- **WHEN** the owning PA5 feature route is unavailable
- **THEN** existing PA4 navigation remains usable and the proposed route stays in integration planning

#### Scenario: A user opens a guide workspace from a shared entry point
- **WHEN** an authorized user uses the guide workspace links described in the [location-guides specification](../../../../specs/location-guides/spec.md#requirement-persistent-postgresql-storage-transactional-n18-audit-and-shared-navigation)
- **THEN** Home (`/`) links to both guide workspaces, `/dispatch` links to `/dispatch/guides`, and `/rider` links to `/rider/guides`; each destination enforces its existing role guard

The shared entry-point scenario does not prescribe links in the Orders or Shifts sidebar. Dispatcher reporting remains available from `/dispatch`.

#### Scenario: The F07 adapter is supplied
- **WHEN** the F07 owner delivers the typed interface and outcome examples
- **THEN** T02 and F06 compare the handoff examples with that interface and verify success, missing-fact and timeout against the integrated build

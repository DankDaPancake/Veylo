# Spec Delta

## Purpose

Enable active Delivery Riders to search, view, and preview same-hub published location guides and submit raw field notes, while enabling active Hub Dispatchers to prepare, manually draft, review, edit, approve, or reject location guides through decoupled persistence, AI normalization, and audit boundaries.

## ADDED Requirements

### Requirement: Rider published guide search, direct view, and stop preview (UC15)

The system SHALL allow an active Rider to search same-hub published guides (including off shift), open full guides or superseded-version redirects with update notices, and launch them from an assigned-stop preview with Back navigation. Rider views MUST expose only reusable building guidance and exclude raw notes, drafts, uncertainty flags, recipient details, access codes, orders, and proof photos.

#### Scenario: Active Rider searches and reads same-hub published guides off shift

- **WHEN** an active Rider with no active shift searches for a published location guide in their assigned hub
- **THEN** the system returns matching current published guides in that hub
- **AND** opening a result displays the current building guidance without granting access to any shift, order, or delivery record

#### Scenario: Superseded guide link resolves to current published version

- **WHEN** an active same-hub Rider opens a direct link to a superseded version of a location guide that still has an active current version
- **THEN** the system displays the current published version together with an update notice indicating the prior version was superseded

#### Scenario: Rider opens assigned-stop preview and navigates back

- **WHEN** an active Rider opens an assigned stop that matches a current published guide in their hub and selects Open full guide
- **THEN** the stop view displays the published guidance preview while keeping delivery controls usable
- **AND** the full-guide view provides a validated Back link back to the originating assigned stop

#### Scenario: Missing, cross-hub, draft, or rejected guide is requested

- **WHEN** no current guide exists or a Rider requests a cross-hub, unapproved draft, or rejected guide via search, stop preview, or direct link
- **THEN** search and stop preview omit the restricted item while remaining usable
- **AND** a direct guide request returns a generic unavailable response without revealing restricted content

### Requirement: Rider raw location note capture and idempotent retry (UC16)

The system SHALL allow an active Delivery Rider in their hub to capture a raw field note linked to a normalized location address key after presenting a warning against personal recipient data and access codes. Trimmed note text MUST contain between 1 and 500 characters inclusive, MUST be persisted before any AI normalization runs, and MUST support safe idempotent retry without duplicating logical submissions.

#### Scenario: Rider submits a valid raw location note

- **WHEN** an active Rider submits a location and a note whose trimmed length is between 1 and 500 characters
- **THEN** the system persists the raw note linked to the Rider's hub, author identity, and normalized address key without calling AI preparation
- **AND** returns confirmation with the saved note identifier

#### Scenario: Empty, over-limit, or invalid note preserves form state

- **WHEN** the Rider submits whitespace-only text, trimmed text exceeding 500 characters, or an invalid payload
- **THEN** the system rejects the request with a structured validation error
- **AND** the UI retains the entered location and note text so the Rider can correct or retry

#### Scenario: Duplicate retry with identical client request key

- **WHEN** the Rider retries the same submission with the same client request key and identical note payload after an interrupted response
- **THEN** the system returns the originally persisted raw note without creating a second note record
- **AND** rejects a conflicting reuse of the same client request key for different note text with a conflict response

### Requirement: Dispatcher AI preparation adapter boundary and manual fallback (UC18)

The system SHALL allow an active Hub Dispatcher to inspect same-hub saved raw notes and invoke an abstract AI normalization boundary supporting `success`, `missing-fact`, and `timeout` outcomes aligned with `pa5-shared-data-contract-v0.1.json`. Raw notes MUST remain intact across all outcomes, and manual drafting from the preserved source MUST remain available whenever AI times out, fails, or is skipped.

#### Scenario: Normalization succeeds or flags missing facts

- **WHEN** the normalization adapter returns `success` or `missing-fact` for a saved raw note
- **THEN** the system stores the preparation outcome and creates a private unapproved draft linked to the source note
- **AND** surfaces extracted facts and any flagged missing-context uncertainty items for Dispatcher comparison against the verbatim raw note

#### Scenario: Normalization times out or fails safely

- **WHEN** the normalization adapter returns `timeout` or encounters an error
- **THEN** the system records the preparation failure outcome, leaves any existing published guide unchanged, and preserves the raw note
- **AND** allows the Dispatcher to open and save a manual draft immediately from the preserved source note

### Requirement: Dispatcher draft editing, explicit approval, rejection, and concurrency review (UC18)

The system SHALL require explicit Hub Dispatcher action to edit, reject with a mandatory reason, or approve and publish a location guide draft. Approval MUST create a new current published guide version linked to its source provenance, supersede any previous current version for the same hub and address key, reject stale draft revisions or stale published versions without overwriting newer state, and reject client-supplied actor or reviewer identities.

#### Scenario: Dispatcher edits and explicitly approves a draft

- **WHEN** an active same-hub Dispatcher edits a private draft (optional) and explicitly approves it with matching expected draft revision and expected published version
- **THEN** the system marks the draft approved, publishes a new current guide version (superseding any previous current version), retains provenance to the source note and draft revision, and records the session actor as publisher

#### Scenario: Dispatcher rejects a draft with a mandatory reason

- **WHEN** an active same-hub Dispatcher rejects an unapproved draft with a non-empty reason
- **THEN** the system records the rejection decision, reviewer identity, UTC timestamp, and reason
- **AND** preserves both the raw note and any existing published guide unchanged while keeping the rejected draft inaccessible to Riders

#### Scenario: Stale draft revision or concurrent published guide change blocks publication

- **WHEN** another Dispatcher has already reviewed or updated the draft or published a newer guide version for the same location before the current Dispatcher submits
- **THEN** the system rejects the mutation with a conflict response
- **AND** the UI preserves unsaved local edits and lets the Dispatcher reload and compare the latest state

### Requirement: Active role, hub authorization, and audit hook enforcement

The system SHALL authorize every F06 route using server-resolved active session state, role, and hub assignment. Administrators MUST NOT implicitly inherit Dispatcher or Rider access, inactive, hub-less, or cross-hub callers MUST be denied, and approved publications MUST emit an immutable `guide-publication` audit event with session actor ID, hub ID, resource ID, and server UTC timestamp.

#### Scenario: Unauthorized, inactive, Administrator, or cross-hub actors are denied

- **WHEN** an unauthenticated caller, an active or inactive Administrator, an inactive Rider, an inactive Dispatcher, a Rider calling Dispatcher routes, a Dispatcher calling Rider routes, or a cross-hub caller requests an F06 operation
- **THEN** unauthenticated callers receive 401 (or sign-in redirect on page routes) and authenticated unauthorized or inactive callers receive 403 (or generic unavailability on cross-hub Rider direct lookups)
- **AND** no private drafts, raw notes, or cross-hub guides are disclosed

#### Scenario: Guide publication emits an immutable audit hook event

- **WHEN** an active Dispatcher successfully approves and publishes a location guide
- **THEN** the audit hook records an append-only `guide-publication` event with the authenticated session actor ID, hub ID, published guide ID, and server-generated UTC timestamp

### Requirement: Decoupled Phase 1 contract readiness and UC09 regression cases

The system SHALL isolate persistence, AI normalization, and audit side effects behind typed interfaces backed in Phase 1 by `docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json` (`v0.1.1`) and read-only PA4 `PublishedGuide` compatibility without modifying the shared database schema, shared seeds, or shared navigation. The change SHALL also deliver at least 10 functional test cases for `UC09` in `docs/test/PA5-UC09-cases.md` for `BOOYAH-52` consolidation.

#### Scenario: Phase 1 operates without shared Prisma schema changes

- **WHEN** the Phase 1 verification suite and application build run against the PA4 baseline schema
- **THEN** all F06 unit, contract, authorization, concurrency, and HTTP checks pass using fixture-backed adapters and read-only PA4 guide compatibility
- **AND** shared schema, migrations, seeds, and navigation files remain unmodified

#### Scenario: UC09 functional test cases are ready for BOOYAH-52 handoff

- **WHEN** QA reviews `docs/test/PA5-UC09-cases.md`
- **THEN** the document provides at least 10 structured `UC09` test cases covering basic and alternative flows with preconditions, steps, expected results, and attribution metadata

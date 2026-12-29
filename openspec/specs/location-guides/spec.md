# location-guides Specification

## Purpose

Enable active Delivery Riders to search, view, and preview same-hub published location guides and submit raw field notes, while enabling active Hub Dispatchers to prepare, manually draft, review, edit, approve, or reject location guides through decoupled persistence, AI normalization, and audit boundaries.

## Requirements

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

#### Scenario: Precedence suppresses superseded legacy guidance across all search queries

- **WHEN** an approved F06 guide supersedes a legacy PA4 `PublishedGuide` for the same hub and address key and a Rider searches with a term that matches only the old PA4 text
- **THEN** the system resolves F06 precedence before filtering and omits the superseded PA4 guidance from search results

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

#### Scenario: Correction submitted from a published guide retains canonical location identity

- **WHEN** a Rider opens note submission from a same-hub published guide whose location display label differs from its canonical address key (such as `Atrium A` vs `synthetic-atrium-a`) without changing the location
- **THEN** the system resolves and persists the raw note under that guide's canonical `addressKey` so approval increments the guide version cleanly

#### Scenario: Interrupted 401 submission restores user-scoped note state across reauthentication

- **WHEN** a Rider's note save receives HTTP 401 due to an expired session and the Rider signs back in as the same user
- **THEN** the form restores the pending location, note text, `sourceGuideId`, and original `clientRequestId` for that user so retrying remains idempotent

#### Scenario: Duplicate retry with identical client request key

- **WHEN** the Rider retries the same submission with the same client request key and identical note payload after an interrupted response
- **THEN** the system returns the originally persisted raw note without creating a second note record
- **AND** rejects a conflicting reuse of the same client request key for different note text with a conflict response

### Requirement: Dispatcher AI preparation adapter boundary and manual fallback (UC18)

The system SHALL allow an active Dispatcher to prepare a draft from a saved raw note using the F07 adapter (or opt-in fixture mode), preserving lossless `uncertaintyFlags` (`field`, `kind`, `sourceExcerpt`), explicit error categories, and `requestId` idempotency. Raw notes MUST remain intact across all failures, with manual drafting always available.

#### Scenario: Normalization succeeds or flags structured missing/ambiguous context

- **WHEN** the F07 adapter returns a grounded draft with or without `missing` and `ambiguous` uncertainty flags
- **THEN** the system stores `uncertaintyFlags` and `requestId` on the preparation record and creates a private unapproved draft linked to the source note
- **AND** renders each flag's field, kind, and nullable source excerpt alongside the verbatim raw note

#### Scenario: Normalization fails, times out, or is cancelled safely

- **WHEN** the F07 adapter returns `TIMEOUT`, `INVALID_RESPONSE`, `INVALID_INPUT`, `PROVIDER_UNAVAILABLE`, `PROVIDER_ERROR`, or `CANCELLED` (or throws unexpectedly), OR a Dispatcher cancels an in-flight preparation, opens manual drafting (`Draft manually`), or switches to / edits another draft before AI preparation and its queue refresh finish
- **THEN** the system aborts any in-flight client preparation request and associated queue refresh, ignores stale late preparation or queue-refresh responses and `AbortError` failures so in-progress manual edits and newly saved drafts are not overwritten, records any completed backend cancellation/failure outcome with no draft while leaving any published guide unchanged and preserving the raw note
- **AND** allows the Dispatcher to open and save a manual draft immediately from the preserved source note

#### Scenario: Preparation request key deduplicates retries without re-invoking AI

- **WHEN** a Dispatcher submits draft preparation with a `requestId` that was already recorded for the same hub and note
- **THEN** the system returns the originally recorded preparation and linked draft without invoking the F07 adapter a second time

#### Scenario: Overlapping in-flight preparations with the same requestId coalesce

- **WHEN** multiple overlapping preparation requests arrive concurrently for the same hub, note, and `requestId` across one or more service instances sharing a repository
- **THEN** repository-scoped keyed locking coalesces them before calling F07 normalization, invokes the F07 adapter at most once, and returns the shared persisted preparation and draft to all callers (cross-process horizontal pre-call leasing is deferred beyond PA5 single-instance runtime, while database unique constraints enforce at-most-once persistence)

### Requirement: Dispatcher draft editing, explicit approval, rejection, and concurrency review (UC18)

The system SHALL require explicit Hub Dispatcher action to edit, reject with a mandatory reason, or approve and publish a location guide draft. Approval MUST create a new current published guide version linked to its source provenance, supersede any previous current version for the same hub and address key, reject stale draft revisions or stale published versions without overwriting newer state, and reject client-supplied actor or reviewer identities.

#### Scenario: Dispatcher edits and explicitly approves a draft

- **WHEN** an active same-hub Dispatcher edits a private draft (optional) and explicitly approves it with matching expected draft revision and expected published version
- **THEN** the system marks the draft approved, publishes a new current guide version (superseding any previous current version), retains provenance to the source note and draft revision, and records the session actor as publisher

#### Scenario: Dispatcher rejects a draft with a mandatory reason

- **WHEN** an active same-hub Dispatcher rejects an unapproved draft with a non-empty reason
- **THEN** the system records the rejection decision, reviewer identity, UTC timestamp, and reason
- **AND** preserves both the raw note and any existing published guide unchanged while keeping the rejected draft inaccessible to Riders

#### Scenario: Manual drafting starts empty and publication blocks private details

- **WHEN** a Dispatcher opens manual drafting for a raw note or attempts to publish a draft whose title, guidance, location, or `addressKey` still contains private door/access codes, phone numbers, email addresses, order codes, or recipient names
- **THEN** manual guidance initializes empty while keeping the verbatim raw note in the source panel, and approval returns `400 PRIVATE_CONTENT_BLOCKED` until private details are removed (or the affected draft is rejected) without exposing them to Riders

#### Scenario: Title-only or partial draft edits preserve structured uncertainty flags

- **WHEN** a Dispatcher edits only a draft's title or guidance (or edits structured `uncertaintyFlags` whose excerpts contain commas)
- **THEN** unchanged uncertainty fields are omitted from the update payload and each flag's `field`, `kind`, and full `sourceExcerpt` survive save and queue reload intact

#### Scenario: Stale draft revision or concurrent published guide change blocks publication

- **WHEN** another Dispatcher has already reviewed or updated the draft or published a newer guide version for the same location before the current Dispatcher submits
- **THEN** the system rejects the mutation with HTTP 409
- **AND** the UI preserves unsaved local edits while loading the latest server revision for side-by-side comparison, keeping the conflict alert and retry control if reload fails

#### Scenario: Fresh queue revisions and editor fields remain paired

- **WHEN** preparation, manual creation or saving returns an older draft payload than the subsequent queue refresh
- **THEN** the editor uses guidance, uncertainty and revision from the same refreshed draft rather than pairing old fields with the new revision
- **AND** a title-only save omits unchanged guidance and uncertainty so it cannot overwrite a concurrent update
- **AND** a missing draft or failed refresh does not replace the current editor with unrelated or stale fields

#### Scenario: Cancel or rejection editing invalidates a late preparation

- **WHEN** a Dispatcher cancels preparation, switches draft, starts manual drafting, opens rejection or edits an open rejection reason while preparation is in flight
- **THEN** late preparation or queue responses do not overwrite the active editor, selected draft or rejection reason
- **AND** these client controls do not claim to undo a private draft already persisted by the server

### Requirement: Active role, hub authorization, and audit hook enforcement

The system SHALL authorize every F06 route using active session role and hub membership, denying Administrators, inactive, hub-less, and cross-hub callers. Approved publications MUST enforce an atomic publication and `guide-publication` audit boundary so an audit failure rolls back or blocks publication rather than leaving an unaudited guide.

#### Scenario: Unauthorized, inactive, Administrator, or cross-hub actors are denied

- **WHEN** an unauthenticated caller, an active or inactive Administrator, an inactive Rider, an inactive Dispatcher, a Rider calling Dispatcher routes, a Dispatcher calling Rider routes, or a cross-hub caller requests an F06 operation
- **THEN** unauthenticated callers receive 401 (or sign-in redirect on page routes) and authenticated unauthorized or inactive callers receive 403 (or generic unavailability on cross-hub Rider direct lookups)
- **AND** no private drafts, raw notes, or cross-hub guides are disclosed

#### Scenario: Publication rolls back cleanly when audit hook fails

- **WHEN** an active Dispatcher approves a draft and the `guide-publication` audit logger throws or rejects
- **THEN** the system leaves the draft `UNAPPROVED`, leaves published guides unchanged, and lets the Dispatcher retry once the audit logger recovers

#### Scenario: Guide publication emits an immutable audit hook event

- **WHEN** an active Dispatcher successfully approves and publishes a location guide
- **THEN** the audit hook records an append-only `guide-publication` event with the authenticated session actor ID, hub ID, published guide ID, and server-generated UTC timestamp

#### Scenario: Concurrent draft approvals produce at most one publication audit event

- **WHEN** two approval requests race concurrently against the same draft revision or current guide version in either Prisma or fixture mode
- **THEN** exactly one approval publishes and emits one `guide-publication` audit event pointing to the winning guide while the competing request returns a 409 conflict without emitting any ghost audit record

### Requirement: Persistent PostgreSQL storage, transactional N18 audit, and shared navigation

The system SHALL persist F06 notes, preparations, drafts, review decisions, guide versions, PA4 projections, and `guide-publication` audit events in PostgreSQL via typed adapter interfaces without modifying `src/prisma/` or shared seeds. Shared workspace pages SHALL link to `/dispatch/guides` and `/rider/guides`, alongside `>= 10` `UC09` cases in `docs/test/PA5-UC09-cases.md`.

#### Scenario: Restart preserves persisted notes, preparations, drafts, decisions, and guides

- **WHEN** an active Rider submits a note, an active Dispatcher prepares an AI or manual draft, rejects or approves a guide, and the application server restarts against the same PostgreSQL database
- **THEN** Rider search, direct guide lookups, stop previews, and the Dispatcher queue return the persisted PostgreSQL state without loss and PA4 legacy guides upgrade cleanly to superseded version 1 snapshots

#### Scenario: Forced N18 audit failure rolls back guide publication atomically

- **WHEN** an active Dispatcher approves a draft and inserting the `guide-publication` `AuditEvent` fails inside the database transaction
- **THEN** PostgreSQL rolls back the draft status, review decision, `GuidePublication`, and `PublishedGuide` update together, leaving published guidance unchanged for safe retry

#### Scenario: Authorized Admin inspects F06 guide-publication audit without raw metadata

- **WHEN** an active Administrator queries `/admin/audit` or `GET /api/admin/audit` for `action=guide-publication` after a publication succeeds
- **THEN** the response includes the operating hub's `GuidePublication` audit event with authenticated Dispatcher `actorId`, server `occurredAt`, and `resourceId`, while omitting raw `metadata`

#### Scenario: Shared workspace navigation and UC09 cases remain accessible and valid

- **WHEN** an authorized user visits `/`, `/dispatch`, or `/rider`, or QA inspects `docs/test/PA5-UC09-cases.md`
- **THEN** shared links reach `/dispatch/guides` and `/rider/guides` with active-role guards enforced on access and `docs/test/PA5-UC09-cases.md` provides at least 10 structured `UC09` test cases

## ADDED Requirements

### Requirement: Active staff access and role isolation
The system SHALL authenticate eligible active staff and enforce current role, hub and resource permissions on the server for every protected operation under FR-01-1 and FR-01-2.

#### Scenario: Eligible staff sign in and sign out
- **WHEN** an active Administrator, Dispatcher or Rider with the required membership signs in with valid credentials
- **THEN** the user can open a permitted destination and a signed-out session cannot access a protected API

#### Scenario: Incorrect credentials
- **WHEN** a user submits an invalid credential pair
- **THEN** sign-in fails with a generic error and the user can retry without obtaining a session

#### Scenario: Ineligible or unauthenticated access
- **WHEN** a deactivated user or a user lacking required hub membership attempts to sign in
- **THEN** protected access is refused without disclosing credentials

#### Scenario: Session invalidation
- **WHEN** a protected API receives a missing or expired session
- **THEN** it returns 401 and performs no mutation

#### Scenario: Roles remain distinct
- **WHEN** a Dispatcher or Rider calls an Administrator API or an Administrator calls a Dispatcher-only planning, order or publication API
- **THEN** the authenticated wrong-role request receives 403 and changes no data

#### Scenario: Resource boundary
- **WHEN** a Rider requests another Rider's delivery or staff request a resource outside their authorized hub
- **THEN** the resource and its contents remain inaccessible and no write occurs

### Requirement: Account maintenance
An authorized Administrator SHALL be able to list, create and update accounts and assignments within the agreed FR-01-3 policy.

#### Scenario: Valid account and assignment
- **WHEN** an Administrator saves an eligible new account and later changes its permitted assignment
- **THEN** a fresh read shows the saved identity, current role, membership and status and subsequent protected access follows the current assignment

#### Scenario: Provision credentials through account administration
- **WHEN** an active Administrator without a hub creates a Dispatcher or Rider with a valid name, unique email, initial password and required hub
- **THEN** the account and credential are created together, the password is never displayed in the result and public registration remains disabled

#### Scenario: Invalid account data
- **WHEN** the identifier is duplicated, an input is invalid or a required hub is missing
- **THEN** the affected fields show validation errors, safe input is retained and no partial account change persists

#### Scenario: Administrator attempts to change their own role
- **WHEN** the acting Administrator submits a role change for their own account
- **THEN** the server rejects the request and the original role remains in effect

#### Scenario: Rider has outstanding work
- **WHEN** an Administrator attempts to change the role, change the hub or deactivate a Rider with a draft or published shift
- **THEN** the operation is refused and the account, shifts and assignments remain unchanged

#### Scenario: Rider has only historical work
- **WHEN** an Administrator confirms an otherwise valid deactivation for a Rider whose shifts are all completed
- **THEN** completed history is preserved and the target becomes inactive

### Requirement: Confirmed account deactivation
The system SHALL require confirmation to deactivate another account, reject self-deactivation and deny deactivated accounts protected access.

#### Scenario: Cancel or self-deactivate
- **WHEN** the Administrator cancels deactivation or submits a request to deactivate their own account
- **THEN** the target remains unchanged and a self-deactivation request is rejected on the server

#### Scenario: Existing and new sessions
- **WHEN** an Administrator confirms deactivation of another eligible account with multiple existing sessions
- **THEN** the inactive status persists, all target sessions are revoked and neither prior sessions nor a new sign-in can access protected operations

### Requirement: Operating hub configuration
An authorized Administrator SHALL maintain approved operating-hub settings including service-area information under FR-01-4 and the single-hub scope of FR-06-4.

#### Scenario: Save operating hub settings
- **WHEN** an Administrator submits valid settings for the operating hub
- **THEN** the trimmed nonempty name and optional service area persist after reload, blank area clears to null, and hub identity and Rider-specific service areas remain unchanged

#### Scenario: Missing or unknown operating hub code
- **WHEN** the server has no matching configured hub
- **THEN** hub settings, hub writes and audit inspection report a configuration error without selecting another hub

#### Scenario: Invalid setting or unauthorized hub
- **WHEN** an Administrator submits an invalid setting or targets another hub by changing a resource identifier
- **THEN** no change persists and a field error with retained safe input or an access denial is returned as applicable

### Requirement: Protected history of administrative and operational actions
The system SHALL preserve immutable session-derived actor ID, server timestamp and action type for every covered administrative mutation, guide publication, shift reassignment and delivery attempt action under N18.

#### Scenario: Trace each accepted action
- **WHEN** an account or hub change, guide publication, shift reassignment or attempt transition commits
- **THEN** its audit record identifies the acting user, action, time and affected resource and subsequent account changes leave the recorded identity intact

#### Scenario: Rejected or repeated operation
- **WHEN** a write is denied, rolled back or recognized as a replay of an accepted transition
- **THEN** no additional successful transition is recorded and prior history remains intact

#### Scenario: Administrative mutation and audit are atomic
- **WHEN** a staff creation, role or hub edit, confirmed deactivation or hub configuration change is accepted
- **THEN** the change and event commit together or both roll back, using the assigned hub for creation and the prior hub for staff edits and deactivation

### Requirement: Read-only audit inspection
An authorized Administrator SHALL inspect and filter audit history without modifying it under FR-01-5.

#### Scenario: Inspect protected records
- **WHEN** an Administrator requests a matching set of audit entries
- **THEN** actor ID, timestamp and action are visible and the view offers no write operation or private delivery content

#### Scenario: Scoped chronological filters
- **WHEN** the Administrator filters by actor ID, action or inclusive ICT dates
- **THEN** only matching operating-hub events and hubless staff administration events appear, newest first with ID as tie-breaker, including resource identity but excluding raw metadata

#### Scenario: Continue to older audit events
- **WHEN** the filtered results exceed 100 entries
- **THEN** the view shows up to 100 events with an Older events link, and the API returns a JSON array of up to 100 events and a `Link` header with `rel="next"` using the same filters and an exclusive timestamp-and-ID cursor
- **AND** an invalid cursor returns an actionable error in the view or `400 INVALID_CURSOR` in the API

#### Scenario: Invalid range or empty results
- **WHEN** a filter supplies an invalid date range or a valid query matches no events
- **THEN** the view shows a date error or a clearable empty state respectively and recorded history remains unchanged

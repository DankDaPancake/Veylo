# Spec Delta

## Purpose

Defines the verification evidence and proposed contract reconciliation policy for post-publication stop transfers (Q12), Rider-replacement overlap checks, and concurrent stale Rider Start responses (Q09 / Ordering B) on the PA4 candidate revision.

## ADDED Requirements

### Requirement: Post-publication stop transfer single-ownership verification

The system SHALL verify that transferring a live stop between two same-hub published shifts updates both shift versions atomically, reloads both shifts cleanly, and retains exactly one active `ShiftStop` row in PostgreSQL with zero `DeliveryAttempt` leaks.

#### Scenario: Same-hub post-publication stop transfer reloads with single live ownership

- **WHEN** a Hub Dispatcher transfers an unattempted stop from published source Shift A to same-hub published destination Shift B using current shift versions and reloads both shifts via Dispatcher and Rider read endpoints
- **THEN** the source stop row on Shift A receives a non-null `releasedAt` timestamp, destination Shift B contains exactly one live (`releasedAt IS NULL`) stop for that order, both shift `version` integers increment by `1`, and active live ownership count for the transferred order equals `1`

### Requirement: Proposed Q09 Ordering B stale Start response reconciliation

The system SHALL distinguish a revoked assignment from a still-authorized stale version during Rider Start and MUST record team approval before altering the F03 specification or application implementation.

#### Scenario: Revoked assignment Start returns 403 FORBIDDEN

- **WHEN** a Dispatcher removes a stop, transfers a stop to another shift, or replaces the shift's Rider before a Rider submits Start for the superseded stop assignment
- **THEN** the Start endpoint rejects the request with HTTP `403` (`FORBIDDEN`) without leaking target details and creates zero `DeliveryAttempt` rows

#### Scenario: Still-authorized stale version Start returns 409 STALE_ASSIGNMENT

- **WHEN** a shift or stop version increments while the stop remains live and assigned to the requesting Rider (for example, after removing another stop from the same shift) and the Rider submits Start using the stale prior version
- **THEN** the Start endpoint rejects the request with HTTP `409` (`STALE_ASSIGNMENT`) and creates zero `DeliveryAttempt` rows

#### Scenario: Team approval gate for contract update

- **WHEN** the F03 (`Cee-Ka`) and F04 (`kiettheis0702`) owners and QA reviewer (`thepenguinguy123`) have not yet approved reconciling F03 Ordering B
- **THEN** `src/` and `openspec/changes/f03-shift-planning/` MUST remain unmodified and the proposed `403 FORBIDDEN` vs `409 STALE_ASSIGNMENT` disposition MUST stay explicitly marked as pending approval on Issue `#39`

### Requirement: Rider-replacement concurrency overlap evidence

The system SHALL record real PostgreSQL lock-gate overlap evidence for post-publication Rider replacement against Rider Start and confirm with QA reviewers whether any additional run is required.

#### Scenario: Overlapping Rider replacement and Start preserve canonical lock ordering

- **WHEN** a Rider Start and a Dispatcher `replace-rider` request overlap behind a held `Order` lock gate in both arrival orderings against the production server
- **THEN** Ordering A (Start first) commits Start (`201`) and rejects `replace-rider` with `409` (`ACTIVE_ATTEMPT_LOCK`), Ordering B (`replace-rider` first) commits `replace-rider` (`200`) and rejects Start with `403` (`FORBIDDEN`), and PostgreSQL records zero deadlocks across both races

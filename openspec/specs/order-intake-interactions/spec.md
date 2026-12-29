# order-intake-interactions Specification

## Purpose

Define the prototype-governed order-intake interactions so Dispatchers can review imports before writing, inspect saved outcomes and recover from validation or concurrent changes without losing input.

## Requirements

### Requirement: Read-only batch check and preview

The system SHALL provide the authorized hub Dispatcher a read-only CSV check and preview. It SHALL validate the existing file/record contract, duplicate occurrences in-file and current same-hub codes without saving. A clean preview SHALL show records, valid count, zero saved, and confirm/cancel actions. Errors SHALL identify record, column, reason and affected-record totals. Content SHALL match authored UC06 states S06-01/S06-02 and errors.

#### Scenario: Clean preview and dismissal

- **WHEN** a Dispatcher checks 20 valid records and then cancels the preview
- **THEN** the preview displays all records and a valid count of 20 with zero saved, and cancellation returns to Orders with zero imported and no writes

#### Scenario: Mixed invalid records and existing codes

- **WHEN** a file includes invalid fields, in-file duplicate codes and a code already saved in the authorized hub
- **THEN** the report identifies all applicable record/column/reason diagnostics including duplicate occurrences and affected-record totals, and creates no orders

#### Scenario: File-level error recovery

- **WHEN** the selected CSV has a file-level error
- **THEN** the user can replace the file or recover with the template

### Requirement: Explicit import confirmation and commit recovery

Only explicit confirmation of a successful preview SHALL start atomic import, rechecking session, role, hub, file/records and code conflicts. Success shows actual count and View orders; conflict identifies records, imports zero and requires a fresh check. Existing per-hub authorization and atomicity apply; preview grants no authorization or reservation. Picker recovery SHALL follow the scenarios below:

#### Scenario: Confirm and view imported orders

- **WHEN** the Dispatcher confirms the clean 20-record preview while all records remain valid
- **THEN** exactly 20 NEW orders are saved atomically, a completion view reports 20, and View orders opens the saved list

#### Scenario: Code claimed after preview

- **WHEN** another request claims a previewed code before confirmation
- **THEN** the batch creates zero orders and shows record/column conflict diagnostics with replacement and fresh-check recovery

#### Scenario: Access lost between checking and confirmation

- **WHEN** the session expires or authorized role/hub access is lost before checking or confirmation
- **THEN** the operation denies access under the existing 401/403/404 rules, discloses no forbidden order data, saves nothing and offers the corresponding sign-in/access recovery without automatically replaying the action

#### Scenario: Non-row confirmation failure resets the picker

- **WHEN** confirmation from a clean preview fails with a network error, HTTP 500 or a file-level HTTP 400 without record diagnostics
- **THEN** the UI returns to the file picker with the preview and retained upload cleared
- **AND** choosing Check CSV without selecting a new file shows a file-required error and sends no upload request
- **AND** selecting a replacement file checks that file through a fresh preview before another confirmation

#### Scenario: Picker-origin failure retains the visible selection

- **WHEN** Check CSV fails with a non-row error while the selected file input remains mounted in the picker
- **THEN** its visible selection and retained upload remain aligned for correction or deliberate retry

#### Scenario: Row diagnostics retain report and replacement recovery

- **WHEN** checking or confirming a CSV produces record-level diagnostics
- **THEN** the UI shows the record report with its replacement action
- **AND** choosing a replacement opens a fresh picker with the previous upload cleared

### Requirement: Saved detail and dismissed mutation navigation

Create, edit and cancellation success SHALL open saved detail with notice, status and retained cancellation reason where applicable. Edit protects identity and excludes immutable identity from update payload. Dismissal returns to detail without mutation. State/stale outcomes explain and recover to latest detail under existing enforcement. After 401/403, back navigation cannot reveal cached details or controls; offer only existing access recovery.

#### Scenario: Save and return to retained detail

- **WHEN** a Dispatcher creates an order, saves permitted edits or confirms a valid cancellation
- **THEN** the respective saved NEW or CANCELLED detail and success confirmation appear, with Back to orders available and the saved identity preserved

#### Scenario: Dismiss and recover

- **WHEN** a Dispatcher discards an edit, keeps the order during cancellation, or reloads after a stale/state conflict
- **THEN** dismissal writes nothing, recovery opens current retained detail, and an existing cancellation reason is preserved

#### Scenario: Cancellation loses session or permission

- **WHEN** a cancellation submission returns HTTP 401 or HTTP 403
- **THEN** the UI offers sign-in recovery for 401 or staff-workspace recovery for 403
- **AND** Back to detail, cached order detail and Edit/Cancel controls remain hidden while access is denied
- **AND** no cancellation or detail request is automatically replayed by recovery

#### Scenario: Permitted cancellation recovery remains available

- **WHEN** an authorized Dispatcher dismisses cancellation or receives a stale-version conflict
- **THEN** Keep order and Back to detail remain available for ordinary dismissal, and conflict recovery can reload the latest order
- **AND** successful cancellation still displays the saved CANCELLED detail and retained reason

### Requirement: Focused validation and keyboard recovery

Invalid create/edit/cancel submissions SHALL retain entered values and focus an accessible error summary with links that focus the invalid controls. CSV diagnostics SHALL receive focus and expose record/column/reason and replacement recovery. Core actions SHALL remain operable by keyboard at the prototype desktop frames; existing field labels and inline feedback SHALL be retained.

#### Scenario: Correct invalid fields

- **WHEN** a submission produces validation or duplicate-code errors
- **THEN** focus moves to the summary, its field links focus the appropriate controls, entered values remain available, and correction can be resubmitted using the keyboard

# rider-start Specification

## Purpose

Allow an authenticated assigned Rider to open published shifts and ordered stops and atomically start or resume one delivery attempt per eligible order at mobile viewport scale.

## Requirements

### Requirement: Open published Rider work
The application SHALL use the authenticated Rider and current hub to expose only assigned published shifts, ordered live stops and their details.

#### Scenario: Open shift and choose either stop
- **WHEN** the assigned Rider opens the T05 published shift with two stops and selects the second stop
- **THEN** both stops are ordered by sequence and selecting one shows its order, address, recipient and delivery window without creating an attempt

#### Scenario: No visible work or direct access denied
- **WHEN** another Rider lists their shifts or directly reads or starts the assigned stop
- **THEN** the list is empty and direct requests are denied without target details
- **AND** anonymous requests require sign-in and other roles receive access denied

#### Scenario: A stop has left the published shift or all stops are unavailable
- **WHEN** a Rider revisits a removed stop in their own published shift
- **THEN** the page offers the refreshed assigned stops without exposing recipient details
- **AND** the shift shows when no eligible or active stops remain

### Requirement: Start once and resume after reload
The application SHALL atomically authorize Start, check observed versions, and persist one active attempt per order with its original Start time.

#### Scenario: Accept and recover
- **WHEN** the assigned Rider starts an eligible stop, retries after losing the acknowledgement, or reloads its URL
- **THEN** the attempt ID and Start timestamp are identical and arrival is unset
- **AND** concurrent Starts cannot create two active attempts

#### Scenario: Stale or unavailable assignment
- **WHEN** an authorized Rider starts with a stale stop or shift version and no accepted operation to recover, or the order has become ineligible
- **THEN** Start returns a conflict and creates no attempt

#### Scenario: Offline or missing acknowledgement
- **WHEN** the Rider presses Start while already offline with no outstanding operation
- **THEN** the page reports that Start was not sent
- **AND** when a sent request loses its response or times out, the Rider can retry with the same operation key

#### Scenario: Recovered attempt has since ended
- **WHEN** a retried Start returns an attempt which has since ended
- **THEN** the page reports the recorded result and refreshes the stop
- **AND** an eligible new Start uses a new operation key

#### Scenario: Mobile action
- **WHEN** the Rider opens the seeded stop on a 360 × 800 viewport
- **THEN** the Start action is visible and the result can be revisited from the same stop

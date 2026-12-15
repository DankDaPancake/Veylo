# delivery-resolution Specification

## Purpose

Execute Rider delivery outcome recording (arrival, JPEG/PNG proof, pre/post-arrival failures, and explicit abort) and same-hub Dispatcher failure resolution (chronological history, redispatch, and confirmed closure).

## Requirements

### Requirement: Record Rider events
The app SHALL reauthorize the assigned Rider, record arrival separately, and record at most one final outcome for an attempt.
#### Scenario: Success
- **WHEN** the Rider confirms arrival and submits one readable JPEG/PNG up to 5,000,000 bytes
- **THEN** save proof and success atomically, mark the order delivered, and preserve both timestamps
#### Scenario: Invalid proof
- **WHEN** a file is missing, unreadable, oversized or of another format
- **THEN** reject success and keep the attempt open
#### Scenario: Failure or abort
- **WHEN** the Rider reports failure before arrival
- **THEN** require an address or safety reason and comment; after arrival require a reason and a comment for Other
- **AND** a confirmed abort retains history and permits a fresh eligible Start with one click on the same page
#### Scenario: Retry
- **WHEN** an accepted action is retried
- **THEN** return the recorded action without repeating its effects

### Requirement: Resolve failed orders
The Dispatcher SHALL see only their hub's work and its chronological history, including distinct attempts and decisions.
#### Scenario: Redispatch
- **WHEN** a Dispatcher confirms a valid eligible destination for an unresolved failure below three failures
- **THEN** retain the original order and attempts, release the old assignment and create the new stop atomically
#### Scenario: Retry limit
- **WHEN** the same order has three distinct failed attempts
- **THEN** block redispatch, exclude aborted or duplicate actions from the count, and require confirmed closure with a reason
#### Scenario: Optional guide
- **WHEN** an assigned stop has published same-hub guidance
- **THEN** show the preview on opening the stop and keep delivery available when absent

#### Scenario: Concurrent weight change
- **WHEN** redispatch and an intake weight edit compete for the remaining capacity in the destination shift
- **THEN** validate against the committed load under the same shift lock, so only a combination within capacity can commit

#### Scenario: Empty monitoring states
- **WHEN** a published shift has no stops or the hub has no outstanding failed orders
- **THEN** identify each empty state separately and retain the history of resolved failures

#### Scenario: Monitoring read failure
- **WHEN** loading monitoring fails and the data source recovers
- **THEN** the Dispatcher can retry the read without recording an attempt or a resolution

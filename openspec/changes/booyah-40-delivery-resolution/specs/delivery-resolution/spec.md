## ADDED Requirements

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
- **AND** a confirmed abort retains history and permits a fresh eligible Start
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

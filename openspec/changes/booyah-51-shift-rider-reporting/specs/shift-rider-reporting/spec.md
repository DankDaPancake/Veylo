## ADDED Requirements

### Requirement: Generate a read-only report from same-hub records

The application SHALL expose an authenticated, read-only UC19 report to active Dispatchers in their own hub. The production report SHALL apply the existing UC19 and P06 cohort, window and timing rules to recorded events.

#### Scenario: One order retries in two shifts

- **WHEN** the first Start and both outcomes fall within the report window and the order succeeds in the second shift
- **THEN** the order SHALL enter the first shift's Order cohort once and be delivered by cutoff
- **AND** each attempt SHALL be attributed to the shift and rider that executed it

#### Scenario: A known decision closes an Order with an incomplete Attempt

- **WHEN** an eligible Order has a terminal decision before cutoff and its failed Attempt has no usable finish timestamp
- **THEN** the Order SHALL count as a terminal failure at cutoff
- **AND** the Attempt SHALL be flagged without adding a final Attempt outcome to the success denominator

#### Scenario: A filter identifies a resource outside the authorized hub

- **WHEN** the selected shift or rider is outside the dispatcher's hub
- **THEN** the application SHALL deny access without revealing report data or resource details

### Requirement: Make unavailable historical shift progress explicit

The report SHALL avoid estimating past assignment timestamps from current PA4 stop records.

#### Scenario: Recorded evidence establishes the historical workload

- **WHEN** a same-hub redispatch creates a destination stop before cutoff and another stop's Order is created at or after cutoff
- **THEN** the report SHALL include the known destination stop in the assigned count and exclude the confirmed late stop

#### Scenario: The historical denominator cannot be reconstructed

- **WHEN** a shift overlaps the requested window and a retained stop has no evidence of assignment before the cutoff
- **THEN** the report SHALL mark the affected denominator and rate unavailable while displaying verifiable worked counts
- **AND** the report SHALL leave the operational records unchanged
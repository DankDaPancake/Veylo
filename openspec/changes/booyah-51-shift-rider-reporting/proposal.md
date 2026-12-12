## Why

BOOYAH-51 delivers the UC19 report using recorded PA4 events. Dispatchers need separate counts for orders and attempts, including retries across shifts.

## What Changes

- Add the Dispatcher report page, hub-local date and shift/rider filters, and a read-only report query.
- Calculate order results at the cutoff from first-Start cohorts, attempt results by execution and outcome time, and shift progress from recorded stop history.
- Display unavailable historical denominators where the PA4 schema lacks assignment timestamps. Add fixtures, a rerun guide and UC19 cases.

## Capabilities

### Modified Capabilities

- `shift-rider-reporting` — implement the UC19 report and P06 calculations on the PA4 data model.

## Impact

Dispatcher monitoring links to the report. The report reads existing User, Hub, Shift, ShiftStop, DeliveryAttempt, Order and FailureResolution records. Schema, seed entry points, shared navigation and delivery transitions remain outside this change.
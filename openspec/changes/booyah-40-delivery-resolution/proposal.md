## Why
The first Rider delivery stops at Start. BOOYAH-40 requires persistent outcomes and an auditable Dispatcher decision for each unresolved failure.

## What Changes
- Add Arrived, success with photo, pre/post-arrival failure and explicit abort.
- Add same-hub monitoring, chronological history, redispatch and confirmed closure.
- Surface published guide context on the assigned stop.

## Capabilities
### New Capabilities
- `delivery-resolution`: execute UC12 and resolve UC13 with P01–P05.
### Modified Capabilities
None.

## Impact
Extends the existing Rider entry and F02 order lifecycle. Reuses PostgreSQL, Better Auth and the T05 assignment records.

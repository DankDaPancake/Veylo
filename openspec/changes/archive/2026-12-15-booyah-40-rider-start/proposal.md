## Why

BOOYAH-40's first delivery gives the assigned Rider a usable entry into UC11 and UC12. The PA3 prototype and the BOOYAH-38 v0.1 fixtures specify the interaction, but dev has only the F02 runtime.

## What Changes

- Add authenticated Rider shift, stop and Start screens and APIs.
- Add the approved additive PostgreSQL migration and separate opt-in PA4 seed.
- Demonstrate Start, retry, authorization and recovery at 360 × 800.

## Capabilities

### New Capabilities

- `rider-start`: Open published work and start or resume one attempt per order.

### Modified Capabilities

None.

## Impact

F03 can populate the shared shift and stop tables. The shift detail is the F05 insertion point for a future recommendation. Arrival, outcomes, redispatch, closure and F02 lifecycle decisions remain separate work.

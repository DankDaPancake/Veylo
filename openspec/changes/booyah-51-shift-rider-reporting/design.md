## Context

BOOYAH-51 implements FR-08-1 through FR-08-3 and the UC19/P06 rules. The BOOYAH-47 fixture handoff at `96f8a07` describes an order that fails and retries in separate shifts. The PA4 `ShiftStop` has `releasedAt` and retained attempts. It has no assignment creation timestamp.

## Decisions

1. The server page uses the Dispatcher guard and a hub-scoped, read-only Prisma snapshot. Scope checks also verify that the actor is active and that requested IDs belong to the dispatcher hub. Reads select only reporting attributes.
2. Convert the inclusive range to a UTC half-open window using the existing Ho Chi Minh City date convention. Order history for candidate orders includes other shifts/riders in the same hub. Credit an order to its first valid Start and derive delivery or closure before the exclusive cutoff from recorded events.
3. Use the recorded executing rider and shift for Attempts. Count Successful and Failed by finish time. Count Aborted and Active separately. A terminal decision is its own recorded Order event when the failed Attempt's finish is missing. That Attempt still lacks an attributable outcome time.
4. Use known assignments from Start, outcome or a same-order, same-hub redispatch decision for past cutoffs. An Order created at or after cutoff establishes that an otherwise unproven stop could not have been assigned earlier. Where an existing stop has no evidence of assignment before the cutoff, show a partial count and an unavailable denominator and rate. An observed current snapshot can use existing stops. Exclude withdrawals before Start. A completed attempt follows its original shift. Shift rows use the shift's currently recorded rider; attempt totals retain their executing rider across later rider changes.
5. Surface unknown counts and readable metric definitions on the page. The F08 owner links the page from Delivery monitoring. BOOYAH-47 owns the future shared navigation and any later persistence proposal.

## Verification

Exercise cutoff, retry attribution, terminal decisions, invalid data and missing historical assignment using the deterministic read-model fixture. Exercise real PostgreSQL reads and role/filter behavior on an isolated seeded build. Compare a 1,000-order report against independently expected counts and record the timing boundary.
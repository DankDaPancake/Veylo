# Proposal

## Why

Riders can already open published assignments and execute deliveries, but the canonical shift page has no F05 suggestion or explanation. BOOYAH-41 implements the reviewed UC14 ranking without changing dispatcher sequence or the rider's choice.

## What Changes

- Add a deterministic, read-only ranking engine for eligible assigned stops: delivery-window group and closing time, priority, straight-line distance, published sequence, stable stop ID.
- Mark the suggested stop in `/rider/shifts/[shiftId]` and expose its deciding reason and missing inputs through View reason; preserve every existing assigned-stop link and delivery action.
- Use the most recent completed SUCCESSFUL or FAILED attempt with coordinates as an estimated reference, excluding ABORTED, ordered by completion time. The requester explicitly approved this and the canonical route. Use configured hub coordinates only if already available; the current Hub schema has none, so no reference means unavailable distance.
- Supply a reproducible synthetic 100-order fixture, independently specified expected ranking/reasons, and measured engine-only p95 of at most 500 ms with environment, command and sample count recorded.
- In scope: existing published-shift authorization and delivery eligibility, deterministic missing/tie/empty cases, unit tests and dedicated local database/UI verification.
- Out of scope: schema/migrations, new hub configuration, GPS/geocoding/external services, route optimization, automatic sequence/attempt changes, new eligibility policy, dependencies, deployment and PA4 acceptance claims.

## Capabilities

### New Capabilities

- `next-stop-recommendations`: deterministic F05 ranking and optional explanation integrated with the existing Rider assignment view.

### Modified Capabilities

None. Existing `delivery-execution` describes prototype optional context; this adds its implementation without revising delivery behavior. Active BOOYAH-40 specifications remain authoritative for execution and eligibility.

## Impact

Expected implementation areas are a pure module under `src/lib/rider`, the existing Rider service and canonical shift page, focused tests/fixture/benchmark and a verification record. Existing API consumers must remain compatible; no endpoint or persisted recommendation is required. BOOYAH-38 and BOOYAH-40 are Done per the supplied live Jira scope; the older F03/F04 contract remains a proposed historical document, not a reason to replace current code.

Sources: [reviewed UC14](../../../../docs/analysis-and-design/use-cases/UC-F03-F05-Shifts.md), [application setup](../../../../src/README.md), [current Rider service](../../../../src/lib/rider/service.ts), and the parent task's live BOOYAH-41 scope and explicit user decisions. The supplied `/tmp/veylo-PA4-2026.txt` was absent and no PA4-named handout was found in the local course tree during planning; course-handout acceptance remains unverified. Khánh's human review and BOOYAH-45 integrated acceptance remain external pending gates.

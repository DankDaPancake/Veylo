# Design

## Context

See [proposal](proposal.md) for scope and [specification](specs/next-stop-recommendations/spec.md) for observable behavior. Current `src/lib/rider/service.ts` loads live same-hub stops for the assigned Rider's PUBLISHED shift in a RepeatableRead transaction. Its DTO derives eligibility from NEW status and the latest attempt; Start additionally checks all SUCCESSFUL/FAILED history for that stop. The integration must honor the stricter existing Start rule, including active attempts on the order, rather than invent another eligibility policy.

The canonical page uses `shiftForPage` and preserves sequence order. Attempts have `finishedAt`, but no recorded GPS position; the joined order supplies coordinates. Hub currently has no coordinates. Existing delivery specifications and source supersede the older proposed v0.1 contract's stale schema and lifecycle descriptions. Node's built-in test runner and native TypeScript support already serve unit tests; no library is needed.

## Goals / Non-Goals

- One pure ranking module, one existing server read integration and the existing server-rendered shift UI; no public recommendation endpoint or client request is needed.
- Explicit contract before parallel engine and server/UI work. Recommendations contain IDs and ranking evidence, not recipient information.
- No new persisted model, hub setting, background polling, client clock, caching or route mutation. The lighter alternative is to mark only the winner using this existing server page; use it rather than a separate recommendation workspace.

## Decisions

### Shared engine contract and ownership

Create exported types in `src/lib/rider/recommendation.ts` first, in the same file that will hold the engine (no types-only abstraction). The coordinator owns this initial contract; after handoff only the engine worker edits that file. The server/UI worker imports these exports without changing them. Proposed concrete contract:

```ts
export type Coordinates = Readonly<{ latitude: number; longitude: number }>;
export type RecommendationCandidate = Readonly<{
  stopId: string;
  sequence: number;
  windowEndMs: number | null;
  priority: "HIGH" | "NORMAL";
  coordinates: Coordinates | null;
}>;
export type RecommendationReference = Readonly<{
  source: "COMPLETED_ATTEMPT" | "HUB";
  coordinates: Coordinates;
}> | null;
export type ReasonCode = "ONLY_ELIGIBLE" | "WINDOW_GROUP" | "WINDOW_END"
  | "PRIORITY" | "DISTANCE" | "DISTANCE_AVAILABLE" | "SEQUENCE" | "STOP_ID";
export type RankedStop = Readonly<{
  stopId: string;
  windowGroup: "NOT_OVERDUE" | "OVERDUE" | "UNKNOWN";
  windowEndMs: number | null;
  priority: "HIGH" | "NORMAL";
  distanceMeters: number | null;
  sequence: number;
}>;
export type RecommendationResult = Readonly<{
  ranked: readonly RankedStop[];
  suggestedStopId: string | null;
  reason: Readonly<{
    code: ReasonCode;
    comparedStopId: string | null;
    missing: readonly ("WINDOW" | "DISTANCE")[];
  }> | null;
  referenceSource: "COMPLETED_ATTEMPT" | "HUB" | "UNAVAILABLE";
}>;
export function rankNextStops(
  candidates: readonly RecommendationCandidate[],
  referenceTimeMs: number,
  reference: RecommendationReference,
): RecommendationResult;
```

This is a pure internal contract, not an API accepting untrusted candidate arrays. The server owns authentication, eligibility and conversion from stored Dates. Require finite reference time, unique nonempty stop IDs, positive integer sequence and the existing enum priority; throw a clear error for contract violations rather than returning a misleading ranking. Duplicate sequence is accepted for deterministic final-ID tests although live DB invariants normally prevent it. Nonfinite optional closing times and invalid coordinate pairs normalize to unavailable. Do not add optional priority behavior: stored priority is required and has only HIGH/NORMAL.

Empty input returns `ranked: []`, `suggestedStopId: null`, `reason: null`. Nonempty results contain every input once. `reason.code` is the first differing comparator key between winner and runner-up, or ONLY_ELIGIBLE. `reason.missing` is ordered WINDOW then DISTANCE and lists unavailable inputs on either compared stop (winner alone for ONLY_ELIGIBLE). UI can inspect the ranked evidence to say which stop lacks data. `referenceSource` reflects a valid reference, otherwise UNAVAILABLE. No timestamps or current-time calls inside the engine.

### Ranking and reasons

Use a copied array and precompute each record's evidence once. Lexicographic keys are window group (NOT_OVERDUE=0, OVERDUE=1, UNKNOWN=2), closing instant within a known group, HIGH=0/NORMAL=1, known-distance before unavailable, distance metres, sequence, ordinal ID. Use numeric timestamps, strict `< referenceTimeMs` for overdue, and ordinary string comparison for IDs, not locale-sensitive collation. Date display uses the application's `Asia/Ho_Chi_Minh` convention. A future opening does not block a candidate: UC14 ranks by closing time, not travel scheduling.

Use Haversine great-circle distance with Earth radius 6,371,000 metres as the local straight-line approximation; clamp its intermediate value to [0,1]. Compare unrounded numbers, round only display. No epsilon comparator (it can violate transitivity). Identical coordinates yield zero. Tests cover poles, antimeridian, zero, partial/nonfinite/out-of-range coordinates. Document this as estimated straight-line distance, never road distance or ETA.

Reason presentation uses existing English UI language. Codes map to these meanings: WINDOW_GROUP -> non-overdue before overdue, or known window before missing; WINDOW_END -> earliest closing window, or earliest missed window when OVERDUE; PRIORITY -> higher priority among tied windows; DISTANCE -> closest among tied windows/priority; DISTANCE_AVAILABLE -> known distance before unavailable distance; SEQUENCE -> earlier published sequence after signal ties; STOP_ID -> stable stop ID after sequence tie; ONLY_ELIGIBLE -> only eligible stop. Include actual winner closing time/priority/distance when available and disclose missing inputs. Never claim “closest” when reference is unavailable.

### Server snapshot and recorded reference

Extend the existing authorized full shift read with an additive `recommendation: RecommendationResult | null` field; `null` means calculation unavailable, while an empty result means no eligible stops. Existing `shift` and `stops` fields remain compatible. Do not change stop-specific read behavior or Start/event APIs. Keep the recommendation only on full-shift reads so stop-page filtering cannot accidentally rank one selected stop as the only candidate.

Capture one server reference instant for each full read, then use the same RepeatableRead transaction for visible assignments, eligibility facts and qualifying history. Avoid one query per stop. Candidate facts must reflect the existing Start exclusion of any successful/failed attempt at that stop and any active attempt on its order. Preserve resume links and ordinary DTOs; no mutation or extra locking is required for a suggestion. A later Start still rechecks current authorization/versions atomically.

Reference history is scoped to the current shift, authenticated Rider and current hub, including retained released stops. This is the shift-local interpretation of UC14's “last stop”; do not reach into another shift or Rider's history. Select SUCCESSFUL/FAILED with non-null `finishedAt` and usable order coordinates, latest `finishedAt` first. For equal completion timestamps choose ascending attempt ID as a technical deterministic fallback. Skip a newer record without usable coordinates rather than discarding the entire reference. Current assignments alone are insufficient after redispatch releases an old stop. No attempt coordinates are invented: use joined order coordinates and label them estimated, especially for pre-arrival failure. With no qualifying attempt pass `null` because Hub has no configured coordinates in current code. The pure engine supports an already supplied HUB reference, but this change adds no configuration or schema to produce one.

A recommendation-only computation/validation failure yields unavailable optional context while keeping authorized loaded assignments. Do not swallow authorization failures or failed assignment reads as empty work. Log operational errors through existing server facilities without recipient data; do not return database errors to the browser.

### Rider rendering

Keep the existing `<ol>` in published order and annotate the winner with a text Suggested marker. Native `<details><summary>View reason</summary>...</details>` beside the winner supplies keyboard access and touch interaction without client state or a new route. Keep controls outside the existing stop anchor, use existing CSS unless a small targeted rule is needed, and preserve focus visibility. Show missing/reference explanations in the disclosure. Use the existing links for both suggested and alternative stops. No new Start action, redirect, auto-selection or recommendation persistence.

### Independent fixture and verification

Use one synthetic fixture module at `src/tests/fixtures/next-stop-100.mjs`, shared by the unit suite and benchmark. Commit explicit `expectedIds` and expected reason code; do not derive either by calling the engine or duplicating its comparator. Its 100 distinct order/stop pairs are built from a documented construction:

- Fix reference time at `2026-12-01T10:00:00+07:00` and reference coordinates at (0,0).
- Ten blocks B0..B9, each with ten stops `stop-Bb-00`..`stop-Bb-09`. B0..B3 close at 10:00, 10:15, 10:30, 10:45; B4..B7 close at 08:00, 08:15, 08:30, 08:45; B8..B9 have unknown windows.
- Within each block, suffixes 00..04 are HIGH and 05..09 NORMAL. Each priority subgroup uses distances from equatorial longitudes [0.001, 0.002, 0.002, 0.002, null] degrees (latitude 0); the null entry has no coordinate pair.
- Known-window blocks use published sequences [9,7,6,6,1,8,5,4,4,2] for suffixes 00..09; add `10*b` to each. This synthetic duplicate sequence exercises the final ID rule without pretending it is valid persisted assignment data. For unknown blocks B8/B9 use the same sequences plus `10*b`.
- Manually specified within-block ranking for B0..B7 is suffixes [00,02,03,01,04,05,07,08,06,09]. Their closing times keep them separate. Unknown blocks interleave: HIGH B8-00,B9-00,B8-02,B8-03,B8-01,B9-02,B9-03,B9-01,B8-04,B9-04; then NORMAL B8-05,B9-05,B8-07,B8-08,B8-06,B9-07,B9-08,B9-06,B8-09,B9-09.
- Literal expected IDs consist of B0..B7 in that block/suffix order followed by the stated 20 unknown IDs. Winner is `stop-B0-00`, runner-up `stop-B0-02`, reason DISTANCE, missing=[] and referenceSource=COMPLETED_ATTEMPT. The fixture is an engine input, not a DB seed. Deliberately shuffled input tests the oracle independently of storage order.

The 100-row oracle checks all output IDs, not just the winner. Separate small table-driven tests cover every spec scenario and every reason code, with fixed expectations and no production-comparator oracle. Benchmark `node scripts/benchmark-next-stop.mjs` from `src`: construct and assert fixture correctness outside timing; 100 warmups, then 1000 complete ranking calls individually measured with `performance.now()`. Sort durations and use index 949; print p50/p95/max, sample counts, fixture/reference identifier, Node version, OS/arch, CPU and memory information. Exit nonzero if p95 exceeds 500 ms. No DB, UI, fixture creation, console output or assertions inside measured calls. Record actual environment and values in `docs/test/booyah-41/README.md` after running, not in advance.

Unit checks use `node --test tests/next-stop.test.mjs`, then documented `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` and runtime `npm run start`. Before heavy jobs check at least 8 GiB free physical memory. In a dedicated localhost UTC database named `veylo_demo`, use existing approved migrations and seeds with their opt-ins; generate/validate Prisma, `npm run db:check`, and `node --env-file=.env scripts/probe-foundation.mjs`. Run existing orders, shifts, Rider Start and delivery-resolution integration suites plus `tests/next-stop.integration.mjs` sequentially. Use the existing handoff's environment guards, never real/shared records. Integration checks cover denial, eligibility, snapshot/reference history including released stops, and no write on viewing. Verify at 360x800 and desktop that View reason is accessible, an alternative stop opens without mutation, and published order remains unchanged. Do not introduce a browser-test framework just for this change; retain focused automated service/HTTP tests and record real UI observations.

## Risks / Trade-offs

- Order coordinates describe destinations, not rider telemetry -> display estimated reference and distance; preserve the approved pre-arrival FAILED behavior.
- Recommendation can age between rendering and Start -> existing Start guards remain authoritative; refresh recomputes, no polling needed.
- Current DTO looks only at latest attempt -> recommendation adapter checks existing Start eligibility across history; integration regression prevents a failed old stop reopening.
- No configured hub coordinates -> distance unavailable is a valid supported result; a future hub-coordinate feature needs separate approval.
- No local PA4 handout found -> parent must restore authoritative handout evidence before claiming course acceptance; implementation scope rests on supplied live Jira/UC14 decisions.

## Migration Plan

No schema or data migration. Run existing approved migrations only on the isolated verification database if needed. Release remains subject to human PR review; reverting these application additions restores the previous Rider view without data changes. No deployment is authorized by this plan.

## External Pending Gates

Khánh's human review, BOOYAH-45 integrated verification and PA4 acceptance are not automated task completion. The parent owns the already-authorized apply handoff and any material scope clarification; this planning sub-agent neither starts implementation nor seeks another generic permission to proceed.

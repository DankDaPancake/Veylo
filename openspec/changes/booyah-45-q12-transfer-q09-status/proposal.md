# Proposal

## Why

GitHub Issue [#39](https://github.com/DankDaPancake/Veylo/issues/39) (`[BOOYAH-45][F03] Complete Q12 transfer evidence and agree on Q09 status`) identifies three open items before PA4 F03 QA sign-off can close:
1. A post-publication same-hub stop transfer on the verified application candidate (`f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`, identical in `src/` to `96f7920ac29cfd4702afd402334a5479b9556616`) needs recorded reload and PostgreSQL `version` / ownership readback confirming a single live ownership path (Q12).
2. The QA reviewer must be asked whether a separate concurrency overlap run for `replace-rider` vs `start` is required; proactive overlap evidence reduces round-trips.
3. F03 Ordering B (`openspec/changes/f03-shift-planning/specs/shift-planning/spec.md` Scenario `Shift reassignment commits before stale Start`) states `409 STALE_ASSIGNMENT`, whereas the Q09 concurrency fix (`#29` / PR `#33`) returns `403 FORBIDDEN` when a stop assignment is revoked and `409 STALE_ASSIGNMENT` only when the Rider still holds an authorized live assignment with a stale shift or stop version.

## What Changes

- **In scope:**
  - Execute and record Q12 same-hub post-publication stop transfer verification, reload readbacks on both shifts, and PostgreSQL `ShiftStop` live-ownership verification against untouched candidate SHA `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`.
  - Execute and record proactive PostgreSQL lock-gate overlap checks (`Order` lock gate, zero `pg_stat_database.deadlocks`) for both Orderings A and B of `replace-rider` vs Rider `start`.
  - Record Q09 behavior in both sub-cases (`403 FORBIDDEN` when assignment is revoked by removal/transfer/rider-replacement; `409 STALE_ASSIGNMENT` when the caller remains authorized on a live stop with a stale shift or stop version) and publish an approval request on Issue `#39` to reconcile `f03-shift-planning` Ordering B without modifying `src/`.
- **Out of scope:**
  - Any modification to `src/`, `compose.yaml`, `AGENTS.md`, or Prisma schema/migrations (preserving verified candidate SHA `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`).
  - Modifying `openspec/changes/f03-shift-planning/` or `src/` before Hải (`@thepenguinguy123`) and Kiệt (`@kiettheis0702`) approve the proposed Q09 status policy.
  - Modifying `docs/ai-log/` (no subagents spawned in this workflow per user session instruction).

## Capabilities

### New Capabilities
- `f03-q12-q09-reconciliation`: Verification and contract reconciliation requirements for Q12 single-ownership transfer evidence, Rider-replacement concurrency overlap evidence, and proposed F03 Ordering B status alignment (`403 FORBIDDEN` vs `409 STALE_ASSIGNMENT`).

### Modified Capabilities
- None (no existing spec in `openspec/specs/` is altered until team approval on Issue `#39`).

## Impact

- Verification evidence artifacts added under `docs/test/pa4-verification/f8110b0-f03-q12-q09/` (`README.md`, `results.json`).
- OpenSpec planning artifacts under `openspec/changes/booyah-45-q12-transfer-q09-status/`.
- GitHub Issue `#39` updated with candidate SHA `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`, evidence links, QA overlap question, and Q09 contract approval request.
- Zero runtime/source impact (`src/` unchanged).

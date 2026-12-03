# Design

## Context

See `proposal.md` for motivation. On `origin/dev` commit `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`, `src/` is byte-identical to the retest SHA `96f7920ac29cfd4702afd402334a5479b9556616` and PR `#35` (`c1d8e794e2bc1a48c967609760f1cdd67d974972`). Meanwhile:
- `src/lib/shifts/service.ts` executes `transferShiftStop` (lines 705–822) and `replaceShiftRider` (lines 631–703) in canonical `Order -> User -> Shift` lock order inside `getPrisma().$transaction`.
- `src/lib/rider/service.ts` (`startDelivery`, lines 114–160) scopes `preStop` before row locking (`releasedAt: null`, `order: { hubId }`, `shift: visibleShift(rider)`), then acquires `Order -> User -> Shift -> ShiftStop` locks, re-checks `target` `FOR UPDATE OF s` (returning `403 FORBIDDEN` if revoked), and checks `target.shiftVersion !== expectedShiftVersion || target.stopVersion !== expectedStopVersion` (returning `409 STALE_ASSIGNMENT` if still authorized with a stale version).

## Goals / Non-Goals

**Goals:**
- Verify Q12 same-hub transfer + reload + DB `version`/ownership readback, both Q09 sub-cases (`403 FORBIDDEN` vs `409 STALE_ASSIGNMENT`), and both `replace-rider` vs `start` PostgreSQL lock-gate overlap orderings against an untouched production build of `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`.
- Persist reproducible JSON + Markdown evidence under `docs/test/pa4-verification/f8110b0-f03-q12-q09/`.
- Request explicit team approval on Issue `#39` from `@kiettheis0702`, `@thepenguinguy123`, and `@DankDaPancake`.

**Non-Goals:**
- Editing `src/`, `compose.yaml`, `openspec/changes/f03-shift-planning/`, or `docs/ai-log/` (no subagents spawned).
- Weakening `403 FORBIDDEN` on revoked assignments to `409 STALE_ASSIGNMENT` (alternative rejected because returning `409` leaks shift/stop state after assignment revocation, violates Vision N05 / `openspec/changes/booyah-40-rider-start/`, and would invalidate candidate SHA `96f7920` / `f8110b0`).

## Decisions

1. **Preserve untouched candidate `src/` (`f8110b0`) during QA evidence collection**
   - *Rationale:* Issue `#39` explicitly permits keeping `403 FORBIDDEN` if the team reconciles Ordering B with the `403` vs `409` distinction, avoiding another candidate SHA churn and full QA rerun.
   - *Verification isolation:* Run an external Node harness from the conversation scratch directory against `next start` over dedicated `veylo_demo` (`timezone = 'UTC'`), rather than adding test files inside `src/tests/`.

2. **Model Q09 Ordering B as two explicit cases**
   - *Revoked assignment (`403 FORBIDDEN`):* Caller no longer holds a live stop on that shift (removed, transferred away, or rider replaced). Both pre-lock scope (`preStop`) and post-lock `target` check deny access without leaking assignment state.
   - *Still-authorized stale version (`409 STALE_ASSIGNMENT`):* Caller still owns a live stop whose shift/stop `version` changed concurrently (e.g., removing a sibling stop on the same shift increments `shift.version`). `startDelivery` rejects with `409 STALE_ASSIGNMENT`.

## Risks / Trade-offs

- **Risk:** QA reviewer or F04 owner still prefers `409 STALE_ASSIGNMENT` for revoked stops. → *Mitigation:* `openspec/changes/f03-shift-planning/` and `src/` remain untouched until Hải and Kiệt confirm on Issue `#39`; this OpenSpec change stays unarchived until final confirmation (`ready to ship`).
- **Risk:** Sign-in rate limiter (Better Auth 429) if multiple scripts reuse one `next start` process too aggressively. → *Mitigation:* The isolated harness signs in once per role at test start and runs Q12/Q09/replace-rider sequentially on a single fresh `next start` instance.

# Tasks

Assignee: Phạm Công Khánh (`Cee-Ka`). Candidate baseline: `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31` (must keep `src/` and `compose.yaml` unchanged).

## 1. Environment & Production Server Baseline

- [x] 1.1 Start local PostgreSQL (`compose.yaml`), confirm `veylo_demo` (`timezone = 'UTC'`), deploy migrations, run `npm run db:seed:pa4`, and build untouched `f8110b0` via `npm run build`; verify `npm run db:check` and clean build exit 0.

## 2. Q12, Q09, and Rider-Replacement Overlap Verification

- [x] 2.1 Execute isolated verification script against production `next start` covering Q12 post-publication same-hub stop transfer, reload of both shifts, and DB `version`/single-ownership readback; verify `results.json` records `liveOwnershipCount === 1` and incremented versions.
- [x] 2.2 Verify both Q09 Ordering B cases (`403 FORBIDDEN` on revoked assignment; `409 STALE_ASSIGNMENT` on still-authorized stale version) and real PostgreSQL lock-gate overlap runs (Ordering A & B) for `replace-rider` vs `start`; verify zero `DeliveryAttempt` leaks on rejection and zero `pg_stat_database.deadlocks` delta.

## 3. Evidence Publication & Issue #39 Coordination

- [x] 3.1 Write `docs/test/pa4-verification/f8110b0-f03-q12-q09/README.md` with immediate attribution headings, observed metrics, and relative link to `results.json`; verify `git diff origin/dev -- src compose.yaml` is empty, `git diff --check` exits 0, and `openspec validate booyah-45-q12-transfer-q09-status --strict` passes.
- [ ] 3.2 Commit and push branch `docs/booyah-45-f03-q12-q09-evidence`, then post Issue `#39` comment linking candidate SHA `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31`, evidence files, QA Rider-replacement overlap question (`@thepenguinguy123`, `@DankDaPancake`), and Q09 status policy approval request (`@kiettheis0702`, `@thepenguinguy123`); verify pushed commit and Issue `#39` comment URL.

## Workflow follow-up

- Archive `booyah-45-q12-transfer-q09-status` (and sync delta spec into `openspec/specs/` if confirmed) once the team aligns on Issue `#39` and the user says "ready to ship".

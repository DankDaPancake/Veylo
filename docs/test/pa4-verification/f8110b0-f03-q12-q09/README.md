# PA4 F03 Q12 Stop Transfer, Rider Replacement Overlap, and Q09 Evidence (`f8110b0`)
Performed by: Phạm Công Khánh (Cee-Ka) / Antigravity (AI-assisted). Reviewed by: Pending (Trần Lê Hải, Thái Kiệt). Edited by: Antigravity (AI-assisted).

- **Candidate application SHA:** `f8110b0cbcdf6dd0f72e3cb2c40f0bff08ba5d31` (`origin/dev`, identical `src/` tree to `96f7920ac29cfd4702afd402334a5479b9556616` and PR `#35`; `git diff origin/dev -- src compose.yaml` empty).
- **Database:** Isolated local Docker PostgreSQL `18.7` (`veylo-local-postgres-1`, `127.0.0.1:54339`), database `veylo_demo`, session/DB timezone `UTC`, seeded with `VEYLO_ENABLE_DEMO_SEED=1 npm run db:seed:pa4`.
- **Runtime:** Production Next.js `16.4.6` build (`npm run build` then `npx next start -H 127.0.0.1 -p 3000`).
- **Machine-readable output:** [results.json](results.json) (executed `2026-12-03T09:48:56.202Z`).

## 1. Q12 Post-Publication Same-Hub Stop Transfer & Single-Ownership Readback
Performed by: Phạm Công Khánh (Cee-Ka) / Antigravity (AI-assisted). Reviewed by: Pending (Trần Lê Hải, Thái Kiệt). Edited by: Antigravity (AI-assisted).

Published two same-hub shifts in `hub-a`:
- **Source Shift A (`cmx7dhe8y0000njyuujnd4htk`):** Rider `rider-a@example.test`, orders `[PA4-ORD-01, PA4-ORD-04]`, `version = 1`.
- **Destination Shift B (`cmx7dhe9z0003njyu30c3cfi2`):** Rider `rider-b@example.test`, order `[PA4-ORD-02]`, `version = 1`.

Executed `POST /api/shifts/{source}/stops/{stopOrd4}/transfer` as `dispatcher-a@example.test` (`HTTP 200`), then reloaded both shifts via Dispatcher (`GET /api/shifts/[id]`) and Rider (`GET /api/rider/shifts/[id]`) endpoints and read PostgreSQL directly:

| Check | Before Transfer | After Transfer | Observed Result |
| --- | --- | --- | --- |
| Source Shift A (`cmx7dhe8y0000njyuujnd4htk`) `version` | `1` | `2` | Incremented atomically |
| Destination Shift B (`cmx7dhe9z0003njyu30c3cfi2`) `version` | `1` | `2` | Incremented atomically |
| Dispatcher reload Shift A stops | `[1: PA4-ORD-01, 2: PA4-ORD-04]` | `[1: PA4-ORD-01]` | Matches DB live stop |
| Dispatcher reload Shift B stops | `[1: PA4-ORD-02]` | `[1: PA4-ORD-02, 2: PA4-ORD-04]` | Matches DB live stops |
| Rider A reload Shift A stops | — | `[1: PA4-ORD-01]` | Matches Dispatcher reload |
| Rider B reload Shift B stops | — | `[1: PA4-ORD-02, 2: PA4-ORD-04]` | Matches Dispatcher reload |
| DB `ShiftStop` row on Shift A (`cmx7dhe930002njyubs38r5lc`) | `releasedAt = null` | `releasedAt = 2026-12-03T09:48:57.134Z`, `version = 2` | Soft-released cleanly |
| DB `ShiftStop` row on Shift B (`cmx7dheb80005njyuig1anelx`) | — | `releasedAt = null`, `sequence = 2`, `version = 1` | Single active row |
| Active (`releasedAt IS NULL`) ownership count for `PA4-ORD-04` (`cmx3ihhzy000bcxyu562i4433`) | `1` | `1` | **Confirmed single live ownership path** |

## 2. Q09 Ordering B Status Check & Proposed Reconciliation (Pending Team Approval)
Performed by: Phạm Công Khánh (Cee-Ka) / Antigravity (AI-assisted). Reviewed by: Pending (Trần Lê Hải, Thái Kiệt). Edited by: Antigravity (AI-assisted).

Tested both stale Start scenarios against Shift A immediately after the transfer above:

| Case | Caller State | HTTP Status & Code | `DeliveryAttempt` Count |
| --- | --- | --- | --- |
| Revoked stop Start (`stopOrd4` on Shift A, `releasedAt != null`) | Rider A no longer holds live stop | `403 FORBIDDEN` | `0` |
| Still-authorized stale version Start (`stopOrd1` on Shift A, prior `shift.version = 1`, current DB `shift.version = 2`) | Rider A still holds live stop, version outdated | `409 STALE_ASSIGNMENT` | `0` |

**Proposed F03 Ordering B reconciliation (awaiting Hải & Kiệt approval before modifying `openspec/changes/f03-shift-planning/`):**
- Keep `src/` (`f8110b0`) unchanged so verified candidate SHA remains intact:
  - When reassignment revokes the caller's live assignment (stop removal, stop transfer to another shift, or Rider replacement), Start returns `403 FORBIDDEN` without leaking target state (aligned with Vision N05 / F04 `booyah-40-rider-start`).
  - When a shift or stop version changes concurrently while the Rider still holds an active assignment on that stop (for example, another stop on the shift was removed or transferred), Start returns `409 STALE_ASSIGNMENT`.

## 3. Proactive Rider Replacement vs Start PostgreSQL Lock-Gate Overlap
Performed by: Phạm Công Khánh (Cee-Ka) / Antigravity (AI-assisted). Reviewed by: Pending (Trần Lê Hải, Thái Kiệt). Edited by: Antigravity (AI-assisted).

Using a PostgreSQL transaction holding `SELECT id FROM "Order" WHERE id = ... FOR UPDATE` and polling `pg_stat_activity` until both HTTP requests are actively blocked behind the lock before releasing the gate (zero `safetyTimer`):

| Ordering | First Arrival | Second Arrival | Outcomes & DB Readback | Deadlocks Delta |
| --- | --- | --- | --- | --- |
| Ordering A | Rider A `POST .../start` | Dispatcher `POST /api/shifts/[id]/replace-rider` | Start `201`, `replace-rider` `409 ACTIVE_ATTEMPT_LOCK`, 1 `STARTED` attempt, Shift `riderId` unchanged (`rider-a`) | `0` |
| Ordering B | Dispatcher `POST /api/shifts/[id]/replace-rider` | Rider A `POST .../start` | `replace-rider` `200` (`riderId` updated to `rider-b`, `version = 2`), Start `403 FORBIDDEN`, 0 attempts | `0` |

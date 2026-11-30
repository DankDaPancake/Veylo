# BOOYAH-39 (PA4-T06) — F03 Shift Planning and Assignment Verification
Performed by: Phạm Công Khánh / Antigravity. Reviewed by: pending (Nguyễn Thành Trung). Edited by: Antigravity.

This record provides traceability from OpenSpec scenarios in [f03-shift-planning](../../openspec/changes/f03-shift-planning/proposal.md) to automated unit, UI, and PostgreSQL integration tests, synthetic fixtures, rerun commands, and actual observed results for T12 (`BOOYAH-45`) and T11 (`BOOYAH-44`).

## OpenSpec Scenario Traceability Matrix

| OpenSpec Requirement / Scenario | UC / AC Ref | Implementation | Verification Test |
| --- | --- | --- | --- |
| Guard shift planning and rider views by role and hub (`401`/`403`/`404`, generic `403 FORBIDDEN`) | UC09/UC10, Vision N05 | `src/lib/auth/require-role.ts`, `src/lib/shifts/http.ts`, `src/app/api/shifts/**`, `src/app/api/rider/**` | `tests/shifts.integration.mjs` ("RBAC and cross-hub isolation deny unauthorized callers") |
| Validate shift interval (`1a` `S09-08`) and eligible order pool (`2a` `S09-04`, D3) | UC09 steps 1–2 | `src/lib/shifts/validation.ts`, `src/lib/shifts/service.ts` (`getPlanningContext`), `src/app/shifts/workspace.tsx` | `tests/shifts.test.mjs`, `tests/shifts-workspace.test.mjs`, `tests/shifts.integration.mjs` |
| Enforce rider availability, positive capacity, and non-overlap (`2b`/`3a` `S09-05`, adjacent allowed) | UC09 Decision log, AC1/AC2 | `src/lib/shifts/validation.ts` (`intervalsOverlap`, `checkCapacity`), `src/lib/shifts/service.ts` | `tests/shifts.test.mjs`, `tests/shifts-workspace.test.mjs`, `tests/shifts.integration.mjs` |
| Reorder stops (interactive + keyboard), Leaflet/OSM route overview with fallback, publish & Rider reload (`S09-01`–`S09-07`) | UC09 steps 3–5, AC1 | `src/app/shifts/route-map.tsx`, `src/app/shifts/workspace.tsx`, `src/app/rider/shift/rider-shift-view.tsx`, `GET /api/rider/shift` | `tests/shifts.test.mjs`, `tests/shifts-workspace.test.mjs`, `tests/shifts.integration.mjs` |
| Safely revise published shifts: completed read-only (`1a`), rider replacement (`S10-07`/`S10-10`/`S10-11`), atomic dual-shift transfer (`S10-01`–`S10-03`), soft-release removal (`2c` `S10-08`/`S10-09`), dismissal (`3b`), stale reload (`3a` `S10-06`) | UC10, AC2 | `src/lib/shifts/service.ts` (`replaceShiftRider`, `transferShiftStop`, `removeShiftStop`), `src/app/shifts/workspace.tsx` | `tests/shifts-workspace.test.mjs`, `tests/shifts.integration.mjs` |
| Serialize concurrent attempt Start and shift reassignment (`Order -> Shift` lock order) | UC10 `2a`/`3a`, AC3 | `src/lib/shifts/service.ts` (`lockOrders`, `lockShifts`), `20261130000100_pa4_f03_shifts` partial unique indexes | `tests/shifts.integration.mjs` ("AC3: both concurrent orderings of Start vs reassignment") |

## Synthetic Fixtures Used (Local `veylo_demo` Only)

- PA3 baseline (`npm run db:seed`): `admin@example.test`, `dispatcher-a@example.test`, `dispatcher-b@example.test`, `rider@example.test`, 2 hubs (`hub-a`, `hub-b`), 50 `DEMO-001`..`DEMO-025` orders per hub.
- PA4 opt-in fixtures (`npm run db:seed:pa4`):
  - Hub A Riders: `rider-a@example.test` (`10.00 kg`, `District 1 & 3`), `rider-b@example.test` (`15.00 kg`, `District 3 & 5`), `rider-inactive@example.test` (`isActive: false`, `8.00 kg`, `District 4`).
  - Hub B Rider: `rider-hub-b@example.test` (`12.00 kg`, `District 7`).
  - Orders: `PA4-ORD-01` (`1.20 kg`, `HIGH`, `10.7769, 106.7009`), `PA4-ORD-02` (`2.30 kg`, `NORMAL`, `10.7825, 106.6958`), `PA4-ORD-03` (`3.50 kg`, `NORMAL`, `10.7688, 106.6914`), `PA4-ORD-04` (`1.50 kg`, `NORMAL`, `coordinates: null` for fallback), `PA4-HUBB-01` (Hub B, `2.00 kg`, `10.7327, 106.7219`).
  - Local credentials follow `src/README.md` and are never logged here.

## Rerun Commands and Observed Results

1. **OpenSpec strict validation** (repo root):
   - `OPENSPEC_TELEMETRY=0 openspec validate f03-shift-planning --strict` → Passed (`Change 'f03-shift-planning' is valid`).
2. **Prisma validation, client generation & PA3-to-PA4 upgrade preservation** (`src/`):
   - `node --env-file=.env node_modules/prisma/build/index.js validate` → Valid.
   - `node --env-file=.env node_modules/prisma/build/index.js generate` → Generated Prisma Client (`7.10.1`).
   - `npm run db:migrate` on PA3-seeded `veylo_demo` → Applied `20261130000100_pa4_f03_shifts`; pre-existing PA3 `Order` row count (`50`) and IDs (`min_id=cmx3bhn8y000a0uyuwp74fheu`, `max_id=cmx3bhn8y001n0uyu5yahifgo`) preserved identically.
3. **Unit & UI workspace tests** (`src/`):
   - `npm test` → **44/44 passed** (`tests/environment.test.mjs`, `tests/order-form.test.mjs`, `tests/orders-workspace.test.mjs`, `tests/orders.test.mjs`, `tests/password.test.mjs`, `tests/shifts.test.mjs`, `tests/shifts-workspace.test.mjs`).
4. **Lint, typecheck & production webpack build** (`src/`):
   - `npm run lint` → Passed (0 errors, 0 warnings).
   - `npm run typecheck` → Passed (`next typegen && tsc --noEmit`).
   - `npm run build` → Passed (`next build --webpack`, routes `/shifts`, `/rider/shift`, `/api/shifts/**`, `/api/rider/**` included).
5. **PA3 F02 integration regression** (`src/`, against running `npm run start` on PA3-seeded + PA4-migrated `veylo_demo`):
   - `VEYLO_ENABLE_DEMO_SEED=1 node --env-file=.env --test --test-concurrency=1 tests/orders.integration.mjs` → **11/11 passed**.
6. **PA4 opt-in seed replay & F03/AC3 integration suite** (`src/`, against running `npm run start` on `veylo_demo`):
   - `VEYLO_ENABLE_DEMO_SEED=1 npm run db:seed:pa4` (run twice) → Idempotent, existing rows preserved.
   - `VEYLO_ENABLE_DEMO_SEED=1 node --env-file=.env --test --test-concurrency=1 tests/shifts.integration.mjs` → **5/5 passed** (suite + 4 subtests covering RBAC/cross-hub, AC1, AC2, AC3 Ordering A & Ordering B).

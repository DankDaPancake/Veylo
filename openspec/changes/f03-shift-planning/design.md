# Design

## Context

See [proposal.md](proposal.md) for motivation and boundaries. The baseline repository provides:
- Authentication (`better-auth` + Prisma adapter) and `Hub` / `User` / `Order` models (`src/prisma/schema.prisma`, migration `20261120000100_f02_shared`).
- PA3 F02 order APIs and UI (`/orders`), plus `tests/orders.integration.mjs` which asserts exact PA3 seed counts (`4` users, `4` accounts, `50` orders) on `veylo_demo`.
- Shared F03/F04 draft contract (`docs/analysis-and-design/pa4/F03-F04-data-contract.md`) and JSON fixtures (`docs/test/pa4-fixtures/f03-f04-contract-v0.1.json`).

## Goals / Non-Goals

**Goals:**
- Persist shifts, sequential stops, rider planning metadata, and shared delivery-attempt records in PostgreSQL without altering any PA3 F02 rows or breaking `tests/orders.integration.mjs`.
- Provide transactional, hub-scoped REST APIs and domain helpers with exact decimal arithmetic and deadlock-free row locking for AC3 concurrency.
- Deliver the Dispatcher `/shifts` workspace (`UC09`/`UC10`) with Leaflet/OSM route overview + offline/missing-coordinate fallback, and a minimal `/rider/shift` reload view (`AC1`).

**Non-Goals:**
- Implementing Rider delivery-attempt lifecycle mutations (`Start`, `Arrived`, photo POD, `Failed`/`Aborted`) or Dispatcher failure resolution UI (`BOOYAH-40`).
- Implementing F05 next-stop recommendation ranking (`BOOYAH-41`).

## Decisions

### 1. Additive Prisma Schema & PostgreSQL Partial Unique Invariants
- **Decision:** Add nullable/defaulted fields to `User` (`isActive`, `capacityKg`, `serviceArea`), add `Shift`, `ShiftStop`, and shared `DeliveryAttempt` models in `src/prisma/schema.prisma`, and enforce core invariants in `migration.sql` via `CHECK` constraints and PostgreSQL partial unique indexes (`WHERE "releasedAt" IS NULL` on `ShiftStop`, `WHERE "state" IN ('STARTED', 'ARRIVED')` on `DeliveryAttempt`).
- **Rationale:** Prisma does not natively express partial unique indexes in `schema.prisma`, so declaring them in `migration.sql` guarantees database-level enforcement of "at most one live stop per order", "unique live sequence per shift", and "at most one active attempt per order" while retaining released `ShiftStop` rows for audit/attempt history.
- **Alternative Considered:** Hard-deleting removed stops or storing active flags as booleans; rejected because deleting loses historical stop references for `DeliveryAttempt` and boolean flags cannot enforce uniqueness cleanly without partial indexes.

### 2. Separate Opt-In PA4 Seed (`db:seed:pa4`)
- **Decision:** Keep `src/prisma/seed.ts` and `src/prisma/seed-demo-accounts.ts` untouched, and introduce `src/prisma/seed-pa4.ts` (`npm run db:seed:pa4`, guarded by `VEYLO_ENABLE_DEMO_SEED=1` and `veylo_demo` check).
- **Rationale:** `tests/orders.integration.mjs` asserts exactly 4 users and 4 accounts on the PA3 seed. Keeping PA4 riders and coordinate orders in an opt-in script preserves 100% F02 regression compatibility while letting F03/F04/QA seed multi-rider fixtures cleanly.

### 3. Deterministic Transaction Lock Order & Two-Phase Stop Sequencing
- **Decision:** All shift write transactions acquire PostgreSQL `FOR UPDATE` row locks in a fixed order: (1) target `Order` IDs sorted lexicographically, (2) target Rider `User` IDs sorted lexicographically, (3) target `Shift` IDs sorted lexicographically, followed by reading live `ShiftStop` and active `DeliveryAttempt` rows. When updating or compacting `ShiftStop.sequence` on a shift, shift live sequences temporarily by `+100000` before assigning `1..N`.
- **Rationale:** Consistent `Order -> User -> Shift` lock acquisition eliminates deadlocks and prevents concurrent rider time-window overlap races as well as Start-vs-reassignment races (AC3). Two-phase sequence updates prevent transient `P2002` collisions on `ShiftStop_live_shiftId_sequence_key` when swapping two stops.

### 4. Exact Decimal Weight Arithmetic
- **Decision:** Parse `weight_kg` and `capacityKg` strings into scaled integer milligrams/thousandths (or arbitrary-precision decimal strings normalized to micro-grams, `1e-6 kg` integer BigInt) in `src/lib/shifts/validation.ts` rather than IEEE-754 floats.
- **Rationale:** Prevents floating-point rounding drift (`1.20 + 2.30 + 6.50 > 10.00`) when checking capacity boundaries.

### 5. Zero-Budget Leaflet/OSM Client Map with Graceful Fallback
- **Decision:** Install pinned `leaflet` and `@types/leaflet`, dynamically import `leaflet` strictly inside `useEffect` in `src/app/shifts/route-map.tsx` (client-only, zero SSR reference to `window`), use OSM tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`), and render numbered `L.divIcon` markers + polyline with DOM `textContent` popup nodes (no raw HTML injection). Listen for `tileerror` / `load` recovery / initialization failures and list stops with `latitude == null || longitude == null` explicitly in a fallback status panel.
- **Rationale:** Meets `constitution.md` §3.1 and `BOOYAH-39` zero-budget requirement while guaranteeing stop ordering (`Move up`/`Move down`) and publication stay completely usable offline or with missing coordinates.

### 6. REST API Surface Aligned with BOOYAH-38 v0.1 Contract
- Dispatcher routes (guarded by `requireDispatcher`):
  - `GET /api/shifts/planning-context?startsAt=...&endsAt=...`
  - `GET /api/shifts`, `POST /api/shifts`
  - `GET /api/shifts/[id]`, `PATCH /api/shifts/[id]`
  - `POST /api/shifts/[id]/publish`
  - `POST /api/shifts/[id]/replace-rider`
  - `POST /api/shifts/[id]/stops/[stopId]/transfer`
  - `POST /api/shifts/[id]/stops/[stopId]/remove`
- Rider routes (guarded by `requireRider`):
  - `GET /api/rider/shift` (matches `publishedShift` / `emptyShift` in `f03-f04-contract-v0.1.json`)
  - `GET /api/rider/stops/[stopId]` (returns stop DTO if assigned on `PUBLISHED` shift, else `403 { code: "FORBIDDEN" }`)

## Risks / Trade-offs

- **PostgreSQL container / local `.env` drift** → Guard seed and integration tests with explicit `veylo_demo` database-name checks and UTC timezone check; document exact setup and rerun commands in `docs/test/BOOYAH-39-f03-verification.md`.
- **Leaflet CSS / webpack bundling in Next.js 16** → Import `leaflet/dist/leaflet.css` in the client component or style module and avoid default PNG icon asset URLs by using `L.divIcon`; verify via `npm run build` (`next build --webpack`).
- **Pending D1/D2/D3 final team sign-off** → Keep D3 eligibility/release isolated in `src/lib/shifts/service.ts` and documented in `proposal.md` so any future F04/UC13 extension adds resolution checks cleanly without breaking F03.

## Migration Plan

1. Verify baseline PA3 migration + PA3 seed on `veylo_demo`, capturing snapshot of PA3 `Order` rows.
2. Apply `20261130000100_pa4_f03_shifts` via `npm run db:migrate` and verify captured PA3 rows remain byte-for-byte identical.
3. Run `tests/orders.integration.mjs` (PA3 F02 regression) before seeding PA4 fixtures (`npm run db:seed:pa4`) and running `tests/shifts.integration.mjs`.
4. Rollback strategy if rejected before merge: drop/recreate local `veylo_demo` and revert the feature branch without affecting `dev` or `main`.

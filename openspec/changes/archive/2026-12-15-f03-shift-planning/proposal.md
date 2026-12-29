# Proposal

## Why

BOOYAH-39 (`PA4-T06`) delivers **F03 Shift Planning and Assignment** (`UC09 — Plan Delivery Shift` and `UC10 — Adjust Shift Assignment`) for PA4 Sprint 4. Currently the application only supports PA3 F02 order intake and authentication (`Hub`, `User`, `Order`), with no shift persistence, dispatcher planning/reassignment workflow, Leaflet/OSM route overview, or Rider published-shift read endpoint aligned with the BOOYAH-38 (`PA4-T05`) shared data contract.

## What Changes

- Extend the PostgreSQL/Prisma schema (`User` planning attributes, `Shift`, `ShiftStop`, and shared `DeliveryAttempt`) with an additive migration preserving all existing PA3 F02 order rows and regression tests, plus an opt-in PA4 seed (`db:seed:pa4`) for same-hub Riders and coordinate fixtures.
- Add hub-scoped Dispatcher APIs and transactional domain logic for shift planning (`planning-context`, draft create/update, publish) and post-publication revisions (rider replacement, atomic dual-shift stop transfer, soft-release stop removal) with deterministic lock ordering against concurrent delivery attempts.
- Add Rider published-shift and stop read APIs (`GET /api/rider/shift`, `GET /api/rider/stops/[stopId]`) matching the BOOYAH-38 v0.1 contract (`publishedShift` / `emptyShift` / `otherRider`) and a minimal `/rider/shift` reload view.
- Add the Dispatcher `/shifts` workspace supporting UC09 (`S09-01`–`S09-08`) and UC10 (`S10-01`–`S10-11`), including keyboard-accessible stop reordering and a zero-budget Leaflet/OpenStreetMap route overview with degraded fallback when coordinates or map tiles are unavailable.

### In-Scope Boundaries

- UC09 shift planning, rider capacity/overlap validation, interactive and keyboard stop reordering, route overview with OSM fallback, and publication.
- UC10 post-publication rider replacement, atomic stop transfer between same-hub published shifts, and stop removal (retaining `ShiftStop` history via `releasedAt`).
- D3 eligibility rule confirmed by the user: UC09 selects same-hub `NEW` orders with no live `ShiftStop` (`releasedAt IS NULL`) and no `DeliveryAttempt` rows; UC10 removal only releases stops without attempts.
- AC3 lock ordering between attempt Start and shift reassignment, plus automated unit, UI, and PostgreSQL integration verification.

### Out-of-Scope Boundaries

- F04 Rider execution actions (`Start`, `Arrived`, photo POD, `Failed`/`Aborted`) and UC13 failed-order resolution (`BOOYAH-40` / `PA4-T07`).
- F05 next-stop recommendation ranking and N02 benchmark (`BOOYAH-41` / `PA4-T08`).
- Continuous GPS tracking, live carrier integration, or fleet-wide VRP optimization.

## Capabilities

### New Capabilities
- `shift-planning`: Hub-scoped shift creation, validation, stop sequencing, Leaflet/OSM route overview with fallback, publication, post-publication reassignment/transfer/removal with active-attempt locks, and Rider published-shift retrieval.

### Modified Capabilities
<!-- No existing durable capability requirements are modified. -->

## Impact

- **Database & Seed:** `src/prisma/schema.prisma`, new migration `20261130000100_pa4_f03_shifts`, new opt-in `src/prisma/seed-pa4.ts` (`npm run db:seed:pa4`). Existing `src/prisma/seed.ts` and `tests/orders.integration.mjs` remain unchanged.
- **Backend & Auth:** `src/lib/auth/require-role.ts`, `src/lib/shifts/` (`validation.ts`, `dto.ts`, `service.ts`, `http.ts`), and Route Handlers under `src/app/api/shifts/` and `src/app/api/rider/`.
- **Frontend & Dependencies:** `leaflet` and `@types/leaflet` in `src/package.json`; `/shifts` workspace (`src/app/shifts/`), minimal `/rider/shift` view (`src/app/rider/shift/`), navigation links in `src/app/page.tsx`, `src/app/orders/workspace.tsx`, and `next` redirect allow-list in `src/app/sign-in/page.tsx`.
- **User Approvals:** Schema/migration (`pa4_f03_shifts`), D3 eligibility/release policy, Leaflet/OSM + `/rider/shift` scope, active OpenSpec branch workflow, and concise PA4 AI logging confirmed by the user on 2026-11-30.

# Tasks

## 1. Schema, Migration, and Seed Baseline

- [x] 1.1 Phạm Công Khánh (90m) — Extend `src/prisma/schema.prisma` (`User` planning attributes, `Shift`, `ShiftStop`, `DeliveryAttempt`) and create migration `20261130000100_pa4_f03_shifts` with PostgreSQL `CHECK` constraints and partial unique indexes. Verify `prisma validate`, `prisma generate`, and PA3-to-PA4 migration upgrade row preservation on `veylo_demo`.
- [x] 1.2 Phạm Công Khánh (60m) — Add opt-in PA4 seed `src/prisma/seed-pa4.ts` (`npm run db:seed:pa4`) with multi-rider and coordinate/no-coordinate order fixtures while keeping `src/prisma/seed.ts` untouched. Verify PA3 `tests/orders.integration.mjs` passes and `db:seed:pa4` replays idempotently.

## 2. Authorization, Domain Validation, and REST APIs

- [x] 2.1 Phạm Công Khánh (90m) — Implement `src/lib/auth/require-role.ts`, `src/lib/shifts/validation.ts`, `src/lib/shifts/dto.ts`, and pure unit tests `src/tests/shifts.test.mjs` covering intervals, adjacent vs overlapping windows, exact decimal weight arithmetic, stop reordering, and contract DTO formatting. Verify `npm test` passes.
- [x] 2.2 Phạm Công Khánh (120m) — Implement transactional `src/lib/shifts/service.ts` (`Order -> Shift` deterministic lock order, two-phase sequence updates), `src/lib/shifts/http.ts`, and Dispatcher planning/publish APIs (`GET /api/shifts/planning-context`, `GET/POST /api/shifts`, `GET/PATCH /api/shifts/[id]`, `POST /api/shifts/[id]/publish`). Verify publish/read, validation, and stale `409` rejection via API integration checks.
- [x] 2.3 Phạm Công Khánh (120m) — Implement UC10 post-publication revision APIs (`POST /api/shifts/[id]/replace-rider`, `POST /api/shifts/[id]/stops/[stopId]/transfer`, `POST /api/shifts/[id]/stops/[stopId]/remove`) and Rider read APIs (`GET /api/rider/shift`, `GET /api/rider/stops/[stopId]`). Verify AC2 rules and both AC3 concurrent Start/reassignment orderings in `src/tests/shifts.integration.mjs`.

## 3. Dispatcher and Rider UI with Leaflet/OSM Fallback

- [x] 3.1 Phạm Công Khánh (60m) — Install pinned `leaflet` and `@types/leaflet` in `src/package.json` and build client-only `src/app/shifts/route-map.tsx` with OSM tiles, numbered sequence markers, polyline, missing-coordinate reporting, and degraded tile/network fallback. Verify `npm run typecheck` and `npm run build` succeed cleanly.
- [x] 3.2 Phạm Công Khánh (120m) — Build Dispatcher `/shifts` workspace (`src/app/shifts/`) supporting UC09 (`S09-01`–`S09-08`) and UC10 (`S10-01`–`S10-11`), keyboard Move Up/Move Down, separate confirmation dialogs, completed read-only state, active-attempt locks, and `409` reload recovery, plus `src/tests/shifts-workspace.test.mjs`. Verify `npm test` passes.
- [x] 3.3 Phạm Công Khánh (60m) — Build minimal `/rider/shift` page (`src/app/rider/shift/`), update `/orders` sidebar link, home page links, and `/sign-in` `next` allow-list. Verify `tests/orders-workspace.test.mjs` and Rider reload of persisted stops succeed.

## 4. End-to-End Integration, Traceability, and AI Log

- [x] 4.1 Phạm Công Khánh (90m) — Run full verification suite (`openspec validate f03-shift-planning --strict`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, PA3 `npm run test:integration`, PA4 `tests/shifts.integration.mjs`) against `veylo_demo`. Record traceability matrix, synthetic IDs, rerun commands, and actual results in `docs/test/BOOYAH-39-f03-verification.md` and log OpenSpec skills and session outputs in `docs/ai-log/PA4/Cee-Ka.md` (`docs/ai-log/README.md`).

## Workflow follow-up

- Keep `openspec/changes/f03-shift-planning/` unarchived for peer review (Nguyễn Thành Trung) and QA (`BOOYAH-45` / T12).
- Run `openspec-archive-change` after PR review and T12 sign-off.

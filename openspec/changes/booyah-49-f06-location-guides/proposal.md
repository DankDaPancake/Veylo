# Proposal: F06 Location Notes, Guide Review and Publication (Phase 1 Manual Slice)

## Why

Veylo currently surfaces only a static PA4 `PublishedGuide` table on Rider stop pages (`BOOYAH-40`) with no mechanism for Riders to capture field notes (`UC16`), search published same-hub guides off shift (`UC15`), or for Hub Dispatchers to review, edit, approve, reject, or manually draft location guidance (`UC18`). `BOOYAH-49` (`PA5-T04`) establishes this F06 runtime slice in Phase 1 behind typed persistence, F07 AI normalization, and F01 audit adapter boundaries so that the 14 December integration can wire `BOOYAH-47`, `BOOYAH-48`, and `BOOYAH-50` without rewriting UI or domain logic.

## What Changes

- Introduce the F06 `location-guides` domain, policy, validation, and orchestration layer under `src/lib/guides/` with decoupled `GuideRepository`, `GuideNormalizationAdapter`, and `GuideAuditLogger` interfaces.
- Provide fixture-backed persistence and in-memory audit adapters aligned with `docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json` (`v0.1.1`) plus read-only PA4 `PublishedGuide` compatibility, and bind `BOOYAH-50`'s standalone F07 adapter (`src/lib/ai/note-normalization/index.ts`) with lossless `uncertaintyFlags`, explicit error categories, preparation `requestId` idempotency, and opt-in `VEYLO_F07_MODE=fixture`.
- Add 9 authenticated, active-role, hub-scoped Route Handlers under `src/app/api/rider/guides/**` and `src/app/api/dispatch/guides/**`.
- Add Rider mobile views (`/rider/guides`, `/rider/guides/[guideId]`, `/rider/guides/notes`), refine the Rider assigned-stop preview in `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx` with `EP11-B` full-guide and canonical `sourceGuideId` note-submission links, and add the Dispatcher guide review console (`/dispatch/guides`) with non-destructive `409` comparison.
- Add automated unit, contract, F07 adapter integration, authorization (`N05`, `N13`), concurrency (`N07`), audit (`N18`), and HTTP handler tests under `src/tests/`, and contribute `>= 10` `UC09` regression test cases in `docs/test/PA5-UC09-cases.md` for `BOOYAH-52`.

## Scope Boundaries

### In-Scope (F06 Manual Slice + BOOYAH-50 F07 Hookup + PR #47 Review Remediation)

- Rider `UC15` search/view/direct-link access to published same-hub guides (precedence resolved before query filtering, off-shift ready, superseded redirect notices) and assigned-stop preview handoff (`EP11-B`).
- Rider `UC16` raw note capture (`1–500` trimmed characters) with privacy reminder, `sourceGuideId` canonical key resolution, user-scoped `401` session recovery, and idempotent retry via `clientRequestId`.
- Dispatcher `UC18` review queue, source-vs-draft comparison, live `BOOYAH-50` `normalizeNote` adapter binding (with opt-in `VEYLO_F07_MODE=fixture` mode), lossless structured `uncertaintyFlags`, explicit error categories (`timeout`, `invalid-json`, `invalid-input`, `provider-unavailable`, `provider-error`, `cancelled`), preparation `requestId` idempotency, manual drafting fallback, explicit approval/publication with atomic audit boundary and optimistic concurrency checks, non-destructive `409` compare reload, and rejection with reason.
- `BOOYAH-52` `UC09` test-case contribution (`docs/test/PA5-UC09-cases.md`) aligned with `docs/test/TestPlan.md`.

### Out-of-Scope (Deferred to BOOYAH-47 / BOOYAH-48 Hookup)

- Modifying `src/prisma/schema.prisma`, `src/prisma/migrations/**`, shared seed scripts, or shared workspace navigation (owned by `BOOYAH-47` / Đăng, PR #49 pending review).
- Live PostgreSQL persistence for raw notes, drafts, review decisions, and `guide-publication` audit logs (scheduled after `BOOYAH-47` PR #49 and `BOOYAH-48` PR #50 land).
- Automated F07 AI accuracy/latency evaluation benchmarks (`N09`–`N12`, delivered by `BOOYAH-50` PR #48).

## Capabilities

### New Capabilities

- `location-guides`: Rider location-note capture and published-guide access (`UC15`, `UC16`), Dispatcher guide review/manual drafting/publication (`UC18`), decoupled adapter contracts for persistence/F07/F01, and `UC09` regression test coverage handoff.

### Modified Capabilities

<!-- None: existing durable specs remain unchanged during Phase 1. -->

## Impact

- **Application Code (`src/`):** Modules under `src/lib/guides/` (including `adapters/f07-normalizer.ts` consuming `src/lib/ai/note-normalization/index.ts` and `pending-note.ts`), 9 API routes under `src/app/api/rider/guides/**` and `src/app/api/dispatch/guides/**`, pages under `src/app/rider/guides/**` and `src/app/dispatch/guides/**`, stop preview refinement in `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`, and tests in `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, and `src/tests/guides-f07-integration.test.mjs`.
- **Database & Shared Files:** Zero changes to `src/prisma/schema.prisma`, migrations, shared seeds, shared auth helpers, or shared header/workspace navigation.
- **Documentation & QA:** Adds `docs/test/PA5-UC09-cases.md` and `docs/ai-log/PA5/Cee-Ka.md` (indexed from `docs/ai-log/README.md`).

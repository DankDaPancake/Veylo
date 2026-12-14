# Proposal: F06 Location Notes, Guide Review and Publication

## Why

Veylo previously surfaced only a static PA4 `PublishedGuide` table on Rider stop pages (`BOOYAH-40`) with no mechanism for Riders to capture field notes (`UC16`), search published same-hub guides off shift (`UC15`), or for Hub Dispatchers to review, edit, approve, reject, or manually draft location guidance (`UC18`). `BOOYAH-49` (`PA5-T04`) delivered the F06 domain/UI slice in Phase 1 behind typed adapter boundaries, integrated `BOOYAH-50` (`normalizeNote`), and now wires durable PostgreSQL storage (`BOOYAH-47`), transactional N18 `guide-publication` audit persistence (`BOOYAH-48`), and shared workspace navigation.

## What Changes

- Maintain the F06 `location-guides` domain, policy, validation, and orchestration layer under `src/lib/guides/` with decoupled `GuideRepository`, `GuideNormalizationAdapter`, and `GuideAuditLogger` interfaces and atomic `savePreparationResult` / `approveDraftAndPublish` transaction contracts.
- Implement `PrismaGuideRepository` (`src/lib/guides/adapters/prisma-repository.ts`) against the merged `BOOYAH-47` schema (`LocationRawNote`, `GuideDraft`, `GuidePreparation`, `GuideReviewDecision`, `GuidePublication`, `PublishedGuide`) with PA4 legacy `PublishedGuide` version-1 preservation on upgrade and opt-in `VEYLO_GUIDES_STORAGE=fixture` fallback.
- Wire `BOOYAH-48`'s `recordAudit` writer (`src/lib/audit/record.ts`) inside the `approveDraftAndPublish` PostgreSQL transaction (`guide-publication` on `GuidePublication` with provenance metadata omitted from `/api/admin/audit` reads) and keep `BOOYAH-50`'s `normalizeNote` adapter (`src/lib/ai/note-normalization/index.ts`) active by default.
- Expose shared F06 workspace navigation links on `/` (`Location guides`, `Rider guides`), `/dispatch` (`Location guides review`), and `/rider` (`Location guides`, `Submit location note`) alongside the 9 active-role, hub-scoped Route Handlers and Rider/Dispatcher views.
- Verify durability across server restarts, concurrent approval locking, idempotent replay, forced audit rollback, and N18 Admin audit visibility against isolated PostgreSQL 18 alongside unit, contract, F07 integration, and `UC09` regression test suites (`docs/test/PA5-UC09-cases.md`).

## Scope Boundaries

### In-Scope (F06 Runtime + F07 Normalizer + BOOYAH-47 Storage + BOOYAH-48 N18 Audit Hookup + Navigation)

- Rider `UC15` search/view/direct-link access to published same-hub guides (precedence resolved before query filtering, off-shift ready, superseded redirects, PA4 `PublishedGuide` continuity) and assigned-stop preview handoff (`EP11-B`).
- Rider `UC16` raw note capture (`1–500` trimmed characters) persisted in PostgreSQL before any AI normalization runs, with privacy reminder, `sourceGuideId` canonical key resolution, user-scoped `401` session recovery, and idempotent retry via `clientRequestId`.
- Dispatcher `UC18` review queue, source-vs-draft comparison, live `BOOYAH-50` `normalizeNote` adapter binding (with opt-in `VEYLO_F07_MODE=fixture` mode), atomic preparation + AI draft persistence with `requestId` idempotency, lossless structured `uncertaintyFlags`, manual drafting fallback, explicit approval/publication with transactional `guide-publication` audit (`recordAudit`), optimistic revision/advisory-lock concurrency guards, non-destructive `409` compare reload, and rejection with reason.
- Shared F06 navigation links on `/`, `/dispatch`, and `/rider`, plus `BOOYAH-52` `UC09` test-case contribution (`docs/test/PA5-UC09-cases.md`).

### Out-of-Scope (Handled by Sister Issues / Formal QA)

- Modifying `src/prisma/schema.prisma`, `src/prisma/migrations/**`, or shared seed scripts (already landed by `BOOYAH-47` PR #49 and `BOOYAH-48` PR #50).
- F03/F04 N18 audit producers (already landed in `BOOYAH-48` PR #50).
- Automated F07 AI accuracy/latency evaluation benchmarks (`N09`–`N12`, delivered by `BOOYAH-50` PR #48) and formal team QA sign-off (`BOOYAH-53`).

## Capabilities

### New Capabilities

- `location-guides`: Rider location-note capture and published-guide access (`UC15`, `UC16`), Dispatcher guide review/manual drafting/publication (`UC18`), durable PostgreSQL persistence and transactional `guide-publication` N18 audit (`BOOYAH-47`/`48`/`50` integration), shared F06 navigation, and `UC09` regression test coverage handoff.

### Modified Capabilities

<!-- None: shared auth guards, Prisma schema, and baseline order/shift/delivery workflows remain unmodified by BOOYAH-49. -->

## Impact

- **Application Code (`src/`):** `src/lib/guides/` (including `adapters/prisma-repository.ts`, `adapters/f07-normalizer.ts`, `runtime.ts`, `service.ts`, `types.ts`), 9 API routes under `src/app/api/rider/guides/**` and `src/app/api/dispatch/guides/**`, Rider/Dispatcher guide pages, stop preview refinement (`src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`), shared navigation links in `src/app/page.tsx`, `src/app/dispatch/page.tsx`, and `src/app/rider/page.tsx`, plus automated unit and PostgreSQL integration suites (`src/tests/guides-*.mjs`).
- **Database & Shared Files:** Zero modifications to `src/prisma/schema.prisma`, migrations, or shared seed scripts.
- **Documentation & QA:** Adds `docs/test/PA5-UC09-cases.md` and updates `docs/ai-log/PA5/Cee-Ka.md`.

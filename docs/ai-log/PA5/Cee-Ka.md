# PA5 — Cee-Ka

## 2026-12-13 — BOOYAH-49 F06 Location Notes, Guide Review and Publication (Phase 1 Manual Slice)

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), OpenSpec CLI `1.16.0`, Jira MCP connector, GitHub CLI (`gh`), skills `openspec-propose` and `openspec-apply-change`.
- Request/prompt reference and purpose: Implement `BOOYAH-49` (`PA5-T04`) Phase 1 manual F06 slice (`UC15`, `UC16`, `UC18` manual drafting/review/publication) and `UC09` regression test cases for `BOOYAH-52` on branch `feat/booyah-49-f06-location-guides` from `origin/dev`, keeping `src/prisma/**`, shared seeds, shared auth, and shared navigation untouched ahead of the 14 December hookup (`BOOYAH-47`/`48`/`50`).
- AI-generated work / AI review:
  - Proposed and validated active OpenSpec change [booyah-49-f06-location-guides](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/proposal.md) (`proposal.md`, `specs/location-guides/spec.md`, `design.md`, `tasks.md`), keeping it unarchived for PR review.
  - Built F06 domain types, `1–500` trimmed note validation, active role/hub authorization policy, orchestration service, HTTP handler factory, and decoupled `GuideRepository`, `GuideNormalizationAdapter`, and `GuideAuditLogger` adapters backed by `pa5-shared-data-contract-v0.1.json` (`v0.1.1`) in `src/lib/guides/`.
  - Added `resolveGuideActor` / active page guards (`src/lib/guides/auth.ts`), runtime singleton with read-only PA4 `PublishedGuide` compatibility (`src/lib/guides/runtime.ts`), and 9 Route Handlers (`src/app/api/rider/guides/**`, `src/app/api/dispatch/guides/**`).
  - Built Rider mobile pages (`/rider/guides`, `/rider/guides/[guideId]`, `/rider/guides/notes`, `forbidden.tsx`), refined assigned-stop preview links in `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`, and built Dispatcher review console (`/dispatch/guides/*`) with source-vs-draft comparison, uncertainty display, fixture preparation (`success`, `missing-fact`, `timeout`), manual fallback, explicit approve/reject confirmations, and `409` conflict preservation.
  - Added `src/tests/guides-domain.test.mjs` and `src/tests/guides-http.test.mjs` (covering contract fixtures, `N07` 50-concurrent writes/replays, `N13` 26 negative authorization scenarios, `N18` `guide-publication` audit logging, and all 9 HTTP routes).
  - Authored 12 `UC09` functional test cases in [PA5-UC09-cases.md](../../test/PA5-UC09-cases.md) for `BOOYAH-52`.
- Affected files:
  - [openspec/changes/booyah-49-f06-location-guides/](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/proposal.md) (`.openspec.yaml`, `proposal.md`, `specs/location-guides/spec.md`, `design.md`, `tasks.md`)
  - `src/lib/guides/` (`types.ts`, `validation.ts`, `policy.ts`, `service.ts`, `http.ts`, `auth.ts`, `runtime.ts`, `adapters/contract-fixture.ts`, `adapters/fixture-repository.ts`, `adapters/fixture-normalizer.ts`, `adapters/memory-audit.ts`)
  - `src/app/api/rider/guides/` (`route.ts`, `[guideId]/route.ts`, `notes/route.ts`) and `src/app/api/dispatch/guides/` (`route.ts`, `notes/[noteId]/prepare/route.ts`, `notes/[noteId]/drafts/route.ts`, `drafts/[draftId]/route.ts`, `drafts/[draftId]/approve/route.ts`, `drafts/[draftId]/reject/route.ts`)
  - `src/app/rider/guides/` (`page.tsx`, `guides-search.tsx`, `[guideId]/page.tsx`, `notes/page.tsx`, `notes/note-form.tsx`, `forbidden.tsx`), `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`, and `src/app/dispatch/guides/` (`page.tsx`, `review-workspace.tsx`, `guides.module.css`, `forbidden.tsx`)
  - `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, [docs/test/PA5-UC09-cases.md](../../test/PA5-UC09-cases.md), `docs/ai-log/PA5/Cee-Ka.md`, `docs/ai-log/README.md`
- Commands/checks and actual results:
  - `OPENSPEC_TELEMETRY=0 npx --no-install openspec validate booyah-49-f06-location-guides --strict`: passed (`Change 'booyah-49-f06-location-guides' is valid`).
  - `npm test`: passed (`91` passed, `0` failed — including all 6 new F06 domain/HTTP test blocks and 85 existing repository tests).
  - `npm run lint`: passed (`eslint .`, 0 errors, 0 warnings).
  - `npm run typecheck`: passed (`next typegen && tsc --noEmit`).
  - `npm run build`: passed (`next build --webpack`, 25/25 static pages and all new API/UI dynamic routes compiled).
  - `git diff --check` and markdown relative-link check: passed (`0` broken relative links).
- Human validation (pending unless performed): Peer code review and standalone Phase 1 verification by Nguyễn Thành Trung (`Yelgsef`) on the `BOOYAH-49` PR, `BOOYAH-52` consolidation of `PA5-UC09-cases.md` by Trần Lê Hải, and browser walkthrough pending.
- Requirements/database or other approvals (if applicable): No changes made to `src/prisma/schema.prisma`, `src/prisma/migrations/**`, shared seeds, shared `lib/auth/**`, or shared navigation; existing functional requirements and PA4 schema remained unchanged.
- Outcome, limitations, and remaining work: Phase 1 manual slice committed on `feat/booyah-49-f06-location-guides`, PR opened into `dev`, and Jira `BOOYAH-49` updated. Phase 1 persistence, audit log storage, and F07 normalization use local fixture-backed adapters (`pa5-shared-data-contract-v0.1.json` + read-only PA4 `PublishedGuide` compatibility); live database persistence (`BOOYAH-47`), F01 audit persistence (`BOOYAH-48`), live AI adapter hookup (`BOOYAH-50`), and OpenSpec spec sync/archive remain for post-review and the 14 December integration.

## 2026-12-14 — BOOYAH-49 F07 Adapter Hookup (BOOYAH-50) and PR #47 Review Remediation

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), OpenSpec CLI `1.16.0`, Jira MCP connector, GitHub CLI (`gh`), skill `openspec-update-change`.
- Request/prompt reference and purpose: Merge `origin/dev` (including `BOOYAH-50` PR #48 and `BOOYAH-46` PR #46) into `feat/booyah-49-f06-location-guides`, bind the standalone F07 `normalizeNote` adapter (`src/lib/ai/note-normalization/index.ts`), and resolve all 6 PR #47 review findings from `@Yelgsef` while deferring `BOOYAH-47` (`#49`) and `BOOYAH-48` (`#50`) Prisma/audit hookups until Đăng's PRs land.
- AI-generated work / AI review:
  - Merged `origin/dev` (`132b1ab`) cleanly, resolving the `docs/ai-log/README.md` conflict so all PA5 contributor logs remain linked.
  - Updated active OpenSpec artifacts in [booyah-49-f06-location-guides](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/proposal.md) (`proposal.md`, `specs/location-guides/spec.md`, `design.md`, `tasks.md` section 4) and re-validated strictly before code edits.
  - Bound `BOOYAH-50` `normalizeNote` via [f07-normalizer.ts](../../../src/lib/guides/adapters/f07-normalizer.ts) with lossless `uncertaintyFlags` (`field`, `kind`, `sourceExcerpt`), explicit error categories (`TIMEOUT`, `INVALID_RESPONSE`, `INVALID_INPUT`, `PROVIDER_UNAVAILABLE`, `PROVIDER_ERROR`, `CANCELLED`), preparation `requestId` idempotency, and live default vs opt-in `VEYLO_F07_MODE=fixture` in `src/lib/guides/runtime.ts`.
  - Resolved all 6 PR #47 review comments: moved PA4/F06 precedence before search filtering (`mergeAndFilterRiderGuideViews` in `src/lib/guides/http.ts` and `runtime.ts`), propagated `sourceGuideId` for canonical `addressKey` resolution on Rider corrections (`[guideId]/page.tsx`, `stops/[stopId]/page.tsx`, `notes/page.tsx`, `note-form.tsx`, `service.ts`), preserved unsaved Dispatcher edits and reload retry state on `409` comparisons (`review-workspace.tsx`), added user-scoped `401` pending note recovery (`src/lib/guides/pending-note.ts` and `note-form.tsx`), made `approveDraftAndPublish` roll back atomically if `auditLogger.record` rejects (`fixture-repository.ts` and `service.ts`), and aligned `UC09-06` and [TestPlan.md](../../test/TestPlan.md) conventions in [PA5-UC09-cases.md](../../test/PA5-UC09-cases.md).
  - Added `src/tests/guides-f07-integration.test.mjs` (exercising real `normalizeNote` with simulated transports, blank API key `PROVIDER_UNAVAILABLE`, `INVALID_RESPONSE`, `PROVIDER_ERROR`, `CANCELLED`, `TIMEOUT`, lossless flags, and `requestId` idempotency) and regression tests in `src/tests/guides-domain.test.mjs` and `src/tests/guides-http.test.mjs`.
- Affected files:
  - [openspec/changes/booyah-49-f06-location-guides/](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/proposal.md) (`proposal.md`, `specs/location-guides/spec.md`, `design.md`, `tasks.md`)
  - `src/lib/guides/` (`types.ts`, `validation.ts`, `pending-note.ts`, `service.ts`, `http.ts`, `runtime.ts`, `adapters/f07-normalizer.ts`, `adapters/fixture-normalizer.ts`, `adapters/fixture-repository.ts`)
  - `src/app/rider/guides/[guideId]/page.tsx`, `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`, `src/app/rider/guides/notes/page.tsx`, `src/app/rider/guides/notes/note-form.tsx`, `src/app/dispatch/guides/review-workspace.tsx`
  - `src/tests/guides-f07-integration.test.mjs`, `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, [docs/test/PA5-UC09-cases.md](../../test/PA5-UC09-cases.md), `docs/ai-log/PA5/Cee-Ka.md`, `docs/ai-log/README.md`
- Commands/checks and actual results:
  - `OPENSPEC_TELEMETRY=0 npx --no-install openspec validate booyah-49-f06-location-guides --strict`: passed (`Change 'booyah-49-f06-location-guides' is valid`).
  - `npm test`: `206` passed, `0` failed, `1` skipped (optional `RUN_NOTE_TIMEOUT_PROBE=1` stalled-body probe in `tests/note-normalization.test.mjs`).
  - `npm run lint`: passed (`eslint .`, 0 errors, 0 warnings).
  - `npm run typecheck`: passed (`next typegen && tsc --noEmit`).
  - `npm run build`: passed (`next build --webpack`, 25/25 static pages and all dynamic/API routes built).
  - `git diff --check` and markdown relative-link check: passed (`0` broken relative links).
- Human validation (pending unless performed): `@Yelgsef` provided AI-assisted review feedback on `d138f67`; human re-review of the updated PR #47 head, live OpenRouter inference/browser check, and `BOOYAH-52` / `BOOYAH-53` QA consolidation remain pending.
- Requirements/database or other approvals (if applicable): Zero changes to `src/prisma/schema.prisma`, `src/prisma/migrations/**`, `src/prisma/seed*.ts`, `src/lib/ai/note-normalization/**`, shared `src/lib/auth/**`, or shared workspace navigation.
- Outcome, limitations, and remaining work: F06 now binds the real `BOOYAH-50` F07 adapter (with `VEYLO_F07_MODE=fixture` offline fallback) and addresses all 6 PR #47 comments. Persistence and `guide-publication` audit storage remain in-memory/fixture-backed in `src/lib/guides/runtime.ts` until Đăng's `BOOYAH-47` (#49) and `BOOYAH-48` (#50) PRs land, after which OpenSpec sync/archive and final integrated QA (`#51` / `#55`) follow.

## 2026-12-15 — BOOYAH-49 Prisma Persistence, Transactional N18 Audit Hookup, and Shared Navigation

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), OpenSpec CLI `1.16.0`, Jira MCP connector, GitHub CLI (`gh`), skill `openspec-update-change`.
- Request/prompt reference and purpose: Sync `feat/booyah-49-f06-location-guides` with merged `BOOYAH-47` storage and `BOOYAH-48` F01/N18 audit work on `dev`, wire durable PostgreSQL persistence and transactional `guide-publication` audit logging (`#55` / `#57`), add shared workspace navigation links to F06 routes, and verify persistence/rollback/restart durability against PostgreSQL 18.
- AI-generated work / AI review:
  - Merged `origin/dev` into `feat/booyah-49-f06-location-guides` (`9acad08`) and regenerated Prisma Client without modifying `src/prisma/schema.prisma`, migrations, or shared seed scripts.
  - Updated active OpenSpec artifacts in [booyah-49-f06-location-guides](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/proposal.md) (`proposal.md`, `design.md`, `specs/location-guides/spec.md`, `tasks.md` section 5), keeping the change unarchived pending PR review.
  - Added atomic `savePreparationResult` persistence contract and collision-free `crypto.randomUUID()` `requestId` generation (`src/lib/guides/types.ts`, `service.ts`, `adapters/fixture-repository.ts`), and updated `dispatchPrepareNote` (`src/lib/guides/http.ts`) to return HTTP `200` on idempotent replay.
  - Implemented `createPrismaGuideRepository` and `createPrismaGuideAuditLogger` in [prisma-repository.ts](../../../src/lib/guides/adapters/prisma-repository.ts) aligned with `BOOYAH-47` tables, constraints, triggers, PA4 legacy `PublishedGuide` v1 preservation on upgrade, per-hub/address `pg_advisory_xact_lock`, and in-transaction `recordAudit` (`src/lib/audit/record.ts`) execution inside `approveDraftAndPublish`.
  - Wired Prisma storage and transactional `recordAudit` as the runtime default in [runtime.ts](../../../src/lib/guides/runtime.ts) (preserving `VEYLO_GUIDES_STORAGE=fixture` opt-in), updated the Dispatcher status notice in `src/app/dispatch/guides/review-workspace.tsx`, and added shared F06 navigation links in `src/app/page.tsx`, `src/app/dispatch/page.tsx`, and `src/app/rider/page.tsx`.
  - Added PostgreSQL integration suite [guides-persistence.integration.mjs](../../../src/tests/guides-persistence.integration.mjs) covering auth/hub isolation, note & preparation idempotency, rejection retention, forced N18 audit failure rollback, concurrent approval locking, PA4 legacy v1→v2 upgrade, `next start` server restart readback, `/api/admin/audit?action=guide-publication` metadata omission, and shared navigation; added preparation replay status check in `src/tests/guides-http.test.mjs`.
- Affected files:
  - [openspec/changes/booyah-49-f06-location-guides/](../../../openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/proposal.md) (`proposal.md`, `design.md`, `specs/location-guides/spec.md`, `tasks.md`)
  - `src/lib/guides/` (`types.ts`, `service.ts`, `http.ts`, `runtime.ts`, `adapters/fixture-repository.ts`, `adapters/prisma-repository.ts`)
  - `src/app/page.tsx`, `src/app/dispatch/page.tsx`, `src/app/rider/page.tsx`, `src/app/dispatch/guides/review-workspace.tsx`
  - `src/tests/guides-http.test.mjs`, `src/tests/guides-persistence.integration.mjs`, `docs/ai-log/PA5/Cee-Ka.md`
- Commands/checks and actual results:
  - `cd src && OPENSPEC_TELEMETRY=0 npx --no-install openspec validate booyah-49-f06-location-guides --strict`: passed (`Change 'booyah-49-f06-location-guides' is valid`).
  - `npm test`: `210` passed, `0` failed, `1` skipped (optional `RUN_NOTE_TIMEOUT_PROBE` test in `tests/note-normalization.test.mjs`).
  - `npm run lint`: passed (`eslint .`, 0 errors, 0 warnings).
  - `npm run build`: passed (`next build --webpack`, 31/31 routes compiled).
  - `npm run typecheck`: passed (`next typegen && tsc --noEmit`).
  - Against disposable Docker PostgreSQL `18.7` (`127.0.0.1:54399/veylo_demo`, UTC; container removed after verification): `prisma migrate deploy` (`6` migrations), `scripts/db-check.mjs`, `seed.ts` + `seed-pa4.ts` + `seed-rider.ts` + `seed-pa5.ts` (+ `seed-pa5.ts` replay), `tests/pa5-storage.integration.mjs` (`13/13`), `node --conditions=react-server --test tests/publication-audit.integration.ts` (`1/1`), `tests/guides-persistence.integration.mjs` (`1/1` across `next start` restart, rollback, concurrency, PA4 upgrade, and `/api/admin/audit`), and `tests/admin.integration.mjs` (`4/4`) all passed.
  - `git diff --exit-code 9acad08 -- src/prisma` and `git diff --check`: passed.
- Human validation (pending unless performed): Peer code review on PR #47 (`Yelgsef`), live external OpenRouter call (integration test ran with `VEYLO_F07_MODE=fixture`), and formal QA (`BOOYAH-53`) remain pending.
- Requirements/database or other approvals (if applicable): Zero changes to `src/prisma/schema.prisma`, `src/prisma/migrations/**`, or shared seed scripts.
- Outcome, limitations, and remaining work: F06 persistence, transactional `guide-publication` N18 audit, and shared navigation are integrated and verified on PostgreSQL 18; OpenSpec spec sync/archive remains deferred until PR #47 review feedback is resolved.

## 2026-12-15 — BOOYAH-49 PR #47 Recheck Remediation, Live OpenRouter Check, and OpenSpec Archive

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), OpenSpec CLI `1.16.0`, OpenRouter live endpoint (`google/gemma-4-31b-it` via `f07-normalizer`), Jira MCP connector, GitHub CLI (`gh`), skills `openspec-update-change`, `openspec-sync-specs`, and `openspec-archive-change`.
- Request/prompt reference and purpose: Address `@Yelgsef`'s two PR #47 recheck findings (`4917859035`, `4917862711`), run live OpenRouter F07 smoke and end-to-end persistence verification against PostgreSQL 18 on synthetic PA5 notes using local ignored env configuration, and sync/archive `booyah-49-f06-location-guides` plus the three already-complete PA4 OpenSpec changes (`f03-shift-planning`, `booyah-40-delivery-resolution`, `booyah-40-rider-start`) while repairing archive relative links.
- AI-generated work / AI review:
  - Updated `openspec/changes/booyah-49-f06-location-guides/` (`design.md`, `specs/location-guides/spec.md`, `tasks.md` item `5.4`) and validated strictly before code edits.
  - Serialized `updateDraft`, `approveDraftAndPublish`, and `rejectDraft` behind a per-repository write lock (`withWriteLock`) in [fixture-repository.ts](../../../src/lib/guides/adapters/fixture-repository.ts) so concurrent fixture approvals emit only one `guide-publication` audit event pointing to the winning publication and reject racing requests with `409 ALREADY_REVIEWED` / `GUIDE_VERSION_CONFLICT`.
  - Coalesced overlapping in-flight `prepareDraftFromNote` calls synchronously by `(hubId, noteId, requestId)` inside [service.ts](../../../src/lib/guides/service.ts) (`inFlightPreparations` map) so concurrent requests share a single F07 adapter invocation and return `{ replayed: true }` to followers.
  - Added regression tests in `src/tests/guides-domain.test.mjs` (same-draft and distinct-draft concurrent approval races) and `src/tests/guides-f07-integration.test.mjs` (overlapping `requestId` F07 call coalescing).
  - Synced and archived 4 completed OpenSpec changes into `openspec/specs/` and `openspec/changes/archive/2026-12-15-*` (`location-guides`, `shift-planning`, `delivery-resolution`, `rider-start`), updated moved archive links in `2026-12-15-booyah-40-delivery-resolution/tasks.md`, `2026-12-15-booyah-40-rider-start/tasks.md`, `docs/test/BOOYAH-39-f03-verification.md`, `docs/test/PA4-F03-F04-verification.md`, `docs/test/booyah-40/README.md`, and `docs/ai-log/PA5/Cee-Ka.md`, and left incomplete PA5 teammate changes active.
- Affected files:
  - `src/lib/guides/service.ts`, `src/lib/guides/adapters/fixture-repository.ts`, `src/tests/guides-domain.test.mjs`, `src/tests/guides-f07-integration.test.mjs`
  - [openspec/specs/location-guides/spec.md](../../../openspec/specs/location-guides/spec.md), [shift-planning/spec.md](../../../openspec/specs/shift-planning/spec.md), [delivery-resolution/spec.md](../../../openspec/specs/delivery-resolution/spec.md), [rider-start/spec.md](../../../openspec/specs/rider-start/spec.md)
  - `openspec/changes/archive/2026-12-15-booyah-49-f06-location-guides/`, `openspec/changes/archive/2026-12-15-f03-shift-planning/`, `openspec/changes/archive/2026-12-15-booyah-40-delivery-resolution/`, `openspec/changes/archive/2026-12-15-booyah-40-rider-start/`
  - [BOOYAH-39-f03-verification.md](../../test/BOOYAH-39-f03-verification.md), [PA4-F03-F04-verification.md](../../test/PA4-F03-F04-verification.md), [booyah-40/README.md](../../test/booyah-40/README.md), `docs/ai-log/PA5/Cee-Ka.md`
- Commands/checks and actual results:
  - `npm test`: `212` passed, `0` failed, `1` skipped (optional `RUN_NOTE_TIMEOUT_PROBE` test).
  - `npm run lint`, `npm run build` (`31/31` routes), `npm run typecheck`: all passed.
  - Live OpenRouter F07 smoke test (in-memory API key from local ignored env file, synthetic PA5 notes only): `pa5-note-full` → `outcome: "success"` (`3903 ms`, 2 extracted facts, 0 uncertainty flags, raw note intact); `pa5-note-partial` → `outcome: "missing-fact"` (`2339 ms`, 1 extracted fact, `parking [missing]`, raw note intact).
  - Disposable Docker PostgreSQL `18.7` (`127.0.0.1:54399/veylo_demo`, UTC, removed cleanly after run): `migrate deploy` (`6` migrations), `db:check`, 4 seeds, `tests/pa5-storage.integration.mjs` (`13/13`), `tests/publication-audit.integration.ts` (`1/1`), `tests/guides-persistence.integration.mjs` (`1/1`), end-to-end live-key `POST /api/dispatch/guides/notes/pa5-note-full/prepare` (`HTTP 201`, persisted `mode: "live"`, `outcome: "success"`), and `tests/admin.integration.mjs` (`4/4`) all passed.
  - `openspec validate --strict` on all 4 main specs (`location-guides`, `shift-planning`, `delivery-resolution`, `rider-start`), `openspec validate --specs` (`18 passed, 0 failed`), relative Markdown link check across all archived/updated docs, `git diff --exit-code 9acad08 -- src/prisma`, and `git diff --check`: all passed.
- Human validation (pending unless performed): Final PR #47 peer approval from `@Yelgsef` after recheck fixes and formal QA (`BOOYAH-53`) remain pending.
- Requirements/database or other approvals (if applicable): Zero changes to `src/prisma/schema.prisma`, `src/prisma/migrations/**`, or shared seed scripts.
- Outcome, limitations, and remaining work: Recheck fixes, live OpenRouter end-to-end persistence verification, and OpenSpec sync/archival completed cleanly on `feat/booyah-49-f06-location-guides`.

## 2026-12-15 — BOOYAH-49 Full Test Verification Including Real Timeout Probe

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), GitHub CLI (`gh`), Jira MCP connector.
- Request/prompt reference and purpose: Verify repository cleanliness after local environment cleanup on `feat/booyah-49-f06-location-guides` and run the full `BOOYAH-49` / PR #47 automated test suite with the previously skipped opt-in timeout probe (`RUN_NOTE_TIMEOUT_PROBE=1`) enabled, then record final verification evidence on PR #47 and Jira `BOOYAH-49`.
- AI-generated work / AI review:
  - Verified the trailing-space `.env.local ` file was already absent from repository root (`ls -la .../.env*` returned none; `src/.env` remained ignored and `git status --short` remained clean, without reading any `.env` file contents).
  - Ran the full test suite via `RUN_NOTE_TIMEOUT_PROBE=1 npm test` in `src/` and observed the real fixed-deadline probe (`REAL_TIMEOUT_PROBE_MS=20002.5`).
  - Appended this verification record to `docs/ai-log/PA5/Cee-Ka.md` and confirmed `docs/ai-log/README.md` links to `PA5/Cee-Ka.md`.
- Affected files:
  - `docs/ai-log/PA5/Cee-Ka.md`
- Commands/checks and actual results:
  - `ls -la .env*` (at repo root) & `git status --short`: no `.env*` file at repository root; clean working tree prior to updating the AI log.
  - `cd src && RUN_NOTE_TIMEOUT_PROBE=1 npm test`: `tests 213`, `pass 213`, `fail 0`, `skipped 0`, `duration_ms 24553.591555`; opt-in test `complete response body is covered by the real fixed deadline (opt in; about 20 seconds)` passed in `20007.23879ms` (`REAL_TIMEOUT_PROBE_MS=20002.5`).
  - `git diff --check`: passed on the `docs/ai-log/PA5/Cee-Ka.md` update.
- Human validation (pending unless performed): Final PR #47 approval from `@Yelgsef` (currently `REVIEW_REQUIRED` / `BLOCKED` by branch protection), merge into `dev`, and Jira transition from `In QA Review` to `Done` remain pending.
- Requirements/database or other approvals (if applicable): No changes to functional requirements, OpenSpec specs, application source code, `src/prisma/schema.prisma`, `src/prisma/migrations/**`, or shared seeds.
- Outcome, limitations, and remaining work: All `213/213` automated tests passed with `0` skipped on `feat/booyah-49-f06-location-guides`; implementation, OpenSpec archive, and verification are complete pending `@Yelgsef` human approval on PR #47.

## 2026-12-15 — BOOYAH-49 PR #47 Second Recheck Remediation (Privacy Guard, Structured Flags, Shared Prep Lock)

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), OpenSpec CLI `1.16.0`, Jira MCP connector, GitHub CLI (`gh`).
- Request/prompt reference and purpose: Resolve the findings from the PR #47 recheck of `155adb1` (`#issuecomment-7727715554`): keep initial manual draft guidance empty and block private details from publication, preserve structured `uncertaintyFlags` across title-only/partial edits, coalesce overlapping `prepareDraftFromNote` `requestId` calls across `GuideService` instances sharing a repository, update the authoritative `location-guides` spec and PR #47 description, and re-verify unit, static, and PostgreSQL 18 suites.
- AI-generated work / AI review:
  - Added [keyed-lock.ts](../../../src/lib/guides/keyed-lock.ts) (`createKeyedLock`, `makePreparationLockKey`) and wired optional `withPreparationRequestLock` across [types.ts](../../../src/lib/guides/types.ts), [fixture-repository.ts](../../../src/lib/guides/adapters/fixture-repository.ts), [prisma-repository.ts](../../../src/lib/guides/adapters/prisma-repository.ts) (`WeakMap<PrismaClient, ...>`), and [service.ts](../../../src/lib/guides/service.ts), documenting deferral of cross-process horizontal pre-call leasing beyond PA5 single-instance runtime.
  - Added `findPrivateGuideDetails` and `assertPublishableGuideContent` (`400 PRIVATE_CONTENT_BLOCKED`) in [validation.ts](../../../src/lib/guides/validation.ts) (also ensuring multiline compatibility for `parseUncertaintyFlagString` under `ES2017`), enforced the privacy guard inside `approveDraftAndPublish` for both fixture and Prisma repositories, and removed verbatim raw-note fallback from `buildGroundedGuidance` in [f07-normalizer.ts](../../../src/lib/guides/adapters/f07-normalizer.ts).
  - Added [editor-helpers.ts](../../../src/lib/guides/editor-helpers.ts) and updated [review-workspace.tsx](../../../src/app/dispatch/guides/review-workspace.tsx) and [guides.module.css](../../../src/app/dispatch/guides/guides.module.css) so manual drafts start with empty guidance while preserving the raw note in the source panel, editor state manages structured `uncertaintyFlags` rows instead of comma parsing, unchanged uncertainty fields are omitted from `PATCH` payloads, and private-detail warnings surface before approval.
  - Updated [location-guides/spec.md](../../../openspec/specs/location-guides/spec.md) to cover manual empty initialization, publication privacy enforcement, partial-edit structured-flag preservation, and repository-scoped coalescing scope without altering archived snapshots.
  - Added regression tests in `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, `src/tests/guides-f07-integration.test.mjs` (two `GuideService` instances sharing one repository), and `src/tests/guides-persistence.integration.mjs`.
- Affected files:
  - [openspec/specs/location-guides/spec.md](../../../openspec/specs/location-guides/spec.md)
  - `src/lib/guides/` (`keyed-lock.ts`, `editor-helpers.ts`, `types.ts`, `validation.ts`, `service.ts`, `adapters/fixture-repository.ts`, `adapters/prisma-repository.ts`, `adapters/f07-normalizer.ts`)
  - `src/app/dispatch/guides/review-workspace.tsx`, `src/app/dispatch/guides/guides.module.css`
  - `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, `src/tests/guides-f07-integration.test.mjs`, `src/tests/guides-persistence.integration.mjs`, `docs/ai-log/PA5/Cee-Ka.md`
- Commands/checks and actual results:
  - `cd src && OPENSPEC_TELEMETRY=0 npx --no-install openspec validate location-guides --type spec --strict && OPENSPEC_TELEMETRY=0 npx --no-install openspec validate --specs`: passed (`18 passed, 0 failed`).
  - `cd src && RUN_NOTE_TIMEOUT_PROBE=1 npm test`: passed (`tests 216, pass 216, fail 0, skipped 0`, `duration_ms 24206.543607`, including the opt-in 20s deadline probe).
  - `cd src && npm run lint`, `npm run build` (`next build --webpack`, `31/31` routes), `npm run typecheck`: all passed.
  - Against disposable Docker PostgreSQL `18-alpine` (`127.0.0.1:54399/veylo_demo`, UTC, stopped and removed after completion): `prisma migrate deploy` (`6` migrations), `scripts/db-check.mjs`, `seed.ts`, `seed-pa4.ts`, `seed-rider.ts`, `seed-pa5.ts`, `tests/pa5-storage.integration.mjs` (`13/13`), `tests/publication-audit.integration.ts` (`1/1`), `tests/guides-persistence.integration.mjs` (`1/1`), and `tests/admin.integration.mjs` (`4/4`) all passed.
  - `git diff --exit-code 9acad08 -- src/prisma` and `git diff --check`: passed.
- Human validation (pending unless performed): `@thepenguinguy123` completed an AI-assisted recheck on `155adb1`; final human peer approval by `@Yelgsef` on PR #47, interactive browser walkthrough on `/dispatch/guides` and `/rider/guides`, and formal QA (`BOOYAH-53`) remain pending.
- Requirements/database or other approvals (if applicable): Zero changes to `src/prisma/schema.prisma`, `src/prisma/migrations/**`, `src/prisma/seed*.ts`, `src/lib/ai/note-normalization/**`, or shared `src/lib/auth/**`.
- Outcome, limitations, and remaining work: All PR #47 recheck findings and the PR description update are implemented and verified across unit, timeout-probe, static, OpenSpec, and PostgreSQL 18 suites on `feat/booyah-49-f06-location-guides`. Cross-process horizontal F07 pre-call leasing remains deferred beyond PA5 single-instance runtime (`GuidePreparation` unique constraints enforce at-most-once persistence); live OpenRouter inference was verified previously on `edc32f2` and not re-invoked in this recheck pass.

## 2026-12-15 — BOOYAH-49 PR #47 Location & AddressKey Privacy Guard

- Task owner: Phạm Công Khánh (`Cee-Ka`).
- AI tool/model (or unavailable): Antigravity (Gemini), OpenSpec CLI `1.16.0`, Jira MCP connector, GitHub CLI (`gh`).
- Request/prompt reference and purpose: Resolve the follow-up privacy finding on `62118c6` (`#issuecomment-7728980864`), where private details placed in a note's `location` or normalized `addressKey` could be exposed through `RiderPublishedGuideView` even when `title` and `guidance` were clean; enforce validation across repositories and Dispatcher UI, add second-Rider regressions, update OpenSpec, and re-verify full unit and PostgreSQL 18 suites.
- AI-generated work / AI review:
  - Extended `findPrivateGuideDetails` and `assertPublishableGuideContent` in [validation.ts](../../../src/lib/guides/validation.ts) to inspect `location` and `addressKey` in addition to `title` and `guidance` (including case-insensitive `order-code` matching on lowercased `addressKey`).
  - Updated `approveDraftAndPublish` in [fixture-repository.ts](../../../src/lib/guides/adapters/fixture-repository.ts) and [prisma-repository.ts](../../../src/lib/guides/adapters/prisma-repository.ts) to validate `location` and `addressKey`, returning `400 PRIVATE_CONTENT_BLOCKED` before publication while keeping the raw note intact for Dispatcher review.
  - Updated [review-workspace.tsx](../../../src/app/dispatch/guides/review-workspace.tsx) to include `location` and `addressKey` in real-time privacy warnings and disable `"Approve & publish…"` when unsafe location metadata is present.
  - Updated [location-guides/spec.md](../../../openspec/specs/location-guides/spec.md) to reflect `location` and `addressKey` enforcement on publication.
  - Added second-Rider regressions in `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, and `src/tests/guides-persistence.integration.mjs` verifying blocked approval (`400 PRIVATE_CONTENT_BLOCKED`) and zero exposure across Rider B search, direct lookups, and stop previews before and after server restart.
- Affected files:
  - [openspec/specs/location-guides/spec.md](../../../openspec/specs/location-guides/spec.md)
  - `src/lib/guides/validation.ts`, `src/lib/guides/adapters/fixture-repository.ts`, `src/lib/guides/adapters/prisma-repository.ts`
  - `src/app/dispatch/guides/review-workspace.tsx`
  - `src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`, `src/tests/guides-persistence.integration.mjs`, `docs/ai-log/PA5/Cee-Ka.md`
- Commands/checks and actual results:
  - `cd src && OPENSPEC_TELEMETRY=0 npx --no-install openspec validate location-guides --type spec --strict && OPENSPEC_TELEMETRY=0 npx --no-install openspec validate --specs`: passed (`18 passed, 0 failed`).
  - `cd src && RUN_NOTE_TIMEOUT_PROBE=1 npm test`: passed (`tests 217, pass 217, fail 0, skipped 0`, `duration_ms 24401.548003`, including the opt-in 20s deadline probe).
  - `cd src && npm run lint`, `npm run build` (`next build --webpack`, `31/31` routes), `npm run typecheck`: all passed.
  - Against disposable Docker PostgreSQL `18-alpine` (`127.0.0.1:54399/veylo_demo`, UTC, stopped and removed after completion): `prisma migrate deploy` (`6` migrations), `scripts/db-check.mjs`, `seed.ts`, `seed-pa4.ts`, `seed-rider.ts`, `seed-pa5.ts`, `tests/pa5-storage.integration.mjs` (`13/13`), `tests/publication-audit.integration.ts` (`1/1`), `tests/guides-persistence.integration.mjs` (`1/1`), and `tests/admin.integration.mjs` (`4/4`) all passed.
  - `git diff --exit-code 9acad08 -- src/prisma` and `git diff --check`: passed.
- Human validation (pending unless performed): `@thepenguinguy123` flagged the `location`/`addressKey` privacy issue in an AI-assisted recheck of `62118c6`; final human peer approval by `@Yelgsef` on PR #47, interactive browser walkthrough, and formal QA (`BOOYAH-53`) remain pending.
- Requirements/database or other approvals (if applicable): Zero changes to `src/prisma/schema.prisma`, `src/prisma/migrations/**`, `src/prisma/seed*.ts`, `src/lib/ai/note-normalization/**`, or shared `src/lib/auth/**`.
- Outcome, limitations, and remaining work: `location` and `addressKey` privacy enforcement is implemented and verified across unit, timeout-probe, static, OpenSpec, and PostgreSQL 18 suites on `feat/booyah-49-f06-location-guides`, awaiting final human approval on PR #47.

## 2026-12-15 — BOOYAH-49 Issue #55 Reply & Issue #58 Mid-Preparation Cancel Fix

- Task owner: Phạm Công Khánh (`Cee-Ka`)
- AI tool/model (or unavailable): Antigravity (`gemini-pro-orchestrator-neon`)
- Request/prompt reference and purpose: Follow up on GitHub Issues #55 and #58 after PR #47 merged into `dev` (`976ddb36a438214eba7a492c900dc6a18fee590e`): confirm the PR #47 test host OS and Windows coverage on Issue #55, and fix Dispatcher `UC18` Branch `1e` mid-preparation cancellation and manual fallback without blocking or stale-response overwriting in `src/app/dispatch/guides/review-workspace.tsx` via a separate PR into `dev`.
- AI-generated work / AI review:
  - Posted host OS confirmation on Issue #55 (`Linux 7.0.0-48-generic x86_64 GNU/Linux`, Node.js `v24.21.0`; Windows host execution not tested by `@Cee-Ka`).
  - Created branch `fix/booyah-49-f06-mid-prep-cancel` from `origin/dev` (`976ddb3`).
  - Updated `src/app/dispatch/guides/review-workspace.tsx` to replace preparation-blocking `busy` coupling with `preparingNoteId`, `AbortController` (`prepareAbortRef`, `prepareTokenRef`), unmount abort cleanup, inline `S18-01` preparation status banner, `Cancel preparation` action, non-disabled `Draft manually` trigger during in-flight AI preparation, and stale-token / `AbortError` suppression so late responses cannot overwrite manual edits.
  - Updated `src/lib/guides/adapters/fixture-normalizer.ts` to handle pre-aborted `request.signal` (`outcome: "cancelled"`, `errorCode: "CANCELLED"`), updated `openspec/specs/location-guides/spec.md`, added UI regression tests in `src/tests/guides-workspace.test.mjs`, and added a fixture cancellation test in `src/tests/guides-domain.test.mjs`.
- Affected files:
  - [openspec/specs/location-guides/spec.md](../../../openspec/specs/location-guides/spec.md)
  - [src/app/dispatch/guides/review-workspace.tsx](../../../src/app/dispatch/guides/review-workspace.tsx)
  - [src/lib/guides/adapters/fixture-normalizer.ts](../../../src/lib/guides/adapters/fixture-normalizer.ts)
  - [src/tests/guides-domain.test.mjs](../../../src/tests/guides-domain.test.mjs)
  - [src/tests/guides-workspace.test.mjs](../../../src/tests/guides-workspace.test.mjs)
  - [docs/ai-log/PA5/Cee-Ka.md](Cee-Ka.md)
- Commands/checks and actual results:
  - `OPENSPEC_TELEMETRY=0 npx --no-install openspec validate location-guides --type spec --strict` -> valid (`passed`).
  - `OPENSPEC_TELEMETRY=0 npx --no-install openspec validate --specs` -> `18 passed, 0 failed`.
  - `RUN_NOTE_TIMEOUT_PROBE=1 npm test` -> `222 passed, 0 failed, 0 skipped`.
  - `npm run lint` (`eslint .`) -> passed.
  - `npm run build` (`next build --webpack`, `31/31` routes) -> passed.
  - `npm run typecheck` (`next typegen && tsc --noEmit`) -> passed.
  - Ephemeral Playwright Chromium (`Google Chrome 154.0.8037.57`) check against `next start` (`VEYLO_F07_MODE=fixture`) + disposable PostgreSQL 18 (`veylo-pa5-pg-58`, stopped and removed cleanly) -> verified mid-flight `Cancel preparation` and `Draft manually` `AbortController` fetch abort, `S18-07` manual input preservation across delayed HTTP `201`, zero unexpected HTTP/console/page errors (`BROWSER_58_OK`).
  - `git diff --exit-code origin/dev -- src/prisma` and `git diff --check` -> exited `0`.
- Human validation (pending unless performed): Pending reviewer (`@Yelgsef` / QA `#58`) check and PR approval into `dev`.
- Requirements/database or other approvals (if applicable): No Prisma schema, migration, seed, or contract changes; OpenSpec `location-guides` scenario updated for UI cancellation alignment with existing `UC18` Branch `1e`.
- Outcome, limitations, and remaining work: Ready for PR review on branch `fix/booyah-49-f06-mid-prep-cancel` against `dev` (`origin/dev` `976ddb3`); PR #47 follow-up Issue #59 integrated walkthrough still runs separately on exact release SHA `976ddb3`.

## 2026-12-15 — BOOYAH-49 Issue #59 Integrated Walkthrough on Release SHA 976ddb3

- Task owner: Phạm Công Khánh (`Cee-Ka`)
- AI tool/model (or unavailable): Antigravity (`gemini-pro-orchestrator-neon`)
- Request/prompt reference and purpose: Collect `BOOYAH-53` 8-field traceability for PR #47 reusable runs (`12feaa9593a061ddd83d5b3baf94dbad1f33bfda` / `edc32f2`) and run the targeted browser & live OpenRouter integrated walkthrough (`UC18-I01`, `UC18-I02`, `UC18-I03`/`N08`, Rider F06 + `EP11-B`, `tests/rider-touch-targets.browser.mjs`) against exact `origin/dev` merge commit `976ddb36a438214eba7a492c900dc6a18fee590e` for GitHub Issue #59.
- AI-generated work / AI review:
  - Audited PR #47 metadata and earlier verification runs on `12feaa9593a061ddd83d5b3baf94dbad1f33bfda` and `edc32f2`.
  - Built and ran temporary Playwright Chrome walkthrough scripts (kept in scratch outside Git) against detached `origin/dev` (`976ddb36a438214eba7a492c900dc6a18fee590e`) + disposable Docker PostgreSQL `18-alpine` (`TZ=UTC`, `veylo_demo`, cleanly stopped and removed afterward).
  - Posted sanitized 8-field traceability & Pass/Fail report on [Issue #59](https://github.com/DankDaPancake/Veylo/issues/59#issuecomment-7736194822), cross-referencing [PR #62](https://github.com/DankDaPancake/Veylo/pull/62) (pending review) and documenting the PA4 legacy `%3A` URL-decoding bug discovered on `976ddb3`.
- Affected files:
  - [docs/ai-log/PA5/Cee-Ka.md](Cee-Ka.md) (walkthrough scripts kept in external scratch directory; repository release commit `976ddb3` was inspected unmodified)
- Commands/checks and actual results:
  - Phase A (`976ddb3`, live OpenRouter in server memory + PG18 UTC, `Google Chrome 154.0.8037.57`, `playwright-core@1.65.1`): `UC18-I01` passed (`PHASE_A_OK`, `booyah-50-note-normalization`, `3676 ms`, `missing-fact`, title edit preserving `uncertaintyFlags`, `3d` cancel, `v1 -> v2` supersede, `auditRowsMatched: 2`, `metadataStripped: true`, Rider `S15-02`/`S15-04`/`S15-05`).
  - Phase B (`976ddb3`, `VEYLO_F07_MODE=fixture`, `OPENROUTER_API_KEY=""` + PG18 UTC): `UC18-I02` (`S18-13` reject + `3d` cancel, `auditUnchangedOnReject: true`, Rider `S15-05` hidden) passed; `UC18-I03` & `N08` (`S18-06` label + timeout manual draft recovery in `294 ms`) passed; Rider `F06` (`360x800`) passed PA5 detail `S15-02`, `/rider/guides/notes` validation + `S16-02`, `scrollWidth = 360`, and `EP11-B` `<- Back`, while **failing** on PA4 legacy `pa4-guide%3A...` links (`legacyPageScreenId: "S15-05"` / `ep11bScreenId: "S15-05"`, `legacyApiStatus: 200`) due to undecoded `%3A` in `params.guideId`.
  - Fresh Phase B server + `node --test tests/rider-touch-targets.browser.mjs` on `976ddb3` -> `1/1` passed (`1132.35ms`).
- Human validation (pending unless performed): QA (`@thepenguinguy123`) triage of Issue #59 results and human approval for PR #62 (Issue #58) plus any follow-up PR for PA4 legacy `pa4-guide%3A...` URL decoding.
- Requirements/database or other approvals (if applicable): None modified on `976ddb3`; follow-up bugfix for PA4 legacy `pa4-guide%3A...` detail page remains to be proposed/approved separately.
- Outcome, limitations, and remaining work: Walkthrough completed on `976ddb3`, Issue #59 updated with 8-field traceable Pass/Fail evidence; Issue #58 fix waits for review on [PR #62](https://github.com/DankDaPancake/Veylo/pull/62), and PA4 legacy `%3A` bug on `976ddb3` awaits a small follow-up bugfix PR.

## 2026-12-16 — BOOYAH-49 PR #62 Recheck Fixes (Draft Switch & Stale Queue Refresh Guards)

- Task owner: Phạm Công Khánh (`Cee-Ka`)
- AI tool/model (or unavailable): Antigravity (`gemini-pro-orchestrator-neon`)
- Request/prompt reference and purpose: Resolve the two Medium concurrency race findings reported in `@thepenguinguy123`'s independent recheck of PR #62 (`605e578` for Issue #58): (1) invalidating active AI preparation when switching to or editing another draft, and (2) guarding `reloadQueue` state updates and fetch signals against stale queue refreshes.
- AI-generated work / AI review:
  - Updated `src/app/dispatch/guides/review-workspace.tsx`:
    - Added `queueRefreshTokenRef` and `queueRefreshAbortRef` (with unmount cleanup) and extended `reloadQueue(preserveEditor, { prepareToken, signal })` to abort superseded/parent-aborted `GET /api/dispatch/guides` fetches, suppress `AbortError`/stale errors, and check `isStale()` before `setData(fresh)` and post-refresh editor updates.
    - Extended `cancelInFlightPreparation` with `"context-switch"`, added `handleSelectDraft` (wired to queue draft buttons and conflict comparison draft loads) and `invalidatePreparationForEditing` (wired to draft title/guidance edits, uncertainty flag editors, `Keep my edits`, and mutation handlers `handleCreateManualDraft`, `handleSaveEdits`, `handleApprovePublish`, `handleRejectDraft`, `handleReloadLatestForComparison`).
  - Refined the `Normalization fails, times out, or is cancelled safely` scenario in `openspec/specs/location-guides/spec.md` for draft-switching invalidation and stale queue refresh suppression.
  - Added 4 regression tests (`Finding 1A`, `Finding 1B`, `Finding 2A`, `Finding 2B`) in `src/tests/guides-workspace.test.mjs`.
- Affected files:
  - [openspec/specs/location-guides/spec.md](../../../openspec/specs/location-guides/spec.md)
  - [src/app/dispatch/guides/review-workspace.tsx](../../../src/app/dispatch/guides/review-workspace.tsx)
  - [src/tests/guides-workspace.test.mjs](../../../src/tests/guides-workspace.test.mjs)
  - [docs/ai-log/PA5/Cee-Ka.md](Cee-Ka.md)
- Commands/checks and actual results:
  - `OPENSPEC_TELEMETRY=0 npx --no-install openspec validate location-guides --type spec --strict` -> valid; `--specs` -> `18 passed, 0 failed`.
  - `RUN_NOTE_TIMEOUT_PROBE=1 node --test --test-concurrency=1 tests/guides-*.test.mjs tests/note-normalization*.test.mjs` -> `137 passed, 0 failed, 0 skipped`.
  - `RUN_NOTE_TIMEOUT_PROBE=1 npm test` -> `226 passed, 0 failed, 0 skipped`.
  - `npm run lint` (`eslint .`), `npm run typecheck` (`next typegen && tsc --noEmit`), `npm run build` (`next build --webpack`, `31/31` routes) -> all passed.
  - Playwright `Google Chrome 154.0.8037.57` against `next start` (`VEYLO_F07_MODE=fixture`) + disposable Docker `postgres:18-alpine` (`TZ=UTC`, `veylo_demo`, cleanly stopped and removed) -> `BROWSER_62_RECHECK_OK {"cancelOk":true,"finding1SwitchPreserved":true,"finding2StaleGetIgnored":true}`.
  - `git diff --exit-code 976ddb3 -- src/prisma` and `git diff --check` -> exited `0`.
- Human validation (pending unless performed): Pending `@thepenguinguy123` / `@Yelgsef` re-review and approval on PR #62.
- Requirements/database or other approvals (if applicable): No Prisma schema, migration, seed, or contract changes.
- Outcome, limitations, and remaining work: Both PR #62 race findings fixed with regression coverage and verified locally in Node and Chromium; awaiting reviewer confirmation and merge into `dev`.

## 2026-12-15 — BOOYAH-49 Follow-up: Rider Legacy `pa4-guide%3A...` Route Param Decode Fix

- Task owner: Phạm Công Khánh (`Cee-Ka`)
- AI tool/model (or unavailable): Antigravity (`gemini-pro-orchestrator-neon`)
- Request/prompt reference and purpose: Follow up on the PA4 legacy `pa4-guide%3A...` detail-page failure found during the Issue #59 walkthrough on `origin/dev` (`976ddb36a438214eba7a492c900dc6a18fee590e`): open a separate bugfix PR from `origin/dev` fixing single-encoded route param decoding on `/rider/guides/[guideId]` with unit, SSR integration, and browser regression coverage.
- AI-generated work / AI review:
  - Branched `fix/booyah-49-legacy-guide-route-decode` directly from `origin/dev` (`976ddb3`).
  - Added `decodeGuideIdRouteParam` in `src/lib/guides/validation.ts` to decode dynamic `[guideId]` segments safely once without throwing on malformed percent escapes.
  - Updated `src/app/rider/guides/[guideId]/page.tsx` to decode `params.guideId` once before `requireActiveRiderPage` (avoiding `%253A` redirect double-encoding) and `readMergedRiderGuideById`, and to map `GuideError` `400`/`404` cleanly to `S15-05` (`Guide unavailable`). Left `/api/rider/guides/[guideId]/route.ts` untouched.
  - Added unit tests in `src/tests/guides-domain.test.mjs` and SSR HTML / unauthenticated redirect / post-upgrade `S15-04` assertions in `src/tests/guides-persistence.integration.mjs`.
- Affected files:
  - [src/lib/guides/validation.ts](../../../src/lib/guides/validation.ts)
  - [src/app/rider/guides/%5BguideId%5D/page.tsx](../../../src/app/rider/guides/%5BguideId%5D/page.tsx)
  - [src/tests/guides-domain.test.mjs](../../../src/tests/guides-domain.test.mjs)
  - [src/tests/guides-persistence.integration.mjs](../../../src/tests/guides-persistence.integration.mjs)
  - [docs/ai-log/PA5/Cee-Ka.md](Cee-Ka.md)
- Commands/checks and actual results:
  - `RUN_NOTE_TIMEOUT_PROBE=1 npm test` -> `218 passed, 0 failed, 0 skipped` (includes `decodeGuideIdRouteParam` unit coverage).
  - `npm run lint` (`eslint .`), `npm run typecheck`, `npm run build` (`next build --webpack`, `31/31` routes) -> passed.
  - Disposable Docker `postgres:18-alpine` (`TZ=UTC`, `veylo_demo`, cleanly stopped and removed):
    - Ephemeral Playwright `Google Chrome 154.0.8037.57` (`360x800`) against `next start` (`VEYLO_F07_MODE=fixture`) -> `LEGACY_GUIDE_BROWSER_OK` (`/rider/guides` search PA4 legacy link -> `S15-02`; `EP11-B` `Open full guide` on `stop-pa4-a01` -> `S15-02` -> `← Back`).
    - Fresh `next start` + `node --test tests/rider-touch-targets.browser.mjs` -> `1/1` passed (`1133.93ms`).
    - `node --test tests/guides-persistence.integration.mjs` -> `1/1` passed (`14001.45ms`; verifies legacy `S15-02`, `%253A` `S15-05`, `bad%00id` `S15-05`, single-encoded `/sign-in?next=...`, and superseded `S15-04`).
- Human validation (pending unless performed): Pending reviewer (`@Yelgsef` / QA `#59`) check and PR approval into `dev`.
- Requirements/database or other approvals (if applicable): No Prisma schema, migration, seed, or contract changes.
- Outcome, limitations, and remaining work: Ready for PR review on `fix/booyah-49-legacy-guide-route-decode` against `dev`; awaiting human approval and merge alongside PR #62.

## 2026-12-16 — BOOYAH-49 PR #63 Review Fixes (Legacy ID >160 Chars & Post-Login Guide Redirect)

- Task owner: Phạm Công Khánh (`Cee-Ka`)
- AI tool/model (or unavailable): Antigravity (`gemini-pro-orchestrator-neon`)
- Request/prompt reference and purpose: Resolve the two pre-existing navigation findings identified in `@thepenguinguy123`'s review of PR #63 (`664af88`): (1) support canonical PA4 legacy guide IDs exceeding 160 characters (up to 255 address code points / 1370 encoded chars) consistently across search, detail page, API, and note submission while preserving the 160-char limit for regular IDs; (2) restore valid Rider guide detail URLs (`/rider/guides/...`, `/rider/guides/notes?...`) after sign-in while keeping redirect safety and existing routes intact.
- AI-generated work / AI review:
  - Updated `src/lib/guides/validation.ts` to share client-safe Web `TextEncoder`/`TextDecoder`/Base64URL `legacyGuideId` & `decodeLegacyAddressKey`, add `validateGuideId` (allowing regular IDs `<= 160` and canonical PA4 legacy IDs up to 255 address code points / `1370` chars), and validate `sourceGuideId` via `validateGuideId`.
  - Updated `src/lib/guides/adapters/prisma-repository.ts`, `src/lib/guides/runtime.ts`, and `src/lib/guides/service.ts` to reuse the shared helpers from `validation.ts` and call `validateGuideId` on guide lookups.
  - Added `src/app/sign-in/destination.ts` (`resolveSignInDestination`) allowing verified internal `/rider/guides` and `/rider/guides/<valid-id>` (plus optional `returnTo`) and `/rider/guides/notes` targets while rejecting traversal, external/protocol-relative URLs, double-encoded legacy IDs, hash fragments, and unknown params; wired into `src/app/sign-in/page.tsx`. Left `src/lib/auth/**` untouched.
  - Updated `src/app/rider/guides/[guideId]/page.tsx` to preserve sanitized `returnTo` query context across `/sign-in?next=...` redirects when present.
  - Added unit tests in `src/tests/guides-domain.test.mjs` (`112`/`113`/`114`-byte Unicode / `255`/`256`-char boundaries and `resolveSignInDestination`) and boundary DB integration assertions in `src/tests/guides-persistence.integration.mjs` (`160`/`161`/`162` chars across search, API, and SSR).
- Affected files:
  - [src/lib/guides/validation.ts](../../../src/lib/guides/validation.ts)
  - [src/lib/guides/adapters/prisma-repository.ts](../../../src/lib/guides/adapters/prisma-repository.ts)
  - [src/lib/guides/runtime.ts](../../../src/lib/guides/runtime.ts)
  - [src/lib/guides/service.ts](../../../src/lib/guides/service.ts)
  - [src/app/sign-in/destination.ts](../../../src/app/sign-in/destination.ts)
  - [src/app/sign-in/page.tsx](../../../src/app/sign-in/page.tsx)
  - [src/app/rider/guides/%5BguideId%5D/page.tsx](../../../src/app/rider/guides/%5BguideId%5D/page.tsx)
  - [src/tests/guides-domain.test.mjs](../../../src/tests/guides-domain.test.mjs)
  - [src/tests/guides-persistence.integration.mjs](../../../src/tests/guides-persistence.integration.mjs)
  - [docs/ai-log/PA5/Cee-Ka.md](Cee-Ka.md)
- Commands/checks and actual results:
  - `RUN_NOTE_TIMEOUT_PROBE=1 npm test` -> `220 passed, 0 failed, 0 skipped` (`24178.13ms`).
  - `npm run lint` (`eslint .`), `npm run typecheck` (`next typegen && tsc --noEmit`), `npm run build` (`next build --webpack`, `31/31` routes) -> all passed.
  - Disposable Docker `postgres:18-alpine` (`TZ=UTC`, `veylo_demo`, cleanly stopped and removed):
    - `node --test tests/guides-persistence.integration.mjs` -> `1/1` passed (`14072.35ms`).
    - `node --test tests/admin.integration.mjs` -> `4/4` passed (`37821.24ms`).
    - Playwright `Google Chrome 154.0.8037.57` (`360x800`) on `next start` (`VEYLO_F07_MODE=fixture`):
      - `BROWSER_63_MAIN_OK {"id113Len":161,"id114Len":162,"restoredAfterLogin":true}`
      - `BROWSER_63_FALLBACK_OK {"evilNextFallbackRoot":true}`
    - `node --test tests/rider-touch-targets.browser.mjs` -> `1/1` passed (`1084.32ms`).
  - `git diff --exit-code 976ddb3 -- src/prisma`, `git diff --exit-code 976ddb3 -- src/lib/auth`, and `git diff --check` -> exited `0`.
- Human validation (pending unless performed): Pending `@thepenguinguy123` / `@Yelgsef` re-review and approval on PR #63.
- Requirements/database or other approvals (if applicable): No Prisma schema, migration, seed, or `src/lib/auth/**` changes.
- Outcome, limitations, and remaining work: Ready for PR #63 merge review on `fix/booyah-49-legacy-guide-route-decode` targeting `dev`.

## 2026-12-16 — BOOYAH-49 PR #63 Rebase onto origin/dev (265cfb3)

- Task owner: Phạm Công Khánh (`Cee-Ka`)
- AI tool/model (or unavailable): Antigravity (`gemini-pro-orchestrator-neon`)
- Request/prompt reference and purpose: Rebase PR #63 (`fix/booyah-49-legacy-guide-route-decode`) onto `origin/dev` (`265cfb39a830f5b37468eb90116f71944afcd018`) after PR #62 merged into `dev`, resolving conflicts cleanly and re-verifying all checks.
- AI-generated work / AI review:
  - Rebased the two PR #63 commits (`0505c62`, `f307040`) onto `origin/dev` (`265cfb3`).
  - Resolved append-only merge conflicts in `src/tests/guides-domain.test.mjs` (retaining both `origin/dev`'s `createFixtureNormalizationAdapter` cancellation test and PR #63's route-decode, legacy-ID boundary, and sign-in destination tests) and `docs/ai-log/PA5/Cee-Ka.md` (preserving all `origin/dev` entries followed chronologically by PR #63 entries).
- Affected files:
  - [src/tests/guides-domain.test.mjs](../../../src/tests/guides-domain.test.mjs)
  - [docs/ai-log/PA5/Cee-Ka.md](Cee-Ka.md)
- Commands/checks and actual results:
  - `git diff --exit-code origin/dev -- src/prisma` and `git diff --exit-code origin/dev -- src/lib/auth` -> exited `0`.
  - `cd src && OPENSPEC_TELEMETRY=0 npx --no-install openspec validate --specs` -> `18 passed, 0 failed`.
  - `cd src && RUN_NOTE_TIMEOUT_PROBE=1 npm test` -> `229 passed, 0 failed, 0 skipped` (`24891.30ms`).
  - `cd src && npm run lint` (`eslint .`), `npm run build` (`next build --webpack`, `31/31` routes), `npm run typecheck` (`next typegen && tsc --noEmit`) -> all passed.
  - Disposable Docker `postgres:18-alpine` (`TZ=UTC`, `127.0.0.1:54399/veylo_demo`, cleanly stopped and removed): `migrate deploy` (`6` migrations), four baseline seeds (`seed.ts`, `seed-pa4.ts`, `seed-rider.ts`, `seed-pa5.ts`), and `node --test tests/guides-persistence.integration.mjs` -> `1/1` passed (`14074.95ms`, total `19190.44ms`).
- Human validation (pending unless performed): Pending `@thepenguinguy123` / `@Yelgsef` re-review and approval on PR #63.
- Requirements/database or other approvals (if applicable): No Prisma schema, migration, seed, or `src/lib/auth/**` changes.
- Outcome, limitations, and remaining work: PR #63 cleanly rebased onto `origin/dev` (`265cfb3`) with all automated checks re-verified; pushed to `fix/booyah-49-legacy-guide-route-decode` awaiting human review and merge.

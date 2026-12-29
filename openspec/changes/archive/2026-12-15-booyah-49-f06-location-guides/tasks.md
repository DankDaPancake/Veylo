# Tasks

## 1. Domain, Policy, and Adapter Contracts

- [x] 1.1 Khánh · 1.5h · Implement F06 domain types, address-key normalization, strict input validation (`1–500` trimmed note text, draft/review inputs, NUL and unknown-field rejection), and active role/hub authorization policy (`src/lib/guides/types.ts`, `validation.ts`, `policy.ts`); verify Node 24 TypeScript import compatibility and `tsc --noEmit`.
- [x] 1.2 Khánh · 2h · Define `GuideRepository`, `GuideNormalizationAdapter`, and `GuideAuditLogger` interfaces and implement fixture-backed adapters aligned with `docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json` (`v0.1.1`) (`src/lib/guides/adapters/*`); verify `success`, `missing-fact`, `timeout`, rejected-draft retention, and `guide-publication` audit alignment.
- [x] 1.3 Khánh · 2h · Implement core F06 orchestration (`src/lib/guides/service.ts`) and pure HTTP handler factory (`src/lib/guides/http.ts`) for `UC15`, `UC16`, and `UC18` with raw-note-first persistence, idempotent retry, manual fallback on AI failure/timeout, optimistic revision/version conflict guards, and `guide-publication` audit hooks; verify with targeted unit tests.

## 2. Route Handlers and User Interfaces

- [x] 2.1 Khánh · 2h · Implement active-actor session/DB auth guard (`src/lib/guides/auth.ts`), runtime composition with read-only PA4 `PublishedGuide` compatibility (`src/lib/guides/runtime.ts`), and all 9 Route Handlers (`src/app/api/rider/guides/**`, `src/app/api/dispatch/guides/**`); verify with `npm run typecheck` and `npm run lint`.
- [x] 2.2 Khánh · 2h · Build Rider mobile UI (`/rider/guides`, `/rider/guides/[guideId]`, `/rider/guides/notes`, `forbidden.tsx`) and refine `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx` with `EP11-B` full-guide and note-submission links while preserving PA4 `PublishedGuide` preview and N04 `360px` touch-target compliance; verify via `npm run build`.
- [x] 2.3 Khánh · 2h · Build Dispatcher guide review and publication UI (`/dispatch/guides`, `review-workspace.tsx`, `guides.module.css`, `forbidden.tsx`) supporting queue triage, source-vs-draft comparison, uncertainty display, fixture AI preparation (`success`, `missing-fact`, `timeout`), manual drafting fallback, edits, explicit approve/reject confirmations, and `409` conflict reload; verify via `npm run lint` and `npm run build`.

## 3. Automated Tests, QA Handoff, and Review

- [x] 3.1 Khánh · 2h · Add unit, `pa5-shared-data-contract-v0.1.json` oracle, `N07` 50-concurrent-write/replay, `N13` adversarial authorization (`>= 20` edge cases), `N18` audit, and 9-route HTTP handler tests (`src/tests/guides-domain.test.mjs`, `src/tests/guides-http.test.mjs`); verify all suites pass under `npm test`.
- [x] 3.2 Khánh · 1.5h · Author `>= 10` `UC09` functional test cases in `docs/test/PA5-UC09-cases.md` for `BOOYAH-52`, run full repository verification (`npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `openspec validate --strict`, `git diff --check`), record `docs/ai-log/PA5/Cee-Ka.md` and `docs/ai-log/README.md`, push branch, open PR to `dev`, and update Jira `BOOYAH-49`.
- [ ] 3.3 Trung · Review · Perform peer review of the `BOOYAH-49` PR (`d138f67` reviewed, `d740ea5` rechecked) and provide final PR approval once recheck findings are verified.

## 4. F07 Hookup and PR #47 Review Remediation

- [x] 4.1 Khánh · 2h · Bind `BOOYAH-50` `normalizeNote` adapter (`src/lib/guides/adapters/f07-normalizer.ts`) with lossless `uncertaintyFlags`, explicit error categories, preparation `requestId` idempotency, and live-vs-fixture runtime selection (`src/lib/guides/runtime.ts`); verify with `src/tests/guides-f07-integration.test.mjs`.
- [x] 4.2 Khánh · 2h · Resolve PR #47 findings in domain/service/HTTP (precedence-before-filter search merge, canonical `sourceGuideId` resolution, atomic publication/audit rollback boundary, and user-scoped pending-note helper `src/lib/guides/pending-note.ts`); verify with `npm test`.
- [x] 4.3 Khánh · 1.5h · Update Rider/Dispatcher UIs (non-destructive `409` compare & reload error handling, `401` session recovery, structured uncertainty display, live vs fixture UI controls) and align `docs/test/PA5-UC09-cases.md` (`UC09-06` + `BOOYAH-46` `TestPlan`); run full gates, append `docs/ai-log/PA5/Cee-Ka.md`, push PR #47, reply to review threads, and update Jira `BOOYAH-49`.

## 5. Persistent Storage (`BOOYAH-47`), Transactional N18 Audit (`BOOYAH-48`), and Shared Navigation

- [x] 5.1 Khánh · 1.5h · Update `GuideRepository` (`savePreparationResult`) and `src/lib/guides/service.ts` (`crypto.randomUUID()` `requestId`, atomic preparation + AI draft persistence) and sync `createFixtureGuideRepository`; verify existing unit/F07 tests pass.
- [x] 5.2 Khánh · 2h · Implement `PrismaGuideRepository` & `PrismaGuideAuditLogger` (`src/lib/guides/adapters/prisma-repository.ts`) against `BOOYAH-47` tables/triggers and wire `BOOYAH-48` `recordAudit` inside `approveDraftAndPublish` plus shared runtime/navigation (`src/lib/guides/runtime.ts`, `src/app/page.tsx`, `src/app/dispatch/page.tsx`, `src/app/rider/page.tsx`, `review-workspace.tsx`); verify `npm test`, `npm run lint`, `npm run build`, and `npm run typecheck`.
- [x] 5.3 Khánh · 2h · Add `src/tests/guides-persistence.integration.mjs` and run end-to-end PostgreSQL 18 integration checks (note/prep idempotency, PA4 legacy upgrade, forced audit failure rollback, replay/concurrency, server restart readback, `/api/admin/audit` metadata omission, shared navigation) alongside `pa5-storage` and `admin` regression suites; record AI log and update PR #47, Issues #55/#57, and Jira `BOOYAH-49`.
- [x] 5.4 Khánh · 1h · Resolve PR #47 recheck findings from `@Yelgsef` (coalesce overlapping in-flight preparations by `(hubId, noteId, requestId)` in `src/lib/guides/service.ts`; serialize fixture-repository approval/review writes so concurrent approvals emit one audit event for the winning guide), add regression tests, and run live OpenRouter F07 smoke check on synthetic PA5 notes.

## Workflow follow-up

- Keep `openspec/changes/booyah-49-f06-location-guides/` active during PR review; after review feedback is resolved, run `openspec-sync-specs` and `openspec-archive-change`, fix relative links after moving into `openspec/changes/archive/YYYY-MM-DD-booyah-49-f06-location-guides/`, re-run checks, and push the archive commit.

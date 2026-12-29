# Design: F06 Location Notes, Guide Review and Publication (Phase 1 Manual Slice)

## Context

PA4 (`BOOYAH-40`) introduced a minimal `PublishedGuide(hubId, addressKey, guidance)` table rendered on the Rider assigned-stop page (`src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx`). `BOOYAH-47` (`pa5-shared-data-contract`) published `docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json` (`v0.1.1`) defining shared synthetic users, hubs, raw notes (`pa5-note-full`, `pa5-note-partial`, `pa5-note-timeout`), preparation outcomes (`success`, `missing-fact`, `timeout`), `pa5-guide-full`, `pa5-draft-rejected`, and `pa5-audit-publish`.

In Phase 1 (`BOOYAH-49`), `src/prisma/schema.prisma`, `src/prisma/migrations/**`, shared seeds, shared navigation, live F01 audit tables (`BOOYAH-48`), and live F07 AI inference (`BOOYAH-50`) are owned by separate issues and are NOT yet integrated until 14 December.

## Goals / Non-Goals

**Goals:**
- Deliver full F06 domain rules, validation, authorization, HTTP APIs, Rider mobile UI, and Dispatcher review UI in Phase 1 without touching shared schema, migrations, seeds, auth files, or navigation.
- Isolate persistence, AI normalization, and audit logging behind clean TypeScript interfaces (`GuideRepository`, `GuideNormalizationAdapter`, `GuideAuditLogger`) so 14 December hookup only swaps adapter implementations at the composition root (`src/lib/guides/runtime.ts`).
- Preserve zero-regression compatibility with PA4 `PublishedGuide` rows and `tests/rider-touch-targets.browser.mjs`.
- Deliver `>= 10` `UC09` functional test cases in `docs/test/PA5-UC09-cases.md`.

**Non-Goals:**
- Adding Prisma models or migrations in `src/prisma/`.
- Calling live external LLM APIs or writing to F01 audit database tables during Phase 1.

## Decisions

### 1. Decoupled Hexagonal / Adapter Architecture (`src/lib/guides/`)

Define pure domain contracts and service logic in Node-24-runnable `.ts` modules (explicit `.ts` relative imports, erasable TS syntax, zero `"server-only"` or `@/` imports in domain/adapters/service/http):
- **`GuideRepository` (`types.ts`)**: Encapsulates atomic note creation with idempotency keys (`(hubId, authorId, addressKey, clientRequestId)`), preparation metadata recording, private draft CRUD (`UNAPPROVED` / `APPROVED` / `REJECTED`), optimistic revision/version transitions (`approveDraftAndPublish`, `rejectDraft`), and Rider published-guide lookups (including superseded-version lookup).
- **`GuideNormalizationAdapter` (`types.ts`)**: Exposes `normalize({ noteId, hubId, addressKey, rawText, simulateOutcome? })` returning `{ outcome, mode, draft, manualFallback, publicationChanged, errorMessage? }`. Phase 1 binds `createFixtureNormalizationAdapter()` aligned with `pa5-shared-data-contract-v0.1.json` (`v0.1.1`) and non-fabricating deterministic extraction for new notes. Phase 2 (14 Dec) swaps in Trung's `BOOYAH-50` adapter implementing the same contract or a thin mapper.
- **`GuideAuditLogger` (`types.ts`)**: Exposes `record({ action: "guide-publication", actorId, hubId, resourceId, occurredAt, metadata })`. Phase 1 binds `createInMemoryGuideAuditLogger()`; Phase 2 swaps in Đăng's `BOOYAH-48` audit persistence logger.
- **Alternative considered:** Embedding direct in-memory arrays inside Next.js Route Handlers. Rejected because it would couple routes to Phase 1 storage and require rewriting route/UI/test code on 14 December.

### 2. Active-Actor Auth Guard Without Editing Shared `lib/auth/`

Shared helpers `src/lib/auth/require-hub-role.ts` and `src/lib/auth/require-role.ts` currently check `role` and `hubId` without verifying `user.isActive`. Because modifying shared auth files is out of scope for Phase 1, `src/lib/guides/auth.ts` queries `getAuth().api.getSession({ headers })` plus `getPrisma().user.findUnique(..., { select: { id, name, role, hubId, isActive } })`, and pure policy functions (`assertActiveRider`, `assertActiveDispatcher`) deny `isActive === false` with `403 FORBIDDEN`. This matches `BOOYAH-47` (`pa5-rider-inactive` denied) without altering any shared file.

### 3. Read-Only PA4 `PublishedGuide` Compatibility Bridge & Local Hub Fixture Seeding

`src/lib/guides/runtime.ts` composes a `globalThis`-cached Phase 1 repository, fixture normalizer, and memory audit logger:
- Reads from Prisma `PublishedGuide` (`hubId`, `addressKey`, `guidance`) strictly read-only when serving Rider search, Rider direct view, and the Rider stop preview, giving precedence to newly approved F06 publications for the same `(hubId, addressKey)` while preserving existing PA4 seeded guides (such as `Synthetic guide: use the signed visitor entrance.`).
- Lazily seeds local fixture notes/draft/guide (`pa5-shared-data-contract-v0.1.json`) into operating hub codes (`hub-a`, `pa4-a`) when accessed by local seeded demo accounts, while NEVER seeding authorization-test hubs (`hub-b`, `pa5-hub-b`), preserving cross-hub denial fixtures.
- **Alternative considered:** Relying solely on `pa5-hub-a` IDs. Rejected because seeded `veylo_demo` users belong to `hub-a` / `pa4-a`, so local manual testing with `/sign-in` needs operating-hub fixture items ready out of the box without modifying `seed*.ts`.

### 4. Security, Privacy, and Optimistic Concurrency Invariants

- **Strict Rider DTO projection (`toRiderPublishedGuideView`)**: Explicitly constructs `{ id, hubId, addressKey, location, title, guidance, version, publishedAt, superseded, supersededFromVersion }` so raw note text, source note ID, draft IDs, uncertainty flags, reviewer IDs, recipient PII, order details, access codes, and POD data can never serialize to Rider endpoints or React props.
- **Idempotency & N07 Concurrency**: `createRawNote` deduplicates by `(hubId, authorId, addressKey, clientRequestId)`; identical replays return `{ created: false, note }` (HTTP `200`), mismatched payloads throw `409 IDEMPOTENCY_CONFLICT`, and distinct submissions without `clientRequestId` or with new keys succeed independently even for identical observation text.
- **Optimistic Review & Publication Guards**: `updateDraft`, `rejectDraft`, and `approveDraftAndPublish` verify `draft.status === "UNAPPROVED"`, `draft.revision === expectedDraftRevision`, and (for approval) current guide version equals `expectedPublishedVersion` (0 if none exists). Conflicts return `409` (`ALREADY_REVIEWED`, `DRAFT_CONFLICT`, or `GUIDE_VERSION_CONFLICT`) while preserving raw notes and current published guides; UI retains unsaved edits and offers reload-and-compare.
- **Raw Note Preservation & AI Failure Isolation**: `submitLocationNote` persists the raw note independently and never invokes AI. `prepareDraftFromNote` wraps adapter execution in `try/catch` so unexpected throws degrade safely into a recorded `"unavailable"` preparation with `manualFallbackRequired: true`, never deleting notes or altering publications.

### 5. UI & Navigation Preservation

- Rider views (`/rider/guides`, `/rider/guides/[guideId]`, `/rider/guides/notes`) reuse `src/app/delivery.module.css` (`360px` viewport safe, `>= 44x44px` touch targets, WCAG AA contrast).
- `src/app/rider/shifts/[shiftId]/stops/[stopId]/page.tsx` retains exact `"Delivery details"` and `"Published location guide"` `<details>` summary markup so `tests/rider-touch-targets.browser.mjs` remains green, adding only `Open full guide` (`EP11-B` with sanitized `returnTo`) and `Submit location note` links.
- Dispatcher review view (`/dispatch/guides`) uses dedicated CSS (`guides.module.css`) following the `reports.module.css` layout and provides side-by-side raw-note/draft comparison, uncertainty display, fixture outcome selector (`Contract default`, `success`, `missing-fact`, `timeout`), manual drafting fallback, explicit approve/reject confirmations with cancel (`3d`), and conflict reload.

## Risks / Trade-offs

- **In-memory Phase 1 state resets on server restart** → Acceptable for Phase 1 manual verification; `GuideRepository` interface ensures clean replacement with Prisma persistence on 14 December (`BOOYAH-47`).
- **Node 24 native TypeScript test execution vs Next.js bundling** → Enforcing relative `.ts` imports and erasable syntax in `src/lib/guides/` (excluding `auth.ts`/`runtime.ts`) guarantees `npm test`, `npm run typecheck`, and `npm run build` all pass cleanly.
- **Dual fixture hubs vs demo database hubs** → Mapping operating hub codes (`hub-a`, `pa4-a`) lazily while excluding `hub-b`/`pa5-hub-b` enables both contract unit tests (`pa5-hub-a`/`pa5-hub-b`) and local `/sign-in` manual demos (`dispatcher-a@example.test`, `rider@example.test`) without touching shared seeds.

### 6. Live F07 Binding (`BOOYAH-50`) & PR #47 Review Hardening

- **`f07-normalizer.ts` (`BOOYAH-50` Integration)**: `src/lib/guides/adapters/f07-normalizer.ts` adapts `normalizeNote` from `src/lib/ai/note-normalization/index.ts`. `src/lib/guides/runtime.ts` selects this live adapter by default (using `OPENROUTER_API_KEY` and `VEYLO_F07_ENDPOINT` defaulting to `OPENROUTER_CHAT_ENDPOINT`) and uses `createFixtureNormalizationAdapter` only when `VEYLO_F07_MODE=fixture`. In live mode, `simulateOutcome` overrides are rejected with `400 VALIDATION_ERROR`.
- **Lossless Uncertainty Representation**: `GuideUncertaintyFlag` (`{ field, kind: "missing" | "ambiguous", sourceExcerpt: string | null }`) is persisted on drafts and preparations alongside reversible string projections (`formatUncertaintyFlag` / `parseUncertaintyFlagString`) so neither missing nor ambiguous evidence is lost.
- **Explicit Error Categories & Preparation Idempotency**: F07 error codes (`TIMEOUT`, `INVALID_RESPONSE`, `INVALID_INPUT`, `PROVIDER_UNAVAILABLE`, `PROVIDER_ERROR`, `CANCELLED`) map one-to-one to `GuidePreparationOutcome` plus `errorCode` and `elapsedMs`. Supplying a `requestId` deduplicates retries via `findPreparationByRequestId`.
- **Atomic Publication & Audit Boundary**: `approveDraftAndPublish(input, recordAudit)` invokes the `guide-publication` audit hook before committing draft/guide state changes so a logger failure prevents silent unaudited publication and keeps the draft `UNAPPROVED` for safe retry.
- **Precedence-Before-Filter Search Merge**: `mergeAndFilterRiderGuideViews` resolves F06 vs legacy PA4 `PublishedGuide` precedence across all hub guides before applying search queries, preventing superseded PA4 guidance from leaking on terms removed in newer F06 revisions.
- **Canonical `sourceGuideId` & `401`/`409` Client Recovery**: Note submissions from a guide carry `sourceGuideId` so unchanged locations map back to the canonical `addressKey`. Rider note forms persist pending drafts in user-scoped `sessionStorage` (`src/lib/guides/pending-note.ts`) across `401` sign-in redirects, and Dispatcher `409` reloads compare server revisions without overwriting unsaved edits.

## 7. Durable PostgreSQL Storage, Transactional N18 Audit, and Shared Navigation (BOOYAH-47 / BOOYAH-48 Integration)

Following the merge of `BOOYAH-47` (PR #49) and `BOOYAH-48` (PR #50) onto `dev`, `src/lib/guides/` integrates durable PostgreSQL persistence and transactional N18 audit recording without editing `src/prisma/schema.prisma`, migrations, or shared seed scripts:

- **`PrismaGuideRepository` & `PrismaGuideAuditLogger` (`src/lib/guides/adapters/prisma-repository.ts`)**:
  - Uses pure relative `.ts` imports so it stays testable alongside the domain contracts and binds into `src/lib/guides/runtime.ts` by default (with opt-in `VEYLO_GUIDES_STORAGE=fixture` fallback when explicitly configured for isolated manual demos without DB writes).
  - **Atomic Preparation (`savePreparationResult`)**: Generates collision-free default `requestId` values (`prep-${randomUUID()}`), runs `GuideDraft` (`origin: "AI"`, `status: "UNAPPROVED"`) and `GuidePreparation` writes inside a single `prisma.$transaction`, and maps adapter fallback categories onto `GuidePreparation_outcome_check`-compatible values (`timeout | invalid-json | quota-exhausted | unavailable` with `errorMessage = dbOutcome`) while preserving structured `uncertaintyFlags` in `uncertainty: TEXT[]` via `formatUncertaintyFlag` / `parseUncertaintyFlagString` (backwards-compatible with `seed-pa5.ts`). Catches `P2002` races on `(hubId, noteId, requestId)` to return the persisted preparation cleanly as `replayed: true`.
  - **Atomic Publication, PA4 Legacy Preservation & N18 Audit (`approveDraftAndPublish`)**:
    1. Locks the target `GuideDraft` (`FOR UPDATE`) and acquires `pg_advisory_xact_lock` on `(hubId, addressKey)`.
    2. Verifies `status === "UNAPPROVED"`, `revision === expectedDraftRevision`, and active guide version (`0`, `1` for an unversioned PA4 `PublishedGuide`, or current `GuidePublication.version`) === `expectedPublishedVersion`.
    3. Transitions `GuideDraft` (`APPROVED`, `revision + 1`), inserts `GuideReviewDecision`, supersedes any active `GuidePublication` (or preserves an existing PA4 `PublishedGuide` with `currentPublicationId === null` as a `decisionId: null`, `version: 1`, `supersededAt` snapshot before version `2`), creates the new current `GuidePublication` (`location = note.location`, `addressKey = note.addressKey`, `title = draft.title`, `guidance = draft.guidance`), and upserts `PublishedGuide`.
    4. Invokes `recordAudit(tx, reviewerId, { action: "guide-publication", resourceType: "GuidePublication", resourceId: publication.id, hubId, metadata })` from `src/lib/audit/record.ts` inside the **exact same `prisma.$transaction`** so any audit write failure rolls back draft approval, review decision, publication version, and Rider projection atomically.
    5. Ensures `rejectDraft` records only `GuideDraft` (`REJECTED`) + `GuideReviewDecision` (`rejected` with mandatory reason) and never writes `GuidePublication` or `guide-publication` `AuditEvent` rows.
- **Shared Workspace Navigation**: Adds direct F06 entry links on `/` (`/dispatch/guides`, `/rider/guides`), `/dispatch` (`Location guides review`), and `/rider` (`Location guides`, `Submit location note`) matching `delivery.module.css` (`>= 44px` touch targets) and keeping role access enforced at every target route.
- **In-Flight Preparation Coalescing & Fixture Write Serialization (PR #47 Recheck Remediation)**:
  - `createGuideService` (`src/lib/guides/service.ts`) synchronously coalesces overlapping in-flight `prepareDraftFromNote` calls keyed by `(hubId, noteId, requestId)` before invoking `normalizer.normalize`, preventing duplicate F07 provider invocations/charges while returning `{ replayed: true }` with the shared preparation and draft to followers.
  - `createFixtureGuideRepository` (`src/lib/guides/adapters/fixture-repository.ts`) serializes `updateDraft`, `approveDraftAndPublish`, and `rejectDraft` behind a per-repository write lock so concurrent approval races detect `ALREADY_REVIEWED` or `GUIDE_VERSION_CONFLICT` before invoking `auditLogger.record`, matching the PostgreSQL transaction path (`>= 1` winning publication → `1` audit event, `0` ghost events).

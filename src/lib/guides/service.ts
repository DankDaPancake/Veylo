import { randomUUID } from "node:crypto";
import {
  assertActiveDispatcher,
  assertActiveRider,
  toRiderPublishedGuideView,
} from "./policy.ts";
import type {
  GuideActor,
  GuideAuditLogger,
  GuideAuditRecord,
  GuideDraft,
  GuideNormalizationAdapter,
  GuideNormalizationResult,
  GuidePreparationRecord,
  GuideRepository,
  GuideReviewDecision,
  LocationRawNote,
  PublishedLocationGuide,
  RiderPublishedGuideView,
} from "./types.ts";
import {
  GuideError,
  normalizeAddressKey,
  validateApproveDraftInput,
  validateCreateManualDraftInput,
  validatePrepareNoteInput,
  validateRejectDraftInput,
  validateResourceId,
  validateSearchQuery,
  validateSubmitNoteInput,
  validateUpdateDraftInput,
} from "./validation.ts";

export type GuideServiceDeps = {
  repository: GuideRepository;
  normalizer: GuideNormalizationAdapter;
  auditLogger: GuideAuditLogger;
  storageMode?: "prisma" | "fixture";
  clock?: () => Date;
};

export type DispatcherGuideQueuePayload = {
  hubId: string;
  storageMode: "prisma" | "fixture";
  adapter: { name: string; mode: "fixture" | "live" };
  notes: LocationRawNote[];
  preparations: GuidePreparationRecord[];
  drafts: GuideDraft[];
  decisions: GuideReviewDecision[];
  publishedGuides: PublishedLocationGuide[];
  auditEvents: GuideAuditRecord[];
};

export type SubmitNoteOptions = {
  resolveCanonicalGuide?: (
    hubId: string,
    guideId: string,
  ) => Promise<{ hubId: string; addressKey: string; location: string } | null>;
};

export type PrepareDraftOptions = {
  signal?: AbortSignal;
};

export type PrepareDraftResult = {
  note: LocationRawNote;
  preparation: GuidePreparationRecord;
  draft: GuideDraft | null;
  manualFallbackRequired: boolean;
  replayed: boolean;
};

export type GuideService = ReturnType<typeof createGuideService>;

export function createGuideService({
  repository,
  normalizer,
  auditLogger,
  storageMode = "fixture",
  clock = () => new Date(),
}: GuideServiceDeps) {
  const nowIso = () => clock().toISOString();
  const inFlightPreparations = new Map<string, Promise<PrepareDraftResult>>();

  return {
    async submitLocationNote(actor: GuideActor | null, input: unknown, options?: SubmitNoteOptions) {
      const rider = assertActiveRider(actor);
      const valid = validateSubmitNoteInput(input);
      let resolvedAddressKey = valid.addressKey;

      if (valid.sourceGuideId) {
        const repoGuide = await repository.findPublishedGuideById(rider.hubId, valid.sourceGuideId);
        const canonical =
          repoGuide ??
          (options?.resolveCanonicalGuide ? await options.resolveCanonicalGuide(rider.hubId, valid.sourceGuideId) : null);

        if (
          canonical &&
          canonical.hubId === rider.hubId &&
          normalizeAddressKey(canonical.location) === valid.addressKey
        ) {
          resolvedAddressKey = canonical.addressKey;
        }
      }

      // Persist raw field note strictly before any AI preparation runs (FR-06-2).
      return repository.createRawNote({
        hubId: rider.hubId,
        location: valid.location,
        addressKey: resolvedAddressKey,
        authorId: rider.userId,
        rawText: valid.rawText,
        clientRequestId: valid.clientRequestId,
        createdAt: nowIso(),
      });
    },

    async searchPublishedGuides(actor: GuideActor | null, rawQuery?: string | null): Promise<RiderPublishedGuideView[]> {
      const rider = assertActiveRider(actor);
      const query = validateSearchQuery(rawQuery);
      const guides = await repository.searchCurrentPublishedGuides(rider.hubId, query);
      return guides.map((guide) => toRiderPublishedGuideView(guide, null));
    },

    async getPublishedGuide(actor: GuideActor | null, rawGuideId: unknown): Promise<RiderPublishedGuideView> {
      const rider = assertActiveRider(actor);
      const guideId = validateResourceId(rawGuideId, "guideId");
      const found = await repository.findPublishedGuideById(rider.hubId, guideId);
      if (!found) {
        throw new GuideError(404, "GUIDE_UNAVAILABLE");
      }
      if (found.isCurrent) {
        return toRiderPublishedGuideView(found, null);
      }
      const current = await repository.findCurrentPublishedGuideByAddress(rider.hubId, found.addressKey);
      if (!current) {
        throw new GuideError(404, "GUIDE_UNAVAILABLE");
      }
      return toRiderPublishedGuideView(current, found.version);
    },

    async getStopGuidePreview(actor: GuideActor | null, rawAddress: string): Promise<RiderPublishedGuideView | null> {
      const rider = assertActiveRider(actor);
      const addressKey = normalizeAddressKey(rawAddress);
      if (!addressKey) return null;
      const current = await repository.findCurrentPublishedGuideByAddress(rider.hubId, addressKey);
      return current ? toRiderPublishedGuideView(current, null) : null;
    },

    async getReviewQueue(actor: GuideActor | null): Promise<DispatcherGuideQueuePayload> {
      const dispatcher = assertActiveDispatcher(actor);
      const [notes, preparations, drafts, decisions, publishedGuides, auditEvents] = await Promise.all([
        repository.listRawNotes(dispatcher.hubId),
        repository.listPreparations(dispatcher.hubId),
        repository.listDrafts(dispatcher.hubId),
        repository.listReviewDecisions(dispatcher.hubId),
        repository.listPublishedGuides(dispatcher.hubId),
        auditLogger.listByHub(dispatcher.hubId),
      ]);
      return {
        hubId: dispatcher.hubId,
        storageMode,
        adapter: { name: normalizer.name, mode: normalizer.mode },
        notes,
        preparations,
        drafts,
        decisions,
        publishedGuides,
        auditEvents,
      };
    },

    async prepareDraftFromNote(
      actor: GuideActor | null,
      rawNoteId: unknown,
      rawBody?: unknown,
      options?: PrepareDraftOptions,
    ): Promise<PrepareDraftResult> {
      const dispatcher = assertActiveDispatcher(actor);
      const noteId = validateResourceId(rawNoteId, "noteId");
      const { simulateOutcome, requestId: explicitRequestId } = validatePrepareNoteInput(rawBody);

      if (normalizer.mode === "live" && simulateOutcome !== undefined) {
        throw new GuideError(400, "VALIDATION_ERROR", [
          { field: "simulateOutcome", message: "simulateOutcome is only permitted in fixture mode" },
        ]);
      }

      const coalesceKey = explicitRequestId
        ? `${dispatcher.hubId.length}:${dispatcher.hubId}:${noteId.length}:${noteId}:${explicitRequestId}`
        : null;

      if (coalesceKey) {
        const active = inFlightPreparations.get(coalesceKey);
        if (active) {
          const shared = await active;
          return {
            ...structuredClone(shared),
            replayed: true,
          };
        }
      }

      const execute = async (): Promise<PrepareDraftResult> => {
        const note = await repository.getRawNoteById(dispatcher.hubId, noteId);
        if (!note) {
          throw new GuideError(404, "NOTE_NOT_FOUND", [
            { field: "noteId", message: "Location raw note not found in this hub" },
          ]);
        }

        if (explicitRequestId) {
          const existingPrep = await repository.findPreparationByRequestId(dispatcher.hubId, note.id, explicitRequestId);
          if (existingPrep) {
            const existingDraft = existingPrep.draftId
              ? await repository.getDraftById(dispatcher.hubId, existingPrep.draftId)
              : null;
            return {
              note,
              preparation: existingPrep,
              draft: existingDraft,
              manualFallbackRequired: existingPrep.manualFallback || !existingDraft,
              replayed: true,
            };
          }
        }

        const requestId = explicitRequestId ?? `prep-${randomUUID()}`;

        let result: GuideNormalizationResult;
        try {
          result = await normalizer.normalize({
            noteId: note.id,
            hubId: dispatcher.hubId,
            location: note.location,
            addressKey: note.addressKey,
            rawText: note.rawText,
            requestId,
            simulateOutcome,
            signal: options?.signal,
          });
        } catch {
          result = {
            outcome: "unavailable",
            errorCode: "PROVIDER_ERROR",
            elapsedMs: 0,
            mode: normalizer.mode,
            draft: null,
            manualFallback: true,
            publicationChanged: false,
            errorMessage: "AI normalization adapter failed unexpectedly; raw note preserved for manual drafting.",
          };
        }

        const timestamp = nowIso();
        const saved = await repository.savePreparationResult({
          draft: result.draft
            ? {
                hubId: dispatcher.hubId,
                noteId: note.id,
                addressKey: note.addressKey,
                location: note.location,
                origin: "AI",
                title: result.draft.title,
                guidance: result.draft.guidance,
                facts: result.draft.facts,
                uncertainty: result.draft.uncertainty,
                uncertaintyFlags: result.draft.uncertaintyFlags,
                actorId: dispatcher.userId,
                now: timestamp,
              }
            : null,
          preparation: {
            requestId,
            noteId: note.id,
            hubId: dispatcher.hubId,
            adapterName: normalizer.name,
            mode: result.mode,
            outcome: result.outcome,
            errorCode: result.errorCode,
            elapsedMs: result.elapsedMs,
            manualFallback: result.manualFallback,
            uncertainty: result.draft ? [...result.draft.uncertainty] : [],
            uncertaintyFlags: result.draft ? structuredClone(result.draft.uncertaintyFlags) : [],
            errorMessage: result.errorMessage,
            preparedAt: timestamp,
          },
        });

        return {
          note,
          preparation: saved.preparation,
          draft: saved.draft,
          manualFallbackRequired: saved.preparation.manualFallback || !saved.draft,
          replayed: saved.replayed,
        };
      };

      if (!coalesceKey) {
        return execute();
      }

      const promise = execute();
      inFlightPreparations.set(coalesceKey, promise);
      try {
        return await promise;
      } finally {
        inFlightPreparations.delete(coalesceKey);
      }
    },

    async createManualDraft(actor: GuideActor | null, rawNoteId: unknown, rawBody: unknown) {
      const dispatcher = assertActiveDispatcher(actor);
      const noteId = validateResourceId(rawNoteId, "noteId");
      const valid = validateCreateManualDraftInput(rawBody);
      const note = await repository.getRawNoteById(dispatcher.hubId, noteId);
      if (!note) {
        throw new GuideError(404, "NOTE_NOT_FOUND", [{ field: "noteId", message: "Location raw note not found in this hub" }]);
      }

      const draft = await repository.createDraft({
        hubId: dispatcher.hubId,
        noteId: note.id,
        addressKey: note.addressKey,
        location: note.location,
        origin: "MANUAL",
        title: valid.title,
        guidance: valid.guidance,
        facts: [],
        uncertainty: valid.uncertainty,
        uncertaintyFlags: valid.uncertaintyFlags,
        actorId: dispatcher.userId,
        now: nowIso(),
      });

      return { note, draft };
    },

    async updateDraft(actor: GuideActor | null, rawDraftId: unknown, rawBody: unknown) {
      const dispatcher = assertActiveDispatcher(actor);
      const draftId = validateResourceId(rawDraftId, "draftId");
      const valid = validateUpdateDraftInput(rawBody);
      const draft = await repository.updateDraft({
        hubId: dispatcher.hubId,
        draftId,
        expectedRevision: valid.expectedRevision,
        title: valid.title,
        guidance: valid.guidance,
        uncertainty: valid.uncertainty,
        uncertaintyFlags: valid.uncertaintyFlags,
        actorId: dispatcher.userId,
        now: nowIso(),
      });
      return { draft };
    },

    async approveDraft(actor: GuideActor | null, rawDraftId: unknown, rawBody: unknown) {
      const dispatcher = assertActiveDispatcher(actor);
      const draftId = validateResourceId(rawDraftId, "draftId");
      const valid = validateApproveDraftInput(rawBody);
      const timestamp = nowIso();

      return repository.approveDraftAndPublish(
        {
          hubId: dispatcher.hubId,
          draftId,
          expectedDraftRevision: valid.expectedDraftRevision,
          expectedPublishedVersion: valid.expectedPublishedVersion,
          reviewerId: dispatcher.userId,
          now: timestamp,
        },
        (event) => auditLogger.record(event),
      );
    },

    async rejectDraft(actor: GuideActor | null, rawDraftId: unknown, rawBody: unknown) {
      const dispatcher = assertActiveDispatcher(actor);
      const draftId = validateResourceId(rawDraftId, "draftId");
      const valid = validateRejectDraftInput(rawBody);
      const rejected = await repository.rejectDraft({
        hubId: dispatcher.hubId,
        draftId,
        expectedDraftRevision: valid.expectedDraftRevision,
        reviewerId: dispatcher.userId,
        reason: valid.reason,
        now: nowIso(),
      });
      return { ...rejected, rawNotePreserved: true as const };
    },
  };
}

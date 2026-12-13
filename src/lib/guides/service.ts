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
  clock?: () => Date;
};

export type DispatcherGuideQueuePayload = {
  hubId: string;
  adapter: { name: string; mode: "fixture" | "live" };
  notes: LocationRawNote[];
  preparations: GuidePreparationRecord[];
  drafts: GuideDraft[];
  decisions: GuideReviewDecision[];
  publishedGuides: PublishedLocationGuide[];
  auditEvents: GuideAuditRecord[];
};

export type GuideService = ReturnType<typeof createGuideService>;

export function createGuideService({
  repository,
  normalizer,
  auditLogger,
  clock = () => new Date(),
}: GuideServiceDeps) {
  const nowIso = () => clock().toISOString();

  return {
    async submitLocationNote(actor: GuideActor | null, input: unknown) {
      const rider = assertActiveRider(actor);
      const valid = validateSubmitNoteInput(input);
      // Persist raw field note strictly before any AI preparation runs (FR-06-2).
      return repository.createRawNote({
        hubId: rider.hubId,
        location: valid.location,
        addressKey: valid.addressKey,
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
        adapter: { name: normalizer.name, mode: normalizer.mode },
        notes,
        preparations,
        drafts,
        decisions,
        publishedGuides,
        auditEvents,
      };
    },

    async prepareDraftFromNote(actor: GuideActor | null, rawNoteId: unknown, rawBody?: unknown) {
      const dispatcher = assertActiveDispatcher(actor);
      const noteId = validateResourceId(rawNoteId, "noteId");
      const { simulateOutcome } = validatePrepareNoteInput(rawBody);
      const note = await repository.getRawNoteById(dispatcher.hubId, noteId);
      if (!note) {
        throw new GuideError(404, "NOTE_NOT_FOUND", [{ field: "noteId", message: "Location raw note not found in this hub" }]);
      }

      let result: GuideNormalizationResult;
      try {
        result = await normalizer.normalize({
          noteId: note.id,
          hubId: dispatcher.hubId,
          location: note.location,
          addressKey: note.addressKey,
          rawText: note.rawText,
          simulateOutcome,
        });
      } catch {
        result = {
          outcome: "unavailable",
          mode: normalizer.mode,
          draft: null,
          manualFallback: true,
          publicationChanged: false,
          errorMessage: "AI normalization adapter failed unexpectedly; raw note preserved for manual drafting.",
        };
      }

      const timestamp = nowIso();
      let draft: GuideDraft | null = null;
      if (result.draft) {
        draft = await repository.createDraft({
          hubId: dispatcher.hubId,
          noteId: note.id,
          addressKey: note.addressKey,
          location: note.location,
          origin: "AI",
          title: result.draft.title,
          guidance: result.draft.guidance,
          facts: result.draft.facts,
          uncertainty: result.draft.uncertainty,
          actorId: dispatcher.userId,
          now: timestamp,
        });
      }

      const preparation = await repository.recordPreparation({
        noteId: note.id,
        hubId: dispatcher.hubId,
        adapterName: normalizer.name,
        mode: result.mode,
        outcome: result.outcome,
        draftId: draft ? draft.id : null,
        manualFallback: result.manualFallback,
        uncertainty: result.draft ? [...result.draft.uncertainty] : [],
        errorMessage: result.errorMessage,
        preparedAt: timestamp,
      });

      return {
        note,
        preparation,
        draft,
        manualFallbackRequired: result.manualFallback || !draft,
      };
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

      const approved = await repository.approveDraftAndPublish({
        hubId: dispatcher.hubId,
        draftId,
        expectedDraftRevision: valid.expectedDraftRevision,
        expectedPublishedVersion: valid.expectedPublishedVersion,
        reviewerId: dispatcher.userId,
        now: timestamp,
      });

      const auditEvent = await auditLogger.record({
        action: "guide-publication",
        actorId: dispatcher.userId,
        hubId: dispatcher.hubId,
        resourceId: approved.publishedGuide.id,
        occurredAt: timestamp,
        metadata: {
          guideVersion: approved.publishedGuide.version,
          addressKey: approved.publishedGuide.addressKey,
          sourceNoteId: approved.publishedGuide.sourceNoteId,
          sourceDraftId: approved.publishedGuide.sourceDraftId,
          sourceDraftRevision: approved.publishedGuide.sourceDraftRevision,
        },
      });

      return { ...approved, auditEvent };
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

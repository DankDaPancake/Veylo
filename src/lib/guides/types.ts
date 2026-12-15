export type GuideRole = "ADMIN" | "DISPATCHER" | "RIDER";

export type GuideActor = {
  userId: string;
  name?: string | null;
  role: GuideRole;
  hubId: string | null;
  isActive: boolean;
};

export type ActiveRiderActor = {
  userId: string;
  name?: string | null;
  role: "RIDER";
  hubId: string;
  isActive: true;
};

export type ActiveDispatcherActor = {
  userId: string;
  name?: string | null;
  role: "DISPATCHER";
  hubId: string;
  isActive: true;
};

export type LocationRawNote = {
  id: string;
  hubId: string;
  location: string;
  addressKey: string;
  authorId: string;
  rawText: string;
  clientRequestId: string | null;
  createdAt: string;
};

export type StructuredGuideFact = {
  field: string;
  sourceExcerpt: string;
};

export type GuideUncertaintyKind = "missing" | "ambiguous";

export type GuideUncertaintyFlag = {
  field: string;
  kind: GuideUncertaintyKind;
  sourceExcerpt: string | null;
};

export type GuideDraftOrigin = "AI" | "MANUAL";
export type GuideDraftStatus = "UNAPPROVED" | "APPROVED" | "REJECTED";
export type GuidePreparationOutcome =
  | "success"
  | "missing-fact"
  | "timeout"
  | "invalid-json"
  | "invalid-input"
  | "provider-unavailable"
  | "provider-error"
  | "cancelled"
  | "quota-exhausted"
  | "unavailable";

export type GuideSimulatedOutcome = "success" | "missing-fact" | "timeout";

export type GuidePreparationRecord = {
  id: string;
  requestId: string;
  noteId: string;
  hubId: string;
  adapterName: string;
  mode: "fixture" | "live";
  outcome: GuidePreparationOutcome;
  errorCode: string | null;
  elapsedMs: number | null;
  draftId: string | null;
  manualFallback: boolean;
  uncertainty: string[];
  uncertaintyFlags: GuideUncertaintyFlag[];
  errorMessage: string | null;
  preparedAt: string;
};

export type GuideDraft = {
  id: string;
  hubId: string;
  noteId: string;
  addressKey: string;
  location: string;
  origin: GuideDraftOrigin;
  visibility: "dispatcher-review";
  status: GuideDraftStatus;
  title: string;
  guidance: string;
  facts: StructuredGuideFact[];
  uncertainty: string[];
  uncertaintyFlags: GuideUncertaintyFlag[];
  revision: number;
  createdById: string;
  updatedById: string;
  createdAt: string;
  updatedAt: string;
};

export type GuideReviewDecision = {
  id: string;
  hubId: string;
  draftId: string;
  draftRevision: number;
  reviewerId: string;
  outcome: "approved" | "rejected";
  reason: string | null;
  publishedGuideId: string | null;
  publishedGuideVersion: number | null;
  decidedAt: string;
};

export type PublishedLocationGuide = {
  id: string;
  hubId: string;
  addressKey: string;
  location: string;
  title: string;
  guidance: string;
  version: number;
  isCurrent: boolean;
  sourceNoteId: string | null;
  sourceDraftId: string | null;
  sourceDraftRevision: number | null;
  publishedById: string | null;
  publishedAt: string;
  supersededAt: string | null;
};

/**
 * Rider-facing projection of a published location guide (FR-06-4 / N13).
 * Excludes raw notes, drafts, uncertainty flags, reviewer/author IDs,
 * recipient details, access codes, order records, and proof-of-delivery photos.
 */
export type RiderPublishedGuideView = {
  id: string;
  hubId: string;
  addressKey: string;
  location: string;
  title: string;
  guidance: string;
  version: number;
  publishedAt: string;
  superseded: boolean;
  supersededFromVersion: number | null;
};

export type CreateRawNoteRepoInput = {
  hubId: string;
  location: string;
  addressKey: string;
  authorId: string;
  rawText: string;
  clientRequestId: string | null;
  createdAt: string;
};

export type CreateDraftRepoInput = {
  hubId: string;
  noteId: string;
  addressKey: string;
  location: string;
  origin: GuideDraftOrigin;
  title: string;
  guidance: string;
  facts: StructuredGuideFact[];
  uncertainty: string[];
  uncertaintyFlags: GuideUncertaintyFlag[];
  actorId: string;
  now: string;
};

export type UpdateDraftRepoInput = {
  hubId: string;
  draftId: string;
  expectedRevision: number;
  title?: string;
  guidance?: string;
  uncertainty?: string[];
  uncertaintyFlags?: GuideUncertaintyFlag[];
  actorId: string;
  now: string;
};

export type ApproveDraftRepoInput = {
  hubId: string;
  draftId: string;
  expectedDraftRevision: number;
  expectedPublishedVersion: number;
  reviewerId: string;
  now: string;
};

export type SavePreparationResultInput = {
  preparation: Omit<GuidePreparationRecord, "id" | "draftId">;
  draft: CreateDraftRepoInput | null;
};

export type RejectDraftRepoInput = {
  hubId: string;
  draftId: string;
  expectedDraftRevision: number;
  reviewerId: string;
  reason: string;
  now: string;
};

export type GuideRepository = {
  createRawNote(input: CreateRawNoteRepoInput): Promise<{ created: boolean; note: LocationRawNote }>;
  getRawNoteById(hubId: string, noteId: string): Promise<LocationRawNote | null>;
  listRawNotes(hubId: string): Promise<LocationRawNote[]>;
  findPreparationByRequestId(hubId: string, noteId: string, requestId: string): Promise<GuidePreparationRecord | null>;
  recordPreparation(input: Omit<GuidePreparationRecord, "id">): Promise<GuidePreparationRecord>;
  savePreparationResult(input: SavePreparationResultInput): Promise<{
    preparation: GuidePreparationRecord;
    draft: GuideDraft | null;
    replayed: boolean;
  }>;
  listPreparations(hubId: string): Promise<GuidePreparationRecord[]>;
  listPreparationsByNote(hubId: string, noteId: string): Promise<GuidePreparationRecord[]>;
  withPreparationRequestLock?<T>(
    input: { hubId: string; noteId: string; requestId: string },
    fn: () => Promise<T>,
  ): Promise<T>;
  createDraft(input: CreateDraftRepoInput): Promise<GuideDraft>;
  getDraftById(hubId: string, draftId: string): Promise<GuideDraft | null>;
  listDrafts(hubId: string): Promise<GuideDraft[]>;
  updateDraft(input: UpdateDraftRepoInput): Promise<GuideDraft>;
  approveDraftAndPublish(
    input: ApproveDraftRepoInput,
    recordAudit: (event: GuideAuditEventInput) => Promise<GuideAuditRecord>,
  ): Promise<{
    draft: GuideDraft;
    decision: GuideReviewDecision;
    publishedGuide: PublishedLocationGuide;
    supersededGuide: PublishedLocationGuide | null;
    auditEvent: GuideAuditRecord;
  }>;
  rejectDraft(input: RejectDraftRepoInput): Promise<{
    draft: GuideDraft;
    decision: GuideReviewDecision;
  }>;
  listReviewDecisions(hubId: string): Promise<GuideReviewDecision[]>;
  searchCurrentPublishedGuides(hubId: string, query: string): Promise<PublishedLocationGuide[]>;
  findCurrentPublishedGuideByAddress(hubId: string, addressKey: string): Promise<PublishedLocationGuide | null>;
  findPublishedGuideById(hubId: string, guideId: string): Promise<PublishedLocationGuide | null>;
  listPublishedGuides(hubId: string): Promise<PublishedLocationGuide[]>;
};

export type GuideNormalizationRequest = {
  noteId: string;
  hubId: string;
  location: string;
  addressKey: string;
  rawText: string;
  requestId?: string;
  simulateOutcome?: GuideSimulatedOutcome;
  signal?: AbortSignal;
};

export type GuideNormalizationResult = {
  outcome: GuidePreparationOutcome;
  errorCode: string | null;
  elapsedMs: number | null;
  mode: "fixture" | "live";
  draft: {
    visibility: "dispatcher-review";
    title: string;
    guidance: string;
    facts: StructuredGuideFact[];
    uncertainty: string[];
    uncertaintyFlags: GuideUncertaintyFlag[];
  } | null;
  manualFallback: boolean;
  publicationChanged: false;
  errorMessage: string | null;
};

export type GuideNormalizationAdapter = {
  readonly name: string;
  readonly mode: "fixture" | "live";
  normalize(request: GuideNormalizationRequest): Promise<GuideNormalizationResult>;
};

export type GuideAuditAction = "guide-publication";

export type GuideAuditEventInput = {
  action: GuideAuditAction;
  actorId: string;
  hubId: string;
  resourceId: string;
  occurredAt: string;
  metadata: {
    guideVersion: number;
    addressKey: string;
    sourceNoteId: string | null;
    sourceDraftId: string | null;
    sourceDraftRevision: number | null;
  };
};

export type GuideAuditRecord = GuideAuditEventInput & { id: string };

export type GuideAuditLogger = {
  record(event: GuideAuditEventInput): Promise<GuideAuditRecord>;
  listByHub(hubId: string): Promise<GuideAuditRecord[]>;
};

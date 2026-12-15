import type { Prisma, PrismaClient } from "../../../generated/prisma/client.ts";
import type {
  ApproveDraftRepoInput,
  CreateDraftRepoInput,
  CreateRawNoteRepoInput,
  GuideAuditEventInput,
  GuideAuditLogger,
  GuideAuditRecord,
  GuideDraft,
  GuideDraftOrigin,
  GuideDraftStatus,
  GuidePreparationOutcome,
  GuidePreparationRecord,
  GuideRepository,
  GuideReviewDecision,
  LocationRawNote,
  PublishedLocationGuide,
  RejectDraftRepoInput,
  SavePreparationResultInput,
  StructuredGuideFact,
  UpdateDraftRepoInput,
} from "../types.ts";
import { createKeyedLock, makePreparationLockKey } from "../keyed-lock.ts";
import {
  GuideError,
  assertPublishableGuideContent,
  formatUncertaintyFlag,
  normalizeAddressKey,
  parseUncertaintyFlagString,
} from "../validation.ts";

export const PA4_GUIDE_PREFIX = "pa4-guide:";
const PA4_LEGACY_PUBLISHED_AT = "2026-11-30T00:00:00.000Z";

export type PublicationAuditWriterEvent = {
  action: "guide-publication";
  resourceType: "GuidePublication";
  resourceId: string;
  hubId: string;
  metadata: {
    guideVersion: number;
    addressKey: string;
    sourceNoteId: string;
    sourceDraftId: string;
    sourceDraftRevision: number;
  };
};

export type WritePublicationAuditFn = (
  tx: Prisma.TransactionClient,
  actorId: string,
  event: PublicationAuditWriterEvent,
) => Promise<void>;

export type PrismaGuideRepositoryDeps = {
  prisma: PrismaClient;
  writePublicationAudit: WritePublicationAuditFn;
};

type DbDraftWithNote = Prisma.GuideDraftGetPayload<{
  include: { note: { select: { addressKey: true; location: true } } };
}>;

type DbPublicationWithProvenance = Prisma.GuidePublicationGetPayload<{
  include: {
    decision: {
      select: {
        id: true;
        draftId: true;
        draftRevision: true;
        reviewerId: true;
        draft: { select: { noteId: true } };
      };
    };
  };
}>;

const DRAFT_INCLUDE = {
  note: { select: { addressKey: true, location: true } },
} as const;

const PUBLICATION_INCLUDE = {
  decision: {
    select: {
      id: true,
      draftId: true,
      draftRevision: true,
      reviewerId: true,
      draft: { select: { noteId: true } },
    },
  },
} as const;

export function legacyGuideId(addressKey: string): string {
  return `${PA4_GUIDE_PREFIX}${Buffer.from(addressKey, "utf8").toString("base64url")}`;
}

export function decodeLegacyAddressKey(guideId: string): string | null {
  if (!guideId.startsWith(PA4_GUIDE_PREFIX)) return null;
  const token = guideId.slice(PA4_GUIDE_PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    if (!decoded || decoded.includes("\u0000")) return null;
    if (Buffer.from(decoded, "utf8").toString("base64url") !== token) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function formatLegacyLocationLabel(addressKey: string): string {
  return addressKey
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function legacyRowToPublishedGuide(row: {
  hubId: string;
  addressKey: string;
  guidance: string;
}): PublishedLocationGuide {
  const label = formatLegacyLocationLabel(row.addressKey);
  return {
    id: legacyGuideId(row.addressKey),
    hubId: row.hubId,
    addressKey: row.addressKey,
    location: label,
    title: `${label} Access Guide`,
    guidance: row.guidance,
    version: 1,
    isCurrent: true,
    sourceNoteId: null,
    sourceDraftId: null,
    sourceDraftRevision: null,
    publishedById: null,
    publishedAt: PA4_LEGACY_PUBLISHED_AT,
    supersededAt: null,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

function mapRawNote(row: {
  id: string;
  hubId: string;
  location: string;
  addressKey: string;
  authorId: string;
  rawText: string;
  clientRequestId: string | null;
  createdAt: Date;
}): LocationRawNote {
  return {
    id: row.id,
    hubId: row.hubId,
    location: row.location,
    addressKey: row.addressKey,
    authorId: row.authorId,
    rawText: row.rawText,
    clientRequestId: row.clientRequestId,
    createdAt: row.createdAt.toISOString(),
  };
}

function parseFactsJson(raw: Prisma.JsonValue): StructuredGuideFact[] {
  if (!Array.isArray(raw)) return [];
  const facts: StructuredGuideFact[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      !Array.isArray(item) &&
      typeof (item as Record<string, unknown>).field === "string" &&
      typeof (item as Record<string, unknown>).sourceExcerpt === "string"
    ) {
      facts.push({
        field: (item as Record<string, unknown>).field as string,
        sourceExcerpt: (item as Record<string, unknown>).sourceExcerpt as string,
      });
    }
  }
  return facts;
}

function mapDraft(row: DbDraftWithNote): GuideDraft {
  return {
    id: row.id,
    hubId: row.hubId,
    noteId: row.noteId,
    addressKey: row.note.addressKey,
    location: row.note.location,
    origin: row.origin as GuideDraftOrigin,
    visibility: "dispatcher-review",
    status: row.status as GuideDraftStatus,
    title: row.title,
    guidance: row.guidance,
    facts: parseFactsJson(row.facts),
    uncertainty: [...row.uncertainty],
    uncertaintyFlags: row.uncertainty.map(parseUncertaintyFlagString),
    revision: row.revision,
    createdById: row.createdById,
    updatedById: row.updatedById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function errorCodeForStoredOutcome(outcome: string): string | null {
  switch (outcome) {
    case "timeout":
      return "TIMEOUT";
    case "invalid-json":
      return "INVALID_RESPONSE";
    case "quota-exhausted":
    case "unavailable":
      return "PROVIDER_ERROR";
    default:
      return null;
  }
}

function fallbackMessageForStoredOutcome(outcome: string, rawErrorMessage: string | null): string | null {
  if (!rawErrorMessage) return null;
  if (outcome === "timeout") {
    return "AI normalization timed out; raw note preserved for manual drafting.";
  }
  if (outcome === "invalid-json") {
    return "AI normalization returned invalid JSON; raw note preserved for manual drafting.";
  }
  if (outcome === "quota-exhausted" || outcome === "unavailable") {
    return "AI normalization adapter unavailable; raw note preserved for manual drafting.";
  }
  return rawErrorMessage;
}

function mapPreparation(row: {
  id: string;
  requestId: string;
  noteId: string;
  hubId: string;
  adapterName: string;
  mode: string;
  outcome: string;
  draftId: string | null;
  manualFallback: boolean;
  uncertainty: string[];
  errorMessage: string | null;
  preparedAt: Date;
}): GuidePreparationRecord {
  return {
    id: row.id,
    requestId: row.requestId,
    noteId: row.noteId,
    hubId: row.hubId,
    adapterName: row.adapterName,
    mode: row.mode === "live" ? "live" : "fixture",
    outcome: row.outcome as GuidePreparationOutcome,
    errorCode: errorCodeForStoredOutcome(row.outcome),
    elapsedMs: null,
    draftId: row.draftId,
    manualFallback: row.manualFallback,
    uncertainty: [...row.uncertainty],
    uncertaintyFlags: row.uncertainty.map(parseUncertaintyFlagString),
    errorMessage: fallbackMessageForStoredOutcome(row.outcome, row.errorMessage),
    preparedAt: row.preparedAt.toISOString(),
  };
}

function mapDecision(
  row: {
    id: string;
    hubId: string;
    draftId: string;
    draftRevision: number;
    reviewerId: string;
    outcome: string;
    reason: string | null;
    decidedAt: Date;
  },
  publication: { id: string; version: number } | null,
): GuideReviewDecision {
  return {
    id: row.id,
    hubId: row.hubId,
    draftId: row.draftId,
    draftRevision: row.draftRevision,
    reviewerId: row.reviewerId,
    outcome: row.outcome === "approved" ? "approved" : "rejected",
    reason: row.reason,
    publishedGuideId: publication?.id ?? null,
    publishedGuideVersion: publication?.version ?? null,
    decidedAt: row.decidedAt.toISOString(),
  };
}

function mapPublication(row: DbPublicationWithProvenance): PublishedLocationGuide {
  const fallbackLabel = formatLegacyLocationLabel(row.addressKey);
  return {
    id: row.id,
    hubId: row.hubId,
    addressKey: row.addressKey,
    location: row.location ?? fallbackLabel,
    title: row.title ?? `${fallbackLabel} Access Guide`,
    guidance: row.guidance,
    version: row.version,
    isCurrent: row.supersededAt === null,
    sourceNoteId: row.decision?.draft.noteId ?? null,
    sourceDraftId: row.decision?.draftId ?? null,
    sourceDraftRevision: row.decision?.draftRevision ?? null,
    publishedById: row.decision?.reviewerId ?? null,
    publishedAt: (row.publishedAt ?? new Date(PA4_LEGACY_PUBLISHED_AT)).toISOString(),
    supersededAt: row.supersededAt ? row.supersededAt.toISOString() : null,
  };
}

function toDbPreparationFields(
  prep: Omit<GuidePreparationRecord, "id" | "draftId">,
  hasDraft: boolean,
): { dbOutcome: string; dbErrorMessage: string | null; manualFallback: boolean } {
  if (hasDraft && (prep.outcome === "success" || prep.outcome === "missing-fact")) {
    return { dbOutcome: prep.outcome, dbErrorMessage: null, manualFallback: false };
  }
  const dbOutcome =
    prep.outcome === "timeout" ||
    prep.outcome === "invalid-json" ||
    prep.outcome === "quota-exhausted" ||
    prep.outcome === "unavailable"
      ? prep.outcome
      : "unavailable";
  return { dbOutcome, dbErrorMessage: dbOutcome, manualFallback: true };
}

function encodeUncertaintyColumn(
  uncertainty: readonly string[],
  uncertaintyFlags: readonly GuidePreparationRecord["uncertaintyFlags"][number][],
): string[] {
  return uncertaintyFlags.length > 0 ? uncertaintyFlags.map(formatUncertaintyFlag) : [...uncertainty];
}

function mapAuditRecord(
  row: {
    id: string;
    actorId: string;
    hubId: string | null;
    action: string;
    resourceId: string;
    occurredAt: Date;
    metadata: Prisma.JsonValue | null;
  },
  fallbackMetadata?: PublicationAuditWriterEvent["metadata"],
): GuideAuditRecord {
  const raw =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : null;

  return {
    id: row.id,
    action: "guide-publication",
    actorId: row.actorId,
    hubId: row.hubId ?? "",
    resourceId: row.resourceId,
    occurredAt: row.occurredAt.toISOString(),
    metadata: {
      guideVersion: typeof raw?.guideVersion === "number" ? raw.guideVersion : (fallbackMetadata?.guideVersion ?? 1),
      addressKey: typeof raw?.addressKey === "string" ? raw.addressKey : (fallbackMetadata?.addressKey ?? ""),
      sourceNoteId: typeof raw?.sourceNoteId === "string" ? raw.sourceNoteId : (fallbackMetadata?.sourceNoteId ?? null),
      sourceDraftId: typeof raw?.sourceDraftId === "string" ? raw.sourceDraftId : (fallbackMetadata?.sourceDraftId ?? null),
      sourceDraftRevision:
        typeof raw?.sourceDraftRevision === "number"
          ? raw.sourceDraftRevision
          : (fallbackMetadata?.sourceDraftRevision ?? null),
    },
  };
}

const prismaPreparationLocks = new WeakMap<PrismaClient, ReturnType<typeof createKeyedLock>>();

function getPrismaPreparationLock(prisma: PrismaClient) {
  let lock = prismaPreparationLocks.get(prisma);
  if (!lock) {
    lock = createKeyedLock();
    prismaPreparationLocks.set(prisma, lock);
  }
  return lock;
}

/**
 * Durable PostgreSQL implementation of `GuideRepository` backed by the BOOYAH-47 schema
 * and BOOYAH-48 transactional `recordAudit` hook.
 */
export function createPrismaGuideRepository({
  prisma,
  writePublicationAudit,
}: PrismaGuideRepositoryDeps): GuideRepository {
  const preparationLock = getPrismaPreparationLock(prisma);

  return {
    async createRawNote(input: CreateRawNoteRepoInput) {
      const checkExisting = async () => {
        if (!input.clientRequestId) return null;
        const existing = await prisma.locationRawNote.findUnique({
          where: {
            hubId_authorId_clientRequestId: {
              hubId: input.hubId,
              authorId: input.authorId,
              clientRequestId: input.clientRequestId,
            },
          },
        });
        if (!existing) return null;
        if (existing.addressKey === input.addressKey && existing.rawText === input.rawText) {
          return { created: false, note: mapRawNote(existing) };
        }
        throw new GuideError(409, "IDEMPOTENCY_CONFLICT", [
          {
            field: "clientRequestId",
            message: "This submission key was already used for a different location or note text",
          },
        ]);
      };

      const replayHit = await checkExisting();
      if (replayHit) return replayHit;

      try {
        const created = await prisma.locationRawNote.create({
          data: {
            hubId: input.hubId,
            location: input.location,
            addressKey: input.addressKey,
            authorId: input.authorId,
            rawText: input.rawText,
            clientRequestId: input.clientRequestId,
            createdAt: new Date(input.createdAt),
          },
        });
        return { created: true, note: mapRawNote(created) };
      } catch (error) {
        if (isUniqueViolation(error) && input.clientRequestId) {
          const raced = await checkExisting();
          if (raced) return raced;
        }
        throw error;
      }
    },

    async getRawNoteById(hubId: string, noteId: string) {
      const row = await prisma.locationRawNote.findFirst({
        where: { id: noteId, hubId },
      });
      return row ? mapRawNote(row) : null;
    },

    async listRawNotes(hubId: string) {
      const rows = await prisma.locationRawNote.findMany({
        where: { hubId },
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      });
      return rows.map(mapRawNote);
    },

    async findPreparationByRequestId(hubId: string, noteId: string, requestId: string) {
      const row = await prisma.guidePreparation.findUnique({
        where: { hubId_noteId_requestId: { hubId, noteId, requestId } },
      });
      return row ? mapPreparation(row) : null;
    },

    async recordPreparation(input: Omit<GuidePreparationRecord, "id">) {
      const hasDraft = input.draftId !== null;
      const { dbOutcome, dbErrorMessage, manualFallback } = toDbPreparationFields(input, hasDraft);
      const created = await prisma.guidePreparation.create({
        data: {
          hubId: input.hubId,
          noteId: input.noteId,
          requestId: input.requestId,
          adapterName: input.adapterName,
          mode: input.mode,
          outcome: dbOutcome,
          draftId: input.draftId,
          manualFallback,
          uncertainty: encodeUncertaintyColumn(input.uncertainty, input.uncertaintyFlags),
          errorMessage: dbErrorMessage,
          preparedAt: new Date(input.preparedAt),
        },
      });
      return {
        ...mapPreparation(created),
        outcome: input.outcome,
        errorCode: input.errorCode,
        elapsedMs: input.elapsedMs,
        errorMessage: input.errorMessage,
        uncertaintyFlags: structuredClone(input.uncertaintyFlags),
      };
    },

    async savePreparationResult(input: SavePreparationResultInput) {
      const { preparation: prep, draft: draftInput } = input;

      const lookupExisting = async (db: Prisma.TransactionClient | PrismaClient) => {
        const existing = await db.guidePreparation.findUnique({
          where: {
            hubId_noteId_requestId: {
              hubId: prep.hubId,
              noteId: prep.noteId,
              requestId: prep.requestId,
            },
          },
          include: {
            draft: { include: DRAFT_INCLUDE },
          },
        });
        if (!existing) return null;
        return {
          preparation: mapPreparation(existing),
          draft: existing.draft ? mapDraft(existing.draft) : null,
          replayed: true,
        };
      };

      try {
        return await prisma.$transaction(async (tx) => {
          const existing = await lookupExisting(tx);
          if (existing) return existing;

          const note = await tx.locationRawNote.findFirst({
            where: { id: prep.noteId, hubId: prep.hubId },
            select: { id: true },
          });
          if (!note) {
            throw new GuideError(404, "NOTE_NOT_FOUND", [
              { field: "noteId", message: "Location raw note not found in this hub" },
            ]);
          }

          let createdDraft: GuideDraft | null = null;
          if (draftInput) {
            const draftRow = await tx.guideDraft.create({
              data: {
                hubId: draftInput.hubId,
                noteId: draftInput.noteId,
                origin: draftInput.origin,
                status: "UNAPPROVED",
                title: draftInput.title,
                guidance: draftInput.guidance,
                facts: draftInput.facts.map((f) => ({
                  field: f.field,
                  sourceExcerpt: f.sourceExcerpt,
                })) as Prisma.InputJsonValue,
                uncertainty: encodeUncertaintyColumn(draftInput.uncertainty, draftInput.uncertaintyFlags),
                revision: 1,
                createdById: draftInput.actorId,
                updatedById: draftInput.actorId,
                createdAt: new Date(draftInput.now),
                updatedAt: new Date(draftInput.now),
              },
              include: DRAFT_INCLUDE,
            });
            createdDraft = mapDraft(draftRow);
          }

          const { dbOutcome, dbErrorMessage, manualFallback } = toDbPreparationFields(prep, createdDraft !== null);
          const createdPrep = await tx.guidePreparation.create({
            data: {
              hubId: prep.hubId,
              noteId: prep.noteId,
              requestId: prep.requestId,
              adapterName: prep.adapterName,
              mode: prep.mode,
              outcome: dbOutcome,
              draftId: createdDraft ? createdDraft.id : null,
              manualFallback,
              uncertainty: encodeUncertaintyColumn(prep.uncertainty, prep.uncertaintyFlags),
              errorMessage: dbErrorMessage,
              preparedAt: new Date(prep.preparedAt),
            },
          });

          return {
            preparation: {
              ...mapPreparation(createdPrep),
              outcome: prep.outcome,
              errorCode: prep.errorCode,
              elapsedMs: prep.elapsedMs,
              errorMessage: prep.errorMessage,
              uncertaintyFlags: structuredClone(prep.uncertaintyFlags),
            },
            draft: createdDraft,
            replayed: false,
          };
        });
      } catch (error) {
        if (isUniqueViolation(error)) {
          const replayed = await lookupExisting(prisma);
          if (replayed) return replayed;
        }
        throw error;
      }
    },

    async listPreparations(hubId: string) {
      const rows = await prisma.guidePreparation.findMany({
        where: { hubId },
        orderBy: [{ preparedAt: "desc" }, { id: "desc" }],
      });
      return rows.map(mapPreparation);
    },

    async listPreparationsByNote(hubId: string, noteId: string) {
      const rows = await prisma.guidePreparation.findMany({
        where: { hubId, noteId },
        orderBy: [{ preparedAt: "desc" }, { id: "desc" }],
      });
      return rows.map(mapPreparation);
    },

    /**
     * Coalesces concurrent preparation calls sharing `(hubId, noteId, requestId)` across
     * `GuideService` instances in the same Node process before invoking F07, without holding
     * a DB transaction open across external I/O. Cross-process horizontal pre-call leasing is
     * deferred beyond PA5; `GuidePreparation` unique constraints + `P2002` recovery enforce
     * at-most-once persistence.
     */
    async withPreparationRequestLock<T>(
      input: { hubId: string; noteId: string; requestId: string },
      fn: () => Promise<T>,
    ): Promise<T> {
      return preparationLock(makePreparationLockKey(input.hubId, input.noteId, input.requestId), fn);
    },

    async createDraft(input: CreateDraftRepoInput) {
      const note = await prisma.locationRawNote.findFirst({
        where: { id: input.noteId, hubId: input.hubId },
        select: { id: true },
      });
      if (!note) {
        throw new GuideError(404, "NOTE_NOT_FOUND", [
          { field: "noteId", message: "Location raw note not found in this hub" },
        ]);
      }

      const row = await prisma.guideDraft.create({
        data: {
          hubId: input.hubId,
          noteId: input.noteId,
          origin: input.origin,
          status: "UNAPPROVED",
          title: input.title,
          guidance: input.guidance,
          facts: input.facts.map((f) => ({
            field: f.field,
            sourceExcerpt: f.sourceExcerpt,
          })) as Prisma.InputJsonValue,
          uncertainty: encodeUncertaintyColumn(input.uncertainty, input.uncertaintyFlags),
          revision: 1,
          createdById: input.actorId,
          updatedById: input.actorId,
          createdAt: new Date(input.now),
          updatedAt: new Date(input.now),
        },
        include: DRAFT_INCLUDE,
      });
      return mapDraft(row);
    },

    async getDraftById(hubId: string, draftId: string) {
      const row = await prisma.guideDraft.findFirst({
        where: { id: draftId, hubId },
        include: DRAFT_INCLUDE,
      });
      return row ? mapDraft(row) : null;
    },

    async listDrafts(hubId: string) {
      const rows = await prisma.guideDraft.findMany({
        where: { hubId },
        include: DRAFT_INCLUDE,
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      });
      return rows.map(mapDraft);
    },

    async updateDraft(input: UpdateDraftRepoInput) {
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "GuideDraft" WHERE id = ${input.draftId} AND "hubId" = ${input.hubId} FOR UPDATE`;
        const draft = await tx.guideDraft.findFirst({
          where: { id: input.draftId, hubId: input.hubId },
          include: DRAFT_INCLUDE,
        });
        if (!draft) {
          throw new GuideError(404, "DRAFT_NOT_FOUND", [{ field: "draftId", message: "Draft not found in this hub" }]);
        }
        if (draft.status !== "UNAPPROVED") {
          throw new GuideError(409, "ALREADY_REVIEWED", [
            { field: "draftId", message: "This draft has already been reviewed; reload the latest review outcome" },
          ]);
        }
        if (draft.revision !== input.expectedRevision) {
          throw new GuideError(409, "DRAFT_CONFLICT", [
            { field: "expectedRevision", message: "Draft changed concurrently; reload and compare before saving edits" },
          ]);
        }

        let nextUncertainty: string[] | undefined;
        if (input.uncertaintyFlags !== undefined) {
          nextUncertainty = encodeUncertaintyColumn(input.uncertainty ?? [], input.uncertaintyFlags);
        } else if (input.uncertainty !== undefined) {
          nextUncertainty = [...input.uncertainty];
        }

        const updated = await tx.guideDraft.update({
          where: { id: draft.id },
          data: {
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.guidance !== undefined ? { guidance: input.guidance } : {}),
            ...(nextUncertainty !== undefined ? { uncertainty: nextUncertainty } : {}),
            revision: draft.revision + 1,
            updatedById: input.actorId,
            updatedAt: new Date(input.now),
          },
          include: DRAFT_INCLUDE,
        });
        return mapDraft(updated);
      });
    },

    async approveDraftAndPublish(
      input: ApproveDraftRepoInput,
      _recordAudit: (event: GuideAuditEventInput) => Promise<GuideAuditRecord>,
    ) {
      void _recordAudit;
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "GuideDraft" WHERE id = ${input.draftId} AND "hubId" = ${input.hubId} FOR UPDATE`;
        const draft = await tx.guideDraft.findFirst({
          where: { id: input.draftId, hubId: input.hubId },
          include: { note: { select: { id: true, location: true, addressKey: true } } },
        });
        if (!draft) {
          throw new GuideError(404, "DRAFT_NOT_FOUND", [{ field: "draftId", message: "Draft not found in this hub" }]);
        }
        if (draft.status !== "UNAPPROVED") {
          throw new GuideError(409, "ALREADY_REVIEWED", [
            { field: "draftId", message: "Another dispatcher has already reviewed this draft; reload and compare" },
          ]);
        }
        if (draft.revision !== input.expectedDraftRevision) {
          throw new GuideError(409, "DRAFT_CONFLICT", [
            { field: "expectedDraftRevision", message: "Draft changed concurrently; reload and compare before approving" },
          ]);
        }

        // Serialize concurrent approvals per (hubId, addressKey), including initial v1 creations.
        const lockKey = `${input.hubId.length}:${input.hubId}:${draft.note.addressKey}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

        const [currentPub, existingProjection] = await Promise.all([
          tx.guidePublication.findFirst({
            where: { hubId: input.hubId, addressKey: draft.note.addressKey, supersededAt: null },
            include: PUBLICATION_INCLUDE,
          }),
          tx.publishedGuide.findUnique({
            where: { hubId_addressKey: { hubId: input.hubId, addressKey: draft.note.addressKey } },
          }),
        ]);

        const currentVersion = currentPub ? currentPub.version : existingProjection ? 1 : 0;
        if (currentVersion !== input.expectedPublishedVersion) {
          throw new GuideError(409, "GUIDE_VERSION_CONFLICT", [
            {
              field: "expectedPublishedVersion",
              message: "Published guide changed during review; reload and compare with the current published version",
            },
          ]);
        }

        assertPublishableGuideContent({
          title: draft.title,
          guidance: draft.guidance,
          location: draft.note.location,
          addressKey: draft.note.addressKey,
        });

        const nowDate = new Date(input.now);
        const nextDraftRevision = draft.revision + 1;
        const nextGuideVersion = currentVersion + 1;

        const updatedDraft = await tx.guideDraft.update({
          where: { id: draft.id },
          data: {
            status: "APPROVED",
            revision: nextDraftRevision,
            updatedById: input.reviewerId,
            updatedAt: nowDate,
          },
          include: DRAFT_INCLUDE,
        });

        const decision = await tx.guideReviewDecision.create({
          data: {
            hubId: input.hubId,
            draftId: draft.id,
            draftRevision: nextDraftRevision,
            reviewerId: input.reviewerId,
            outcome: "approved",
            reason: null,
            decidedAt: nowDate,
          },
        });

        let supersededGuide: PublishedLocationGuide | null = null;
        if (currentPub) {
          const supersededRow = await tx.guidePublication.update({
            where: { id: currentPub.id },
            data: { supersededAt: nowDate },
            include: PUBLICATION_INCLUDE,
          });
          supersededGuide = mapPublication(supersededRow);
        } else if (existingProjection && existingProjection.currentPublicationId === null) {
          const legacySnapshot = await tx.guidePublication.create({
            data: {
              hubId: input.hubId,
              addressKey: draft.note.addressKey,
              version: 1,
              location: null,
              title: null,
              guidance: existingProjection.guidance,
              decisionId: null,
              publishedAt: null,
              supersededAt: nowDate,
            },
            include: PUBLICATION_INCLUDE,
          });
          supersededGuide = mapPublication(legacySnapshot);
        }

        const newPub = await tx.guidePublication.create({
          data: {
            hubId: input.hubId,
            addressKey: draft.note.addressKey,
            version: nextGuideVersion,
            location: draft.note.location,
            title: draft.title,
            guidance: draft.guidance,
            decisionId: decision.id,
            publishedAt: nowDate,
            supersededAt: null,
          },
          include: PUBLICATION_INCLUDE,
        });

        await tx.publishedGuide.upsert({
          where: { hubId_addressKey: { hubId: input.hubId, addressKey: draft.note.addressKey } },
          create: {
            hubId: input.hubId,
            addressKey: draft.note.addressKey,
            guidance: draft.guidance,
            currentPublicationId: newPub.id,
          },
          update: {
            guidance: draft.guidance,
            currentPublicationId: newPub.id,
          },
        });

        const auditMetadata = {
          guideVersion: nextGuideVersion,
          addressKey: draft.note.addressKey,
          sourceNoteId: draft.note.id,
          sourceDraftId: draft.id,
          sourceDraftRevision: nextDraftRevision,
        };
        await writePublicationAudit(tx, input.reviewerId, {
          action: "guide-publication",
          resourceType: "GuidePublication",
          resourceId: newPub.id,
          hubId: input.hubId,
          metadata: auditMetadata,
        });
        const storedAudit = await tx.auditEvent.findFirstOrThrow({
          where: {
            hubId: input.hubId,
            action: "guide-publication",
            resourceType: "GuidePublication",
            resourceId: newPub.id,
            actorId: input.reviewerId,
          },
          orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        });

        return {
          draft: mapDraft(updatedDraft),
          decision: mapDecision(decision, { id: newPub.id, version: newPub.version }),
          publishedGuide: mapPublication(newPub),
          supersededGuide,
          auditEvent: mapAuditRecord(storedAudit, auditMetadata),
        };
      });
    },

    async rejectDraft(input: RejectDraftRepoInput) {
      return prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "GuideDraft" WHERE id = ${input.draftId} AND "hubId" = ${input.hubId} FOR UPDATE`;
        const draft = await tx.guideDraft.findFirst({
          where: { id: input.draftId, hubId: input.hubId },
          include: DRAFT_INCLUDE,
        });
        if (!draft) {
          throw new GuideError(404, "DRAFT_NOT_FOUND", [{ field: "draftId", message: "Draft not found in this hub" }]);
        }
        if (draft.status !== "UNAPPROVED") {
          throw new GuideError(409, "ALREADY_REVIEWED", [
            { field: "draftId", message: "Another dispatcher has already reviewed this draft; reload and compare" },
          ]);
        }
        if (draft.revision !== input.expectedDraftRevision) {
          throw new GuideError(409, "DRAFT_CONFLICT", [
            { field: "expectedDraftRevision", message: "Draft changed concurrently; reload before rejecting" },
          ]);
        }

        const nowDate = new Date(input.now);
        const nextRevision = draft.revision + 1;
        const updated = await tx.guideDraft.update({
          where: { id: draft.id },
          data: {
            status: "REJECTED",
            revision: nextRevision,
            updatedById: input.reviewerId,
            updatedAt: nowDate,
          },
          include: DRAFT_INCLUDE,
        });
        const decision = await tx.guideReviewDecision.create({
          data: {
            hubId: input.hubId,
            draftId: draft.id,
            draftRevision: nextRevision,
            reviewerId: input.reviewerId,
            outcome: "rejected",
            reason: input.reason,
            decidedAt: nowDate,
          },
        });

        return {
          draft: mapDraft(updated),
          decision: mapDecision(decision, null),
        };
      });
    },

    async listReviewDecisions(hubId: string) {
      const rows = await prisma.guideReviewDecision.findMany({
        where: { hubId },
        include: { publication: { select: { id: true, version: true } } },
        orderBy: [{ decidedAt: "desc" }, { id: "desc" }],
      });
      return rows.map((row) => mapDecision(row, row.publication));
    },

    async searchCurrentPublishedGuides(hubId: string, query: string) {
      const [publications, legacyRows] = await Promise.all([
        prisma.guidePublication.findMany({
          where: { hubId, supersededAt: null },
          include: PUBLICATION_INCLUDE,
        }),
        prisma.publishedGuide.findMany({
          where: { hubId, currentPublicationId: null },
          orderBy: { addressKey: "asc" },
        }),
      ]);

      const merged = new Map<string, PublishedLocationGuide>();
      for (const pub of publications) {
        const mapped = mapPublication(pub);
        merged.set(normalizeAddressKey(mapped.addressKey), mapped);
      }
      for (const legacy of legacyRows) {
        const key = normalizeAddressKey(legacy.addressKey);
        if (!merged.has(key)) {
          merged.set(key, legacyRowToPublishedGuide(legacy));
        }
      }

      const needle = query.trim().toLowerCase();
      return [...merged.values()]
        .filter((guide) => {
          if (!needle) return true;
          return (
            guide.location.toLowerCase().includes(needle) ||
            guide.addressKey.toLowerCase().includes(needle) ||
            guide.title.toLowerCase().includes(needle) ||
            guide.guidance.toLowerCase().includes(needle)
          );
        })
        .sort((a, b) => a.location.localeCompare(b.location) || a.id.localeCompare(b.id));
    },

    async findCurrentPublishedGuideByAddress(hubId: string, addressKey: string) {
      const normalized = normalizeAddressKey(addressKey);
      if (!normalized) return null;

      const pub = await prisma.guidePublication.findFirst({
        where: { hubId, addressKey: normalized, supersededAt: null },
        include: PUBLICATION_INCLUDE,
      });
      if (pub) return mapPublication(pub);

      const legacy = await prisma.publishedGuide.findUnique({
        where: { hubId_addressKey: { hubId, addressKey: normalized } },
      });
      if (!legacy || legacy.currentPublicationId !== null) return null;
      return legacyRowToPublishedGuide(legacy);
    },

    async findPublishedGuideById(hubId: string, guideId: string) {
      const legacyAddressKey = decodeLegacyAddressKey(guideId);
      if (legacyAddressKey) {
        const projection = await prisma.publishedGuide.findUnique({
          where: { hubId_addressKey: { hubId, addressKey: legacyAddressKey } },
        });
        if (!projection) return null;
        if (projection.currentPublicationId === null) {
          return legacyRowToPublishedGuide(projection);
        }
        const v1Snapshot = await prisma.guidePublication.findUnique({
          where: { hubId_addressKey_version: { hubId, addressKey: legacyAddressKey, version: 1 } },
          include: PUBLICATION_INCLUDE,
        });
        if (v1Snapshot) return mapPublication(v1Snapshot);
        return {
          ...legacyRowToPublishedGuide(projection),
          isCurrent: false,
        };
      }

      const pub = await prisma.guidePublication.findFirst({
        where: { id: guideId, hubId },
        include: PUBLICATION_INCLUDE,
      });
      return pub ? mapPublication(pub) : null;
    },

    async listPublishedGuides(hubId: string) {
      const [publications, legacyRows] = await Promise.all([
        prisma.guidePublication.findMany({
          where: { hubId },
          include: PUBLICATION_INCLUDE,
        }),
        prisma.publishedGuide.findMany({
          where: { hubId, currentPublicationId: null },
        }),
      ]);

      const items = [...publications.map(mapPublication), ...legacyRows.map(legacyRowToPublishedGuide)];
      return items.sort(
        (a, b) =>
          b.publishedAt.localeCompare(a.publishedAt) ||
          b.version - a.version ||
          a.id.localeCompare(b.id),
      );
    },
  };
}

/**
 * Read-only adapter over PostgreSQL `AuditEvent` for `guide-publication` entries.
 * Live writes occur atomically inside `PrismaGuideRepository.approveDraftAndPublish`.
 */
export function createPrismaGuideAuditLogger(prisma: PrismaClient): GuideAuditLogger {
  return {
    async record() {
      throw new GuideError(500, "AUDIT_TRANSACTION_REQUIRED", [
        { field: "audit", message: "Guide publication audits must execute inside the publication transaction" },
      ]);
    },

    async listByHub(hubId: string) {
      const rows = await prisma.auditEvent.findMany({
        where: { hubId, action: "guide-publication" },
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        take: 100,
      });
      return rows.map((row) => mapAuditRecord(row));
    },
  };
}

import type {
  ApproveDraftRepoInput,
  CreateDraftRepoInput,
  CreateRawNoteRepoInput,
  GuideAuditEventInput,
  GuideAuditRecord,
  GuideDraft,
  GuidePreparationRecord,
  GuideRepository,
  GuideReviewDecision,
  LocationRawNote,
  PublishedLocationGuide,
  RejectDraftRepoInput,
  SavePreparationResultInput,
  UpdateDraftRepoInput,
} from "../types.ts";
import { createKeyedLock, makePreparationLockKey } from "../keyed-lock.ts";
import { GuideError, assertPublishableGuideContent } from "../validation.ts";
import {
  formatContractLocationLabel,
  formatFactGuidance,
  loadPa5ContractFixture,
  type Pa5SharedDataContract,
} from "./contract-fixture.ts";

export type FixtureRepositoryHandle = GuideRepository & {
  seedOperatingHub(hubId: string): void;
  hasHubSeeded(hubId: string): boolean;
};

export function createFixtureGuideRepository(options?: {
  contract?: Pa5SharedDataContract;
  seedDefaultHub?: boolean;
  additionalOperatingHubs?: string[];
}): FixtureRepositoryHandle {
  const contract = options?.contract ?? loadPa5ContractFixture();
  const notes = new Map<string, LocationRawNote>();
  const preparations: GuidePreparationRecord[] = [];
  const drafts = new Map<string, GuideDraft>();
  const decisions: GuideReviewDecision[] = [];
  const publishedGuides = new Map<string, PublishedLocationGuide>();
  const seededHubs = new Set<string>();
  let seq = 1;
  let writeLock: Promise<void> = Promise.resolve();
  const preparationLock = createKeyedLock();

  async function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
    const previous = writeLock;
    let release!: () => void;
    writeLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  const nextId = (prefix: string) => {
    seq += 1;
    return `${prefix}-${seq}`;
  };

  function seedHubFromContract(hubId: string, useRawFixtureIds: boolean) {
    if (seededHubs.has(hubId)) return;
    seededHubs.add(hubId);

    const idFor = (baseId: string) => (useRawFixtureIds ? baseId : `${hubId}::${baseId}`);
    const noteIdByFixture = new Map<string, string>();
    const baseTimestamp = "2026-12-21T00:30:00.000Z";

    for (const note of contract.notes) {
      const mappedId = idFor(note.id);
      noteIdByFixture.set(note.id, mappedId);
      notes.set(mappedId, {
        id: mappedId,
        hubId,
        location: formatContractLocationLabel(note.addressKey),
        addressKey: note.addressKey,
        authorId: note.authorId,
        rawText: note.rawText,
        clientRequestId: null,
        createdAt: baseTimestamp,
      });
    }

    for (const guide of contract.publishedGuides) {
      const prep = contract.preparations.find((item) => item.noteId === guide.sourceNoteId && item.draft);
      const sourceNote = contract.notes.find((item) => item.id === guide.sourceNoteId);
      const mappedGuideId = idFor(guide.id);
      const guidance = prep?.draft?.facts.length
        ? formatFactGuidance(prep.draft.facts)
        : sourceNote?.rawText ?? "";
      publishedGuides.set(mappedGuideId, {
        id: mappedGuideId,
        hubId,
        addressKey: guide.addressKey,
        location: formatContractLocationLabel(guide.addressKey),
        title: `${formatContractLocationLabel(guide.addressKey)} Access Guide`,
        guidance,
        version: guide.version,
        isCurrent: true,
        sourceNoteId: noteIdByFixture.get(guide.sourceNoteId) ?? guide.sourceNoteId,
        sourceDraftId: null,
        sourceDraftRevision: null,
        publishedById: "pa5-dispatcher-a",
        publishedAt: "2026-12-21T01:00:00.000Z",
        supersededAt: null,
      });
    }

    const rejected = contract.rejectedDraft;
    const rejectedSourceNote = contract.notes.find((item) => item.id === rejected.draft.noteId);
    const mappedDraftId = idFor(rejected.draft.id);
    const mappedRejectedNoteId = noteIdByFixture.get(rejected.draft.noteId) ?? rejected.draft.noteId;
    const rejectedAddressKey = rejectedSourceNote?.addressKey ?? "synthetic-atrium-a";
    const rejectedLocation = formatContractLocationLabel(rejectedAddressKey);

    drafts.set(mappedDraftId, {
      id: mappedDraftId,
      hubId,
      noteId: mappedRejectedNoteId,
      addressKey: rejectedAddressKey,
      location: rejectedLocation,
      origin: "AI",
      visibility: rejected.expected.draftVisibility,
      status: "REJECTED",
      title: `${rejectedLocation} Access Guide`,
      guidance: "Entrance: cổng phía đông.",
      facts: [{ field: "entrance", sourceExcerpt: "cổng phía đông" }],
      uncertainty: ["parking"],
      uncertaintyFlags: [{ field: "parking", kind: "missing", sourceExcerpt: null }],
      revision: rejected.draft.revision,
      createdById: rejected.decision.reviewerId,
      updatedById: rejected.decision.reviewerId,
      createdAt: "2026-12-21T01:05:00.000Z",
      updatedAt: rejected.decision.decidedAt,
    });

    decisions.push({
      id: idFor("pa5-decision-rejected"),
      hubId,
      draftId: mappedDraftId,
      draftRevision: rejected.decision.draftRevision,
      reviewerId: rejected.decision.reviewerId,
      outcome: rejected.decision.outcome,
      reason: rejected.decision.reason,
      publishedGuideId: null,
      publishedGuideVersion: null,
      decidedAt: rejected.decision.decidedAt,
    });
  }

  if (options?.seedDefaultHub !== false) {
    seedHubFromContract("pa5-hub-a", true);
  }
  for (const hubId of options?.additionalOperatingHubs ?? []) {
    seedHubFromContract(hubId, false);
  }

  function findCurrentPublishedSync(hubId: string, addressKey: string): PublishedLocationGuide | null {
    for (const guide of publishedGuides.values()) {
      if (guide.hubId === hubId && guide.addressKey === addressKey && guide.isCurrent) {
        return guide;
      }
    }
    return null;
  }

  return {
    seedOperatingHub(hubId: string) {
      seedHubFromContract(hubId, hubId === "pa5-hub-a");
    },

    hasHubSeeded(hubId: string) {
      return seededHubs.has(hubId);
    },

    async createRawNote(input: CreateRawNoteRepoInput) {
      if (input.clientRequestId) {
        for (const existing of notes.values()) {
          if (
            existing.hubId === input.hubId &&
            existing.authorId === input.authorId &&
            existing.clientRequestId === input.clientRequestId
          ) {
            if (existing.addressKey === input.addressKey && existing.rawText === input.rawText) {
              return { created: false, note: structuredClone(existing) };
            }
            throw new GuideError(409, "IDEMPOTENCY_CONFLICT", [
              {
                field: "clientRequestId",
                message: "This submission key was already used for a different location or note text",
              },
            ]);
          }
        }
      }

      const note: LocationRawNote = {
        id: nextId("note"),
        hubId: input.hubId,
        location: input.location,
        addressKey: input.addressKey,
        authorId: input.authorId,
        rawText: input.rawText,
        clientRequestId: input.clientRequestId,
        createdAt: input.createdAt,
      };
      notes.set(note.id, note);
      return { created: true, note: structuredClone(note) };
    },

    async getRawNoteById(hubId: string, noteId: string) {
      const note = notes.get(noteId);
      if (!note || note.hubId !== hubId) return null;
      return structuredClone(note);
    },

    async listRawNotes(hubId: string) {
      return [...notes.values()]
        .filter((note) => note.hubId === hubId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
        .map((note) => structuredClone(note));
    },

    async findPreparationByRequestId(hubId: string, noteId: string, requestId: string) {
      const found = preparations.find(
        (item) => item.hubId === hubId && item.noteId === noteId && item.requestId === requestId,
      );
      return found ? structuredClone(found) : null;
    },

    async recordPreparation(input: Omit<GuidePreparationRecord, "id">) {
      const record: GuidePreparationRecord = {
        id: nextId("prep"),
        ...structuredClone(input),
      };
      preparations.push(record);
      return structuredClone(record);
    },

    async savePreparationResult(input: SavePreparationResultInput) {
      const existing = preparations.find(
        (item) =>
          item.hubId === input.preparation.hubId &&
          item.noteId === input.preparation.noteId &&
          item.requestId === input.preparation.requestId,
      );
      if (existing) {
        const existingDraft = existing.draftId ? drafts.get(existing.draftId) : undefined;
        return {
          preparation: structuredClone(existing),
          draft: existingDraft ? structuredClone(existingDraft) : null,
          replayed: true,
        };
      }

      const note = notes.get(input.preparation.noteId);
      if (!note || note.hubId !== input.preparation.hubId) {
        throw new GuideError(404, "NOTE_NOT_FOUND", [
          { field: "noteId", message: "Location raw note not found in this hub" },
        ]);
      }

      let createdDraft: GuideDraft | null = null;
      if (input.draft) {
        createdDraft = {
          id: nextId("draft"),
          hubId: input.draft.hubId,
          noteId: input.draft.noteId,
          addressKey: input.draft.addressKey,
          location: input.draft.location,
          origin: input.draft.origin,
          visibility: "dispatcher-review",
          status: "UNAPPROVED",
          title: input.draft.title,
          guidance: input.draft.guidance,
          facts: structuredClone(input.draft.facts),
          uncertainty: [...input.draft.uncertainty],
          uncertaintyFlags: structuredClone(input.draft.uncertaintyFlags),
          revision: 1,
          createdById: input.draft.actorId,
          updatedById: input.draft.actorId,
          createdAt: input.draft.now,
          updatedAt: input.draft.now,
        };
        drafts.set(createdDraft.id, createdDraft);
      }

      const preparation: GuidePreparationRecord = {
        id: nextId("prep"),
        ...structuredClone(input.preparation),
        draftId: createdDraft ? createdDraft.id : null,
      };
      preparations.push(preparation);
      return {
        preparation: structuredClone(preparation),
        draft: createdDraft ? structuredClone(createdDraft) : null,
        replayed: false,
      };
    },

    async listPreparations(hubId: string) {
      return preparations
        .filter((item) => item.hubId === hubId)
        .sort((a, b) => b.preparedAt.localeCompare(a.preparedAt) || b.id.localeCompare(a.id))
        .map((item) => structuredClone(item));
    },

    async listPreparationsByNote(hubId: string, noteId: string) {
      return preparations
        .filter((item) => item.hubId === hubId && item.noteId === noteId)
        .sort((a, b) => b.preparedAt.localeCompare(a.preparedAt) || b.id.localeCompare(a.id))
        .map((item) => structuredClone(item));
    },

    async withPreparationRequestLock<T>(
      input: { hubId: string; noteId: string; requestId: string },
      fn: () => Promise<T>,
    ): Promise<T> {
      return preparationLock(makePreparationLockKey(input.hubId, input.noteId, input.requestId), fn);
    },

    async createDraft(input: CreateDraftRepoInput) {
      const note = notes.get(input.noteId);
      if (!note || note.hubId !== input.hubId) {
        throw new GuideError(404, "NOTE_NOT_FOUND", [{ field: "noteId", message: "Location raw note not found in this hub" }]);
      }
      const draft: GuideDraft = {
        id: nextId("draft"),
        hubId: input.hubId,
        noteId: input.noteId,
        addressKey: input.addressKey,
        location: input.location,
        origin: input.origin,
        visibility: "dispatcher-review",
        status: "UNAPPROVED",
        title: input.title,
        guidance: input.guidance,
        facts: structuredClone(input.facts),
        uncertainty: [...input.uncertainty],
        uncertaintyFlags: structuredClone(input.uncertaintyFlags),
        revision: 1,
        createdById: input.actorId,
        updatedById: input.actorId,
        createdAt: input.now,
        updatedAt: input.now,
      };
      drafts.set(draft.id, draft);
      return structuredClone(draft);
    },

    async getDraftById(hubId: string, draftId: string) {
      const draft = drafts.get(draftId);
      if (!draft || draft.hubId !== hubId) return null;
      return structuredClone(draft);
    },

    async listDrafts(hubId: string) {
      return [...drafts.values()]
        .filter((draft) => draft.hubId === hubId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
        .map((draft) => structuredClone(draft));
    },

    async updateDraft(input: UpdateDraftRepoInput) {
      return withWriteLock(async () => {
        const draft = drafts.get(input.draftId);
        if (!draft || draft.hubId !== input.hubId) {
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

        if (input.title !== undefined) draft.title = input.title;
        if (input.guidance !== undefined) draft.guidance = input.guidance;
        if (input.uncertainty !== undefined) draft.uncertainty = [...input.uncertainty];
        if (input.uncertaintyFlags !== undefined) draft.uncertaintyFlags = structuredClone(input.uncertaintyFlags);
        draft.revision += 1;
        draft.updatedById = input.actorId;
        draft.updatedAt = input.now;

        return structuredClone(draft);
      });
    },

    async approveDraftAndPublish(
      input: ApproveDraftRepoInput,
      recordAudit: (event: GuideAuditEventInput) => Promise<GuideAuditRecord>,
    ) {
      return withWriteLock(async () => {
        const draft = drafts.get(input.draftId);
        if (!draft || draft.hubId !== input.hubId) {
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

        const currentGuide = findCurrentPublishedSync(input.hubId, draft.addressKey);
        const currentVersion = currentGuide ? currentGuide.version : 0;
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
          location: draft.location,
          addressKey: draft.addressKey,
        });

        const candidateGuideId = nextId("guide");
        const nextDraftRevision = draft.revision + 1;
        const nextGuideVersion = currentVersion + 1;

        // Record the immutable N18 audit event inside the serialized write critical section so audit failures roll back cleanly
        // and concurrent approvals see the updated draft/version before attempting to append a duplicate audit record.
        const auditEvent = await recordAudit({
          action: "guide-publication",
          actorId: input.reviewerId,
          hubId: input.hubId,
          resourceId: candidateGuideId,
          occurredAt: input.now,
          metadata: {
            guideVersion: nextGuideVersion,
            addressKey: draft.addressKey,
            sourceNoteId: draft.noteId,
            sourceDraftId: draft.id,
            sourceDraftRevision: nextDraftRevision,
          },
        });

        draft.status = "APPROVED";
        draft.revision = nextDraftRevision;
        draft.updatedById = input.reviewerId;
        draft.updatedAt = input.now;

        let supersededGuide: PublishedLocationGuide | null = null;
        if (currentGuide) {
          currentGuide.isCurrent = false;
          currentGuide.supersededAt = input.now;
          supersededGuide = structuredClone(currentGuide);
        }

        const publishedGuide: PublishedLocationGuide = {
          id: candidateGuideId,
          hubId: input.hubId,
          addressKey: draft.addressKey,
          location: draft.location,
          title: draft.title,
          guidance: draft.guidance,
          version: nextGuideVersion,
          isCurrent: true,
          sourceNoteId: draft.noteId,
          sourceDraftId: draft.id,
          sourceDraftRevision: nextDraftRevision,
          publishedById: input.reviewerId,
          publishedAt: input.now,
          supersededAt: null,
        };
        publishedGuides.set(publishedGuide.id, publishedGuide);

        const decision: GuideReviewDecision = {
          id: nextId("decision"),
          hubId: input.hubId,
          draftId: draft.id,
          draftRevision: nextDraftRevision,
          reviewerId: input.reviewerId,
          outcome: "approved",
          reason: null,
          publishedGuideId: publishedGuide.id,
          publishedGuideVersion: publishedGuide.version,
          decidedAt: input.now,
        };
        decisions.push(decision);

        return {
          draft: structuredClone(draft),
          decision: structuredClone(decision),
          publishedGuide: structuredClone(publishedGuide),
          supersededGuide,
          auditEvent: structuredClone(auditEvent),
        };
      });
    },

    async rejectDraft(input: RejectDraftRepoInput) {
      return withWriteLock(async () => {
        const draft = drafts.get(input.draftId);
        if (!draft || draft.hubId !== input.hubId) {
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

        draft.status = "REJECTED";
        draft.revision += 1;
        draft.updatedById = input.reviewerId;
        draft.updatedAt = input.now;

        const decision: GuideReviewDecision = {
          id: nextId("decision"),
          hubId: input.hubId,
          draftId: draft.id,
          draftRevision: draft.revision,
          reviewerId: input.reviewerId,
          outcome: "rejected",
          reason: input.reason,
          publishedGuideId: null,
          publishedGuideVersion: null,
          decidedAt: input.now,
        };
        decisions.push(decision);

        return {
          draft: structuredClone(draft),
          decision: structuredClone(decision),
        };
      });
    },

    async listReviewDecisions(hubId: string) {
      return decisions
        .filter((item) => item.hubId === hubId)
        .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt) || b.id.localeCompare(a.id))
        .map((item) => structuredClone(item));
    },

    async searchCurrentPublishedGuides(hubId: string, query: string) {
      const needle = query.trim().toLowerCase();
      return [...publishedGuides.values()]
        .filter((guide) => guide.hubId === hubId && guide.isCurrent)
        .filter((guide) => {
          if (!needle) return true;
          return (
            guide.location.toLowerCase().includes(needle) ||
            guide.addressKey.includes(needle) ||
            guide.title.toLowerCase().includes(needle) ||
            guide.guidance.toLowerCase().includes(needle)
          );
        })
        .sort((a, b) => a.location.localeCompare(b.location) || a.id.localeCompare(b.id))
        .map((guide) => structuredClone(guide));
    },

    async findCurrentPublishedGuideByAddress(hubId: string, addressKey: string) {
      const found = findCurrentPublishedSync(hubId, addressKey);
      return found ? structuredClone(found) : null;
    },

    async findPublishedGuideById(hubId: string, guideId: string) {
      const found = publishedGuides.get(guideId);
      if (!found || found.hubId !== hubId) return null;
      return structuredClone(found);
    },

    async listPublishedGuides(hubId: string) {
      return [...publishedGuides.values()]
        .filter((guide) => guide.hubId === hubId)
        .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || b.version - a.version || a.id.localeCompare(b.id))
        .map((guide) => structuredClone(guide));
    },
  };
}

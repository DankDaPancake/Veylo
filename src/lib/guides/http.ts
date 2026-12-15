import type { GuideService } from "./service.ts";
import type { GuideActor, RiderPublishedGuideView } from "./types.ts";
import { GuideError, normalizeAddressKey, validateSearchQuery } from "./validation.ts";

export type GuideHttpDeps = {
  resolveActor: (headers: Headers) => Promise<GuideActor | null>;
  service: GuideService;
  listLegacyGuides?: (hubId: string, query: string) => Promise<RiderPublishedGuideView[]>;
  findLegacyGuideById?: (hubId: string, guideId: string) => Promise<RiderPublishedGuideView | null>;
};

async function readJsonBody(request: Request, allowEmpty = false): Promise<unknown> {
  const raw = await request.text();
  if (!raw.trim()) {
    if (allowEmpty) return undefined;
    throw new GuideError(400, "INVALID_JSON", [{ field: "body", message: "Supply valid JSON" }]);
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new GuideError(400, "INVALID_JSON", [{ field: "body", message: "Supply valid JSON" }]);
  }
}

async function handleAction(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof GuideError) {
      return Response.json(
        error.errors.length ? { code: error.code, errors: error.errors } : { code: error.code },
        { status: error.status },
      );
    }
    return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export function filterRiderGuideViews(
  guides: readonly RiderPublishedGuideView[],
  rawQuery: string,
): RiderPublishedGuideView[] {
  const needle = rawQuery.trim().toLowerCase();
  if (!needle) return [...guides];
  return guides.filter(
    (guide) =>
      guide.location.toLowerCase().includes(needle) ||
      guide.addressKey.toLowerCase().includes(needle) ||
      guide.title.toLowerCase().includes(needle) ||
      guide.guidance.toLowerCase().includes(needle),
  );
}

/**
 * Resolve precedence between current F06 guides and legacy PA4 PublishedGuide rows
 * across the hub BEFORE applying search filtering so superseded PA4 guidance never
 * resurfaces on terms removed in a newer F06 revision.
 */
export function mergeAndFilterRiderGuideViews(
  primaryAll: readonly RiderPublishedGuideView[],
  legacyAll: readonly RiderPublishedGuideView[],
  rawQuery = "",
): RiderPublishedGuideView[] {
  const seenAddressKeys = new Set(primaryAll.map((item) => normalizeAddressKey(item.addressKey)));
  const merged = [...primaryAll];
  for (const item of legacyAll) {
    const key = normalizeAddressKey(item.addressKey);
    if (!seenAddressKeys.has(key)) {
      seenAddressKeys.add(key);
      merged.push(item);
    }
  }
  merged.sort((a, b) => a.location.localeCompare(b.location) || a.id.localeCompare(b.id));
  return filterRiderGuideViews(merged, rawQuery);
}

export function createGuideHttpHandlers({
  resolveActor,
  service,
  listLegacyGuides,
  findLegacyGuideById,
}: GuideHttpDeps) {
  return {
    riderSearchGuides(request: Request) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const rawQuery = new URL(request.url).searchParams.get("q") ?? "";
        const query = validateSearchQuery(rawQuery);
        const primaryAll = await service.searchPublishedGuides(actor, "");
        if (!listLegacyGuides || !actor?.hubId) {
          return Response.json({ guides: filterRiderGuideViews(primaryAll, query) });
        }
        const legacyAll = await listLegacyGuides(actor.hubId, "");
        return Response.json({ guides: mergeAndFilterRiderGuideViews(primaryAll, legacyAll, query) });
      });
    },

    riderGetGuide(request: Request, guideId: string) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        try {
          const guide = await service.getPublishedGuide(actor, guideId);
          return Response.json({ guide });
        } catch (error) {
          if (
            error instanceof GuideError &&
            error.status === 404 &&
            findLegacyGuideById &&
            actor?.hubId
          ) {
            const legacy = await findLegacyGuideById(actor.hubId, guideId);
            if (legacy) {
              return Response.json({ guide: legacy });
            }
          }
          throw error;
        }
      });
    },

    riderSubmitNote(request: Request) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const body = await readJsonBody(request, false);
        const result = await service.submitLocationNote(actor, body, {
          resolveCanonicalGuide: findLegacyGuideById,
        });
        return Response.json(result, { status: result.created ? 201 : 200 });
      });
    },

    dispatchGetQueue(request: Request) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const queue = await service.getReviewQueue(actor);
        return Response.json(queue);
      });
    },

    dispatchPrepareNote(request: Request, noteId: string) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const body = await readJsonBody(request, true);
        const result = await service.prepareDraftFromNote(actor, noteId, body, {
          signal: request.signal,
        });
        return Response.json(result, { status: !result.replayed && result.draft ? 201 : 200 });
      });
    },

    dispatchCreateManualDraft(request: Request, noteId: string) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const body = await readJsonBody(request, false);
        const result = await service.createManualDraft(actor, noteId, body);
        return Response.json(result, { status: 201 });
      });
    },

    dispatchUpdateDraft(request: Request, draftId: string) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const body = await readJsonBody(request, false);
        const result = await service.updateDraft(actor, draftId, body);
        return Response.json(result);
      });
    },

    dispatchApproveDraft(request: Request, draftId: string) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const body = await readJsonBody(request, false);
        const result = await service.approveDraft(actor, draftId, body);
        return Response.json(result);
      });
    },

    dispatchRejectDraft(request: Request, draftId: string) {
      return handleAction(async () => {
        const actor = await resolveActor(request.headers);
        const body = await readJsonBody(request, false);
        const result = await service.rejectDraft(actor, draftId, body);
        return Response.json(result);
      });
    },
  };
}

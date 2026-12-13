import type { GuideService } from "./service.ts";
import type { GuideActor, RiderPublishedGuideView } from "./types.ts";
import { GuideError } from "./validation.ts";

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

export function mergeRiderGuideViews(
  primary: RiderPublishedGuideView[],
  legacy: RiderPublishedGuideView[],
): RiderPublishedGuideView[] {
  const seenAddressKeys = new Set(primary.map((item) => item.addressKey));
  const merged = [...primary];
  for (const item of legacy) {
    if (!seenAddressKeys.has(item.addressKey)) {
      seenAddressKeys.add(item.addressKey);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => a.location.localeCompare(b.location) || a.id.localeCompare(b.id));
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
        const query = new URL(request.url).searchParams.get("q") ?? "";
        const guides = await service.searchPublishedGuides(actor, query);
        if (!listLegacyGuides || !actor?.hubId) {
          return Response.json({ guides });
        }
        const legacy = await listLegacyGuides(actor.hubId, query);
        return Response.json({ guides: mergeRiderGuideViews(guides, legacy) });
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
        const result = await service.submitLocationNote(actor, body);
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
        const result = await service.prepareDraftFromNote(actor, noteId, body);
        return Response.json(result, { status: result.draft ? 201 : 200 });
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

import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export async function PATCH(request: Request, context: RouteContext<"/api/dispatch/guides/drafts/[draftId]">) {
  const { draftId } = await context.params;
  return getPhase1GuideHttpHandlers().dispatchUpdateDraft(request, draftId);
}

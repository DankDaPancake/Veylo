import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export async function POST(request: Request, context: RouteContext<"/api/dispatch/guides/drafts/[draftId]/approve">) {
  const { draftId } = await context.params;
  return getPhase1GuideHttpHandlers().dispatchApproveDraft(request, draftId);
}

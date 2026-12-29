import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export async function POST(request: Request, context: RouteContext<"/api/dispatch/guides/drafts/[draftId]/reject">) {
  const { draftId } = await context.params;
  return getPhase1GuideHttpHandlers().dispatchRejectDraft(request, draftId);
}

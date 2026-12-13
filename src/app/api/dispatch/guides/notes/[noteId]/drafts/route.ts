import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export async function POST(request: Request, context: RouteContext<"/api/dispatch/guides/notes/[noteId]/drafts">) {
  const { noteId } = await context.params;
  return getPhase1GuideHttpHandlers().dispatchCreateManualDraft(request, noteId);
}

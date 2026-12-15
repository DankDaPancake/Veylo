import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export async function GET(request: Request, context: RouteContext<"/api/rider/guides/[guideId]">) {
  const { guideId } = await context.params;
  return getPhase1GuideHttpHandlers().riderGetGuide(request, guideId);
}

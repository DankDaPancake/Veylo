import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export function GET(request: Request) {
  return getPhase1GuideHttpHandlers().riderSearchGuides(request);
}

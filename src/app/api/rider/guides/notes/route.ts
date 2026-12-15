import { getPhase1GuideHttpHandlers } from "@/lib/guides/runtime";

export function POST(request: Request) {
  return getPhase1GuideHttpHandlers().riderSubmitNote(request);
}

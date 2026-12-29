import { withDispatcherAccess } from "@/lib/shifts/http";
import { getPlanningContext } from "@/lib/shifts/service";

export function GET(request: Request) {
  return withDispatcherAccess(request, async (hubId) =>
    Response.json(await getPlanningContext(hubId, new URL(request.url).searchParams)),
  );
}

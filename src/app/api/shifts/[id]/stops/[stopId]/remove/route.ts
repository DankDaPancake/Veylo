import { jsonBody, withDispatcherAccess } from "@/lib/shifts/http";
import { removeShiftStop } from "@/lib/shifts/service";

type Context = { params: Promise<{ id: string; stopId: string }> };

export function POST(request: Request, context: Context) {
  return withDispatcherAccess(request, async (hubId) => {
    const { id, stopId } = await context.params;
    return Response.json(await removeShiftStop(hubId, id, stopId, await jsonBody(request)));
  });
}

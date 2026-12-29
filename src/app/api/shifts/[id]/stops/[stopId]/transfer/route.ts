import { jsonBody, withDispatcherAccess } from "@/lib/shifts/http";
import { transferShiftStop } from "@/lib/shifts/service";

type Context = { params: Promise<{ id: string; stopId: string }> };

export function POST(request: Request, context: Context) {
  return withDispatcherAccess(request, async (hubId, userId) => {
    const { id, stopId } = await context.params;
    return Response.json(await transferShiftStop({ hubId, userId }, id, stopId, await jsonBody(request)));
  });
}

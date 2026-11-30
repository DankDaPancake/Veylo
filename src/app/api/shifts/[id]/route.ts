import { jsonBody, withDispatcherAccess } from "@/lib/shifts/http";
import { getShift, updateDraftShift } from "@/lib/shifts/service";

type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, context: Context) {
  return withDispatcherAccess(request, async (hubId) => Response.json(await getShift(hubId, (await context.params).id)));
}

export function PATCH(request: Request, context: Context) {
  return withDispatcherAccess(request, async (hubId) =>
    Response.json(await updateDraftShift(hubId, (await context.params).id, await jsonBody(request))),
  );
}

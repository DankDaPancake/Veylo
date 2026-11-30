import { jsonBody, withDispatcherAccess } from "@/lib/shifts/http";
import { publishShift } from "@/lib/shifts/service";

type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, context: Context) {
  return withDispatcherAccess(request, async (hubId) =>
    Response.json(await publishShift(hubId, (await context.params).id, await jsonBody(request))),
  );
}

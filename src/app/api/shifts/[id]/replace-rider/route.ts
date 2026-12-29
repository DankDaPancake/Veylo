import { jsonBody, withDispatcherAccess } from "@/lib/shifts/http";
import { replaceShiftRider } from "@/lib/shifts/service";

type Context = { params: Promise<{ id: string }> };

export function POST(request: Request, context: Context) {
  return withDispatcherAccess(request, async (hubId, userId) =>
    Response.json(await replaceShiftRider({ hubId, userId }, (await context.params).id, await jsonBody(request))),
  );
}

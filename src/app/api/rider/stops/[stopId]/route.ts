import { withRiderAccess } from "@/lib/shifts/http";
import { getRiderStop } from "@/lib/shifts/service";

type Context = { params: Promise<{ stopId: string }> };

export function GET(request: Request, context: Context) {
  return withRiderAccess(request, async (userId, hubId) =>
    Response.json(await getRiderStop(userId, hubId, (await context.params).stopId)),
  );
}

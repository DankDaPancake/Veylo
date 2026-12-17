import { withRider } from "@/lib/rider/http";
import { readShift } from "@/lib/rider/service";

export function GET(request: Request, context: RouteContext<"/api/rider/shifts/[shiftId]">) {
  return withRider(request, async rider => Response.json(await readShift(rider, (await context.params).shiftId)));
}

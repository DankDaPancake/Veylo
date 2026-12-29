import { withRider } from "@/lib/rider/http";
import { readShift } from "@/lib/rider/service";
import { DeliveryError } from "@/lib/delivery/error";

export function GET(request: Request, context: RouteContext<"/api/rider/shifts/[shiftId]/stops/[stopId]">) {
  return withRider(request, async rider => {
    const { shiftId, stopId } = await context.params;
    const { shift, stops: [stop] } = await readShift(rider, shiftId, stopId);
    if (!stop) throw new DeliveryError(403, "FORBIDDEN");
    return Response.json({ shift, stop, activeAttempt: stop.activeAttempt });
  });
}

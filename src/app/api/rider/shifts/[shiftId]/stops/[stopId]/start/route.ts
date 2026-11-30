import { withRider } from "@/lib/rider/http";
import { startDelivery } from "@/lib/rider/service";
import { parseStartInput } from "@/lib/rider/start-input";
import { DeliveryError } from "@/lib/delivery/error";

export function POST(request: Request, context: RouteContext<"/api/rider/shifts/[shiftId]/stops/[stopId]/start">) {
  return withRider(request, async rider => {
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      throw new DeliveryError(415, "JSON_REQUIRED");
    }
    const body = await request.json().catch(() => { throw new DeliveryError(400, "INVALID_JSON"); });
    const { shiftId, stopId } = await context.params;
    const input = parseStartInput(body);
    if (body.stopId !== undefined && body.stopId !== stopId) throw new DeliveryError(400, "INVALID_START");
    const { attempt, created } = await startDelivery(rider, shiftId, stopId, input);
    return Response.json({ attempt }, { status: created ? 201 : 200 });
  });
}

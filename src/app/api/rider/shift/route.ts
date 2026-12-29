import { withRiderAccess } from "@/lib/shifts/http";
import { getRiderPublishedShift } from "@/lib/shifts/service";

export function GET(request: Request) {
  return withRiderAccess(request, async (userId, hubId) => {
    const shiftId = new URL(request.url).searchParams.get("shiftId") || undefined;
    return Response.json(await getRiderPublishedShift(userId, hubId, shiftId));
  });
}

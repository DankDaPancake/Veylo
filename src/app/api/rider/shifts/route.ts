import { withRider } from "@/lib/rider/http";
import { listShifts } from "@/lib/rider/service";

export function GET(request: Request) {
  return withRider(request, async rider => Response.json({ shifts: await listShifts(rider) }));
}

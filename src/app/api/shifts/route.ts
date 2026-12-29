import { jsonBody, withDispatcherAccess } from "@/lib/shifts/http";
import { createShift, listShifts } from "@/lib/shifts/service";

export function GET(request: Request) {
  return withDispatcherAccess(request, async (hubId) => Response.json(await listShifts(hubId)));
}

export function POST(request: Request) {
  return withDispatcherAccess(request, async (hubId) => Response.json(await createShift(hubId, await jsonBody(request)), { status: 201 }));
}

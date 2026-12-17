import { requireHubRole } from "@/lib/auth/require-hub-role";
import { resolveFailure } from "@/lib/delivery/dispatch";
import { DeliveryError } from "@/lib/delivery/error";

export async function POST(request: Request, context: RouteContext<"/api/dispatch/resolutions/[id]">) {
  const actor = await requireHubRole(request.headers, "DISPATCHER");
  if (!actor.ok) return Response.json({ code: actor.code }, { status: actor.status });
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return Response.json({ code: "JSON required." }, { status: 415 });
  try {
    const value = await request.json().catch(() => null);
    return Response.json({ resolution: await resolveFailure(actor, (await context.params).id, value) });
  } catch (e) {
    if (e instanceof DeliveryError) return Response.json({ code: e.message }, { status: e.status });
    throw e;
  }
}

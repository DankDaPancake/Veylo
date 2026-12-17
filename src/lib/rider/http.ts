import { requireHubRole, type HubActor } from "@/lib/auth/require-hub-role";
import { DeliveryError } from "@/lib/delivery/error";

export async function withRider(request: Request, action: (rider: HubActor) => Promise<Response>) {
  try {
    const access = await requireHubRole(request.headers, "RIDER");
    if (!access.ok) throw new DeliveryError(access.status, access.code);
    return await action(access);
  } catch (error) {
    const known = error instanceof DeliveryError;
    return Response.json({ code: known ? error.message : "INTERNAL_ERROR" }, { status: known ? error.status : 500 });
  }
}

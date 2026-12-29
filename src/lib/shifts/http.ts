import "server-only";
import { requireDispatcher, requireRider } from "@/lib/auth/require-role";
import { OrderError } from "@/lib/orders/validation";
import { ShiftError } from "./validation";

export async function jsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ShiftError(400, "INVALID_JSON", [{ field: "body", message: "Supply valid JSON" }]);
  }
}

export async function withDispatcherAccess(
  request: Request,
  action: (hubId: string, userId: string) => Promise<Response>,
) {
  try {
    const access = await requireDispatcher(request.headers);
    if (!access.ok) return Response.json({ code: access.code }, { status: access.status });
    return await action(access.hubId, access.userId);
  } catch (error) {
    if (error instanceof ShiftError || error instanceof OrderError) {
      return Response.json({ code: error.code, errors: error.errors }, { status: error.status });
    }
    return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

export async function withRiderAccess(
  request: Request,
  action: (userId: string, hubId: string) => Promise<Response>,
) {
  try {
    const access = await requireRider(request.headers);
    if (!access.ok) return Response.json({ code: access.code }, { status: access.status });
    return await action(access.userId, access.hubId);
  } catch (error) {
    if (error instanceof ShiftError || error instanceof OrderError) {
      if (error.status === 403 && error.errors.length === 0) {
        return Response.json({ code: error.code }, { status: 403 });
      }
      return Response.json({ code: error.code, errors: error.errors }, { status: error.status });
    }
    return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 });
  }
}

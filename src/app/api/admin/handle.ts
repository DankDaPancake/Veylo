import { demoAccountsEnabled } from "@/lib/admin/accounts";
import { AccountError } from "@/lib/admin/policy";
import { requireStaffRole } from "@/lib/auth/require-hub-role";

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Cache-Control", "private, no-store");
  return Response.json(data, { status, headers: responseHeaders });
}

export async function handle(request: Request, run: (actorId: string, body: unknown) => Promise<unknown>) {
  try {
    const access = await requireStaffRole(request.headers, "ADMIN");
    if (!access.ok) return json({ code: access.code }, access.status);
    if (!demoAccountsEnabled()) return json({ code: "DEMO_ONLY" }, 403);
    if (request.method === "GET") {
      const result = await run(access.userId, undefined);
      return result instanceof Response ? result : json(result);
    }
    if (request.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin) {
      return json({ code: "FORBIDDEN" }, 403);
    }
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      return json({ code: "JSON_REQUIRED" }, 415);
    }
    const body: unknown = await request.json().catch(() => null);
    return json(await run(access.userId, body), request.method === "POST" ? 201 : 200);
  } catch (error) {
    if (error instanceof AccountError) {
      return json({ code: error.code, field: error.field, message: error.message }, error.status);
    }
    return json({ code: "INTERNAL_ERROR" }, 500);
  }
}

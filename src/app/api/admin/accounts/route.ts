import { changeAccount, createAccount, demoAccountsEnabled, listAccounts } from "@/lib/admin/accounts";
import { AccountError, parseAccount } from "@/lib/admin/policy";
import { requireStaffRole } from "@/lib/auth/require-hub-role";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function handle(request: Request) {
  try {
    const access = await requireStaffRole(request.headers, "ADMIN");
    if (!access.ok) return json({ code: access.code }, access.status);
    if (!demoAccountsEnabled()) return json({ code: "DEMO_ONLY" }, 403);
    if (request.method === "GET") return json(await listAccounts(access.userId));
    if (request.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin) {
      return json({ code: "FORBIDDEN" }, 403);
    }
    if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      return json({ code: "JSON_REQUIRED" }, 415);
    }
    const body: unknown = await request.json().catch(() => null);
    if (request.method === "POST") {
      return json(await createAccount(access.userId, parseAccount(body, "create")), 201);
    }
    return json(await changeAccount(access.userId, parseAccount(body, "change")));
  } catch (error) {
    if (error instanceof AccountError) {
      return json({ code: error.code, field: error.field, message: error.message }, error.status);
    }
    return json({ code: "INTERNAL_ERROR" }, 500);
  }
}

export { handle as GET, handle as POST, handle as PATCH };

import { requireHubRole } from "@/lib/auth/require-hub-role";
import { getPrisma } from "@/lib/db";

export async function GET(request: Request, context: RouteContext<"/api/dispatch/proof/[id]">) {
  const actor = await requireHubRole(request.headers, "DISPATCHER");
  if (!actor.ok) return Response.json({ code: actor.code }, { status: actor.status });
  const attempt = await getPrisma().deliveryAttempt.findUnique({
    where: { id: (await context.params).id, hubId: actor.hubId },
    select: {
      state: true,
      proof: { select: { bytes: true, mediaType: true } },
    },
  });
  if (!attempt) return Response.json({ code: "FORBIDDEN" }, { status: 403 });
  const { proof } = attempt;
  if (attempt.state !== "SUCCESSFUL" || !proof)
    return Response.json({ code: "NOT_FOUND" }, { status: 404 });
  return new Response(new Uint8Array(proof.bytes), {
    headers: {
      "Content-Type": proof.mediaType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

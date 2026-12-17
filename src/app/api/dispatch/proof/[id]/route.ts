import { requireHubRole } from "@/lib/auth/require-hub-role";
import { getPrisma } from "@/lib/db";

export async function GET(request: Request, context: RouteContext<"/api/dispatch/proof/[id]">) {
  const actor = await requireHubRole(request.headers, "DISPATCHER");
  if (!actor.ok) return Response.json({ code: actor.code }, { status: actor.status });
  const proof = await getPrisma().deliveryProof.findFirst({
    where: {
      attemptId: (await context.params).id,
      attempt: { hubId: actor.hubId, state: "SUCCESSFUL" },
    },
  });
  if (!proof) return Response.json({ code: "NOT_FOUND" }, { status: 404 });
  return new Response(new Uint8Array(proof.bytes), {
    headers: {
      "Content-Type": proof.mediaType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

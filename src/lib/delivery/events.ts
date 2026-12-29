import "server-only";
import { recordAudit } from "@/lib/audit/record";
import { getPrisma } from "@/lib/db";
import type { HubActor } from "@/lib/auth/require-hub-role";
import { DeliveryError } from "@/lib/delivery/error";
import { readProof } from "./photo";
import { failureIssue } from "./rules";

export async function recordEvent(rider: HubActor, id: string, form: FormData) {
  const action = form.get("action");
  if (action !== "arrive" && action !== "success" && action !== "failure" && action !== "abort")
    throw new DeliveryError(400, "Choose an attempt action.");
  if (action === "abort" && form.get("confirmed") !== "true")
    throw new DeliveryError(400, "Confirm abort first.");
  const reason = form.get("reason") ?? "";
  const comment = form.get("comment") ?? "";
  if (typeof reason !== "string" || typeof comment !== "string")
    throw new DeliveryError(400, "Invalid failure details.");
  const text = comment.trim() || null;
  const proof = action === "success" ? await readProof(form.get("photo")) : null;

  return getPrisma().$transaction(async (tx) => {
    // Lock in canonical Order -> User -> Shift -> ShiftStop -> DeliveryAttempt order.
    const preAttempt = await tx.deliveryAttempt.findFirst({
      where: {
        id,
        riderId: rider.userId,
        rider: { role: "RIDER", hubId: rider.hubId },
        stop: {
          releasedAt: null,
          order: { hubId: rider.hubId },
          shift: { hubId: rider.hubId, riderId: rider.userId, state: "PUBLISHED" },
        },
      },
      select: { orderId: true, riderId: true, shiftId: true, stopId: true },
    });
    if (!preAttempt) throw new DeliveryError(403, "FORBIDDEN");

    await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${preAttempt.orderId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${preAttempt.riderId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Shift" WHERE id = ${preAttempt.shiftId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "ShiftStop" WHERE id = ${preAttempt.stopId} FOR UPDATE`;

    const [order] = await tx.$queryRaw<{ status: string }[]>`
      SELECT o.status FROM "Order" o JOIN "DeliveryAttempt" a ON o.id=a."orderId"
      JOIN "User" u ON u.id=a."riderId" AND u."hubId"=o."hubId"
      JOIN "Shift" h ON h.id=a."shiftId" AND h."riderId"=u.id AND h."hubId"=o."hubId"
      JOIN "ShiftStop" s ON s.id=a."stopId" AND s."releasedAt" IS NULL
      WHERE a.id=${id} AND u.id=${rider.userId} AND u.role='RIDER' AND o."hubId"=${rider.hubId} AND h.state='PUBLISHED'
      FOR UPDATE OF a`;
    if (!order) throw new DeliveryError(403, "FORBIDDEN");
    const current = await tx.deliveryAttempt.findUniqueOrThrow({
      where: { id },
      include: { proof: { select: { digest: true } } },
    });
    const { proof: savedProof, ...attempt } = current;
    if (action === "arrive" && attempt.arrivedAt) return attempt;
    if (action === "success" && attempt.state === "SUCCESSFUL" && savedProof?.digest === proof?.digest)
      return attempt;
    if (
      action === "failure" &&
      attempt.state === "FAILED" &&
      attempt.failureReason === reason &&
      attempt.failureComment === text
    )
      return attempt;
    if (action === "abort" && attempt.state === "ABORTED") return attempt;
    if (order.status !== "NEW" || !["STARTED", "ARRIVED"].includes(attempt.state))
      throw new DeliveryError(409, "This attempt has already ended. Refresh its history.");
    const now = new Date();
    if (action === "success") {
      if (!attempt.arrivedAt || !proof)
        throw new DeliveryError(409, "Confirm arrival before recording success.");
      await tx.deliveryProof.create({ data: { attemptId: id, ...proof } });
      await tx.order.update({
        where: { id: attempt.orderId },
        data: { status: "DELIVERED", version: { increment: 1 } },
      });
    }
    if (action === "failure") {
      const issue = failureIssue(Boolean(attempt.arrivedAt), reason, comment);
      if (issue) throw new DeliveryError(400, issue);
    }
    const updated = await tx.deliveryAttempt.update({
      where: { id },
      data: action === "arrive" ? { state: "ARRIVED", arrivedAt: now } : {
        state: action === "success" ? "SUCCESSFUL" : action === "failure" ? "FAILED" : "ABORTED",
        finishedAt: now,
        failureReason: action === "failure" ? reason : null,
        failureComment: action === "failure" ? text : null,
      },
    });
    await recordAudit(tx, rider.userId, {
      action: "attempt-recorded", resourceType: "DeliveryAttempt", resourceId: updated.id,
      hubId: updated.hubId, metadata: { state: updated.state },
    });
    return updated;
  });
}

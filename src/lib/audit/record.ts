import "server-only";
import type { AttemptState, Prisma } from "@/generated/prisma/client";

export const staffActions = ["staff-created", "staff-updated", "staff-deactivated"] as const;
type Event = { resourceId: string } & (
  | { resourceType: "User"; action: typeof staffActions[number]; hubId: string | null }
  | { resourceType: "Hub"; action: "hub-updated"; hubId: string }
  | { resourceType: "Shift" | "ShiftStop"; action: "shift-reassignment"; hubId: string }
  | { resourceType: "DeliveryAttempt"; action: "attempt-recorded"; hubId: string; metadata: { state: AttemptState } }
  | {
    resourceType: "GuidePublication";
    action: "guide-publication";
    hubId: string;
    metadata?: {
      guideVersion: number;
      addressKey: string;
      sourceNoteId: string;
      sourceDraftId: string;
      sourceDraftRevision: number;
    };
  }
);

export async function recordAudit(tx: Prisma.TransactionClient, actorId: string, event: Event) {
  // Record the time of the mutation after its locks have been acquired.
  await tx.auditEvent.create({ data: { ...event, actorId, occurredAt: new Date() }, select: { id: true } });
}

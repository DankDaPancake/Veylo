import type { GuideAuditEventInput, GuideAuditLogger, GuideAuditRecord } from "../types.ts";
import { loadPa5ContractFixture, type Pa5SharedDataContract } from "./contract-fixture.ts";

export function createInMemoryGuideAuditLogger(options?: {
  contract?: Pa5SharedDataContract;
  seedFromContract?: boolean;
}): GuideAuditLogger {
  const events: GuideAuditRecord[] = [];
  let seq = 1;

  if (options?.seedFromContract !== false) {
    const contract = options?.contract ?? loadPa5ContractFixture();
    for (const item of contract.auditEvents) {
      if (item.action === "guide-publication") {
        events.push({
          id: item.id,
          action: "guide-publication",
          actorId: item.actorId,
          hubId: item.hubId,
          resourceId: item.resourceId,
          occurredAt: item.occurredAt,
          metadata: {
            guideVersion: 1,
            addressKey: "synthetic-atrium-a",
            sourceNoteId: "pa5-note-full",
            sourceDraftId: null,
            sourceDraftRevision: null,
          },
        });
      }
    }
  }

  return {
    async record(event: GuideAuditEventInput): Promise<GuideAuditRecord> {
      seq += 1;
      const saved: GuideAuditRecord = {
        id: `audit-guide-${seq}`,
        action: event.action,
        actorId: event.actorId,
        hubId: event.hubId,
        resourceId: event.resourceId,
        occurredAt: event.occurredAt,
        metadata: structuredClone(event.metadata),
      };
      events.push(saved);
      return structuredClone(saved);
    },

    async listByHub(hubId: string): Promise<GuideAuditRecord[]> {
      return events
        .filter((item) => item.hubId === hubId)
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id.localeCompare(a.id))
        .map((item) => structuredClone(item));
    },
  };
}

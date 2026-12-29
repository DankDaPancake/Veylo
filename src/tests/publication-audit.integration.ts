import assert from "node:assert/strict";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { recordAudit } from "../lib/audit/record.ts";

test("publication audit retains provenance and rolls back with its transaction", async t => {
  const connectionString = process.env.DATABASE_URL ?? "";
  assertDemoDatabaseUrl(connectionString);
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  t.after(() => db.$disconnect());
  const seeded = await db.auditEvent.findUniqueOrThrow({ where: { id: "pa5-audit-publish" } });
  assert.ok(seeded.hubId);
  const event = {
    action: "guide-publication", resourceType: "GuidePublication", hubId: seeded.hubId, resourceId: seeded.resourceId,
    metadata: { guideVersion: 1, addressKey: "synthetic-atrium-a", sourceNoteId: "pa5-note-full",
      sourceDraftId: "pa5-draft-approved", sourceDraftRevision: 2 },
  } as const;
  const filter = { resourceType: event.resourceType, resourceId: event.resourceId, id: { not: seeded.id } };
  const rollback = new Error("rollback synthetic publication event");
  await assert.rejects(db.$transaction(async tx => {
    await recordAudit(tx, seeded.actorId, event);
    const { metadata, ...withoutProvenance } = event;
    await recordAudit(tx, seeded.actorId, withoutProvenance);
    const records = await tx.auditEvent.findMany({ where: filter });
    assert.equal(records.length, 2);
    const withMetadata = records.find(row => row.metadata !== null);
    assert.deepEqual(withMetadata?.metadata, metadata);
    assert.equal(withMetadata?.actorId, seeded.actorId);
    assert.equal(withMetadata?.hubId, event.hubId);
    assert.equal(withMetadata?.action, event.action);
    throw rollback;
  }), error => error === rollback);
  assert.equal(await db.auditEvent.count({ where: filter }), 0);
});

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";

const connectionString = process.env.DATABASE_URL ?? "";
assertDemoDatabaseUrl(connectionString);
assert.equal(new URL(connectionString).search, "");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function snapshot() {
  const rows = await db.$queryRaw`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'
    ORDER BY table_name`;
  const state = [];
  for (const { table_name: name } of rows) {
    assert.match(name, /^[A-Za-z]+$/);
    // Compare only hashes, including credential salt stability, on the isolated synthetic database.
    const hashes = await db.$queryRawUnsafe(`SELECT md5(to_jsonb(t)::text) AS digest FROM "${name}" t ORDER BY 1`);
    state.push([name, hashes.map(row => row.digest)]);
  }
  return state;
}

test("PA5 local storage, constraints and seed replay", async t => {
  t.after(() => db.$disconnect());
  const [target] = await db.$queryRaw`SELECT current_database() AS db, current_setting('TimeZone') AS zone`;
  assert.deepEqual(target, { db: "veylo_demo", zone: "UTC" });
  const tables = await db.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`;
  for (const name of ["LocationRawNote", "GuidePreparation", "GuideDraft", "GuideReviewDecision", "GuidePublication", "AuditEvent"]) {
    assert.ok(tables.some(row => row.table_name === name), `missing ${name}`);
  }
  const prefix = { id: { startsWith: "pa5-" } };
  const hubId = "hub-pa4-a";
  const note = await db.locationRawNote.findUniqueOrThrow({ where: { id: "pa5-note-full" } });
  const guideKey = { hubId_addressKey: { hubId, addressKey: note.addressKey } };
  await t.test("fixture outcomes and PA4 projection remain distinct", async () => {
    assert.equal(await db.locationRawNote.count({ where: prefix }), 3);
    assert.equal(await db.guideDraft.count({ where: prefix }), 4);
    const reviews = await db.guideReviewDecision.findMany({
      where: { draftId: { startsWith: "pa5-" } }, orderBy: { draftId: "asc" },
      select: { draftId: true, draftRevision: true, outcome: true },
    });
    assert.deepEqual(reviews, [
      { draftId: "pa5-draft-approved", draftRevision: 2, outcome: "approved" },
      { draftId: "pa5-draft-rejected", draftRevision: 2, outcome: "rejected" },
    ]);
    assert.equal(await db.guidePublication.count({ where: prefix }), 1);
    assert.equal(await db.auditEvent.count({ where: prefix }), 1);
    const preparations = await db.guidePreparation.findMany({ where: prefix, include: { draft: true, note: true } });
    assert.equal(preparations.length, 3);
    for (const prep of preparations) {
      assert.ok(prep.note.rawText.length);
      assert.equal(prep.manualFallback, prep.outcome === "timeout");
      if (prep.manualFallback) assert.equal(prep.draft, null);
      else {
        assert.equal(prep.draft.status, "UNAPPROVED");
        assert.deepEqual(prep.draft.uncertainty, prep.outcome === "missing-fact" ? ["parking"] : []);
      }
    }
    const current = await db.publishedGuide.findUniqueOrThrow({ where: guideKey, include: { currentPublication: { include: { decision: true } } } });
    assert.equal(current.currentPublication.id, "pa5-guide-full");
    assert.equal(current.currentPublication.guidance, current.guidance);
    assert.equal(current.currentPublication.decision.outcome, "approved");
    const old = await db.publishedGuide.findUniqueOrThrow({ where: { hubId_addressKey: { hubId, addressKey: "synthetic test street 1" } } });
    assert.equal(old.currentPublicationId, null);
    assert.equal(old.guidance, "Synthetic guide: use the signed visitor entrance.");
    const audit = await db.auditEvent.findUniqueOrThrow({ where: { id: "pa5-audit-publish" } });
    assert.equal(audit.resourceId, current.currentPublication.id);
    assert.equal(audit.actorId, current.currentPublication.decision.reviewerId);
    assert.equal(await db.user.count({ where: { ...prefix, isActive: false } }), 2);
    assert.equal(await db.account.count({ where: { providerId: "credential", userId: { startsWith: "pa5-" } } }), 2);
    assert.equal(await db.hub.count({ where: { serviceArea: { not: null } } }), 0);
  });

  await t.test("full seed replay preserves every table including Rider timestamps", async () => {
    const before = await snapshot();
    for (const script of ["seed", "seed-pa4", "seed-rider", "seed-pa5"]) {
      const result = spawnSync(process.execPath, [`prisma/${script}.ts`], { encoding: "utf8" });
      assert.equal(result.status, 0, `${script} replay failed`);
    }
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("legacy snapshot preserves original guidance without inventing provenance", async () => {
    const before = await snapshot();
    const addressKey = "synthetic test street 1";
    const legacy = await db.publishedGuide.findUniqueOrThrow({ where: { hubId_addressKey: { hubId, addressKey } } });
    const version = { id: "test-legacy-version", hubId, addressKey, version: 1,
      guidance: legacy.guidance, supersededAt: new Date() };
    await assert.rejects(db.guidePublication.create({ data: { ...version, guidance: "changed" } }), /matching legacy/);
    const rollback = new Error("rollback test snapshot");
    await assert.rejects(db.$transaction(async tx => {
      const saved = await tx.guidePublication.create({ data: version });
      assert.equal(saved.publishedAt, null);
      assert.equal(saved.decisionId, null);
      assert.equal(saved.guidance, legacy.guidance);
      throw rollback;
    }), error => error === rollback);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("seed refuses disabled opt-in and conflicting credentials without resetting accounts", async () => {
    const before = await snapshot();
    for (const overrides of [{ VEYLO_ENABLE_DEMO_SEED: "0" }, { VEYLO_PA5_DEMO_PASSWORD: "deliberately-different-" + Date.now() }]) {
      const result = spawnSync(process.execPath, ["prisma/seed-pa5.ts"], { env: { ...process.env, ...overrides }, encoding: "utf8" });
      assert.equal(result.status, 1);
      assert.match(result.stderr, "VEYLO_ENABLE_DEMO_SEED" in overrides ? /explicit opt-in/ : /credential conflict/);
    }
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("Rider projection must retain the approved text and current version", async () => {
    const before = await snapshot();
    for (const data of [{ guidance: "unreviewed" }, { currentPublicationId: null }]) {
      await assert.rejects(db.publishedGuide.update({ where: guideKey, data }), /current publication/i);
    }
    await assert.rejects(db.guidePublication.update({
      where: { id: "pa5-guide-full" }, data: { supersededAt: new Date() },
    }), /current publication/i);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("supersession can move the Rider projection within one transaction", async () => {
    const before = await snapshot();
    const rollback = new Error("rollback replacement");
    await assert.rejects(db.$transaction(async tx => {
      const original = await tx.guideDraft.findUniqueOrThrow({ where: { id: "pa5-draft-approved" } });
      const draft = await tx.guideDraft.create({ data: {
        ...original, id: "test-replacement", guidance: "Use the east entrance.",
      } });
      const decision = await tx.guideReviewDecision.create({ data: {
        id: "test-approval", hubId, draftId: draft.id, draftRevision: draft.revision,
        reviewerId: draft.updatedById, outcome: "approved",
      } });
      await tx.guidePublication.update({
        where: { id: "pa5-guide-full" }, data: { supersededAt: decision.decidedAt },
      });
      const version = await tx.guidePublication.create({ data: {
        id: "test-version-2", hubId, addressKey: note.addressKey, version: 2, location: note.location,
        title: draft.title, guidance: draft.guidance, decisionId: decision.id, publishedAt: decision.decidedAt,
      } });
      await tx.publishedGuide.update({ where: guideKey, data: {
        currentPublicationId: version.id, guidance: version.guidance,
      } });
      // Run the deferred commit check before rolling the synthetic rows back.
      await tx.$executeRaw`SET CONSTRAINTS publication_replaced IMMEDIATE`;
      const current = await tx.publishedGuide.findUniqueOrThrow({ where: guideKey });
      assert.equal(current.guidance, draft.guidance);
      assert.equal(current.currentPublicationId, version.id);
      throw rollback;
    }), error => error === rollback);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("preparation requires an AI source, nonblank request ID and safe error category", async () => {
    const before = await snapshot();
    const prep = await db.guidePreparation.findUniqueOrThrow({ where: { id: "pa5-prep-success" } });
    const where = { id: prep.id };
    await assert.rejects(db.guidePreparation.update({ where, data: { draftId: "pa5-draft-approved" } }), /AI draft/i);
    await assert.rejects(db.guideDraft.update({ where: { id: prep.draftId }, data: { origin: "MANUAL" } }), /origin/i);
    await assert.rejects(db.guidePreparation.update({ where, data: { requestId: "\t\n" } }), /GuidePreparation_outcome_check/);
    await assert.rejects(db.guidePreparation.update({
      where: { id: "pa5-prep-timeout" }, data: { errorMessage: "raw provider response" },
    }), /GuidePreparation_outcome_check/);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("a rejection needs a reason beyond whitespace", async () => {
    const before = await snapshot();
    const draft = await db.guideDraft.findUniqueOrThrow({ where: { id: "pa5-draft-rejected" } });
    await assert.rejects(db.$transaction(async tx => {
      const draftId = "test-blank-reason";
      await tx.guideDraft.create({ data: { ...draft, id: draftId } });
      await tx.guideReviewDecision.create({ data: {
        id: "test-decision", hubId, draftId, draftRevision: draft.revision,
        reviewerId: draft.updatedById, outcome: "rejected", reason: " \t\n",
      } });
    }), /GuideReviewDecision_outcome_check/);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("reject duplicates, unrelated sources, invalid publication and audit rewrites", async () => {
    const before = await snapshot();
    await assert.rejects(db.locationRawNote.create({ data: { ...note, id: "test-duplicate-note" } }), { code: "P2002" });
    const prep = await db.guidePreparation.findUniqueOrThrow({ where: { id: "pa5-prep-success" } });
    await assert.rejects(db.guidePreparation.update({ where: { id: prep.id }, data: { outcome: "timeout" } }), /GuidePreparation_outcome_check/);
    await assert.rejects(db.guideDraft.update({ where: { id: prep.draftId }, data: { facts: [{ field: "parking" }] } }), /GuideDraft_content_check/);
    const outside = await db.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
    await assert.rejects(db.guideDraft.update({ where: { id: prep.draftId }, data: { hubId: outside.id } }), { code: "P2003" });
    await assert.rejects(db.guidePreparation.create({ data: { ...prep, id: "test-duplicate-prep" } }), { code: "P2002" });
    await assert.rejects(db.guidePreparation.create({ data: { ...prep, id: "test-wrong-note", noteId: "pa5-note-timeout", requestId: "qa" } }), { code: "P2003" });
    await assert.rejects(db.publishedGuide.create({ data: { hubId, addressKey: "other-address", guidance: "Test", currentPublicationId: "pa5-guide-full" } }), { code: "P2003" });
    const rejected = await db.guideReviewDecision.findUniqueOrThrow({
      where: { draftId: "pa5-draft-rejected" }, include: { draft: { include: { note: true } } },
    });
    const { title, guidance, note: source } = rejected.draft;
    await assert.rejects(db.guidePublication.create({ data: { id: "test-rejected", hubId, addressKey: source.addressKey,
      title, location: source.location, guidance, version: 2, decisionId: rejected.id, publishedAt: new Date() } }), /approved/i);
    const where = { id: "pa5-audit-publish" };
    await assert.rejects(db.auditEvent.update({ where, data: { action: "rewritten" } }), /append.only/i);
    await assert.rejects(db.auditEvent.delete({ where }), /append.only/i);
    await assert.rejects(db.locationRawNote.update({ where: { id: note.id }, data: { rawText: "changed" } }), /append.only/i);
    await assert.rejects(db.guideDraft.update({ where: { id: rejected.draftId }, data: { status: "UNAPPROVED" } }), /append.only/i);
    assert.deepEqual(await snapshot(), before);
  });
});

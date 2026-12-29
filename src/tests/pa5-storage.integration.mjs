import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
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
    for (const supersede of [false, true]) await assert.rejects(db.$transaction(async tx => {
      const original = await tx.guideDraft.findUniqueOrThrow({ where: { id: "pa5-draft-approved" } });
      const draft = await tx.guideDraft.create({ data: {
        ...original, id: "test-replacement", guidance: "Use the east entrance.",
      } });
      const decision = await tx.guideReviewDecision.create({ data: {
        id: "test-approval", hubId, draftId: draft.id, draftRevision: draft.revision,
        reviewerId: draft.updatedById, outcome: "approved",
      } });
      if (supersede) await tx.guidePublication.update({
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
    }), supersede ? error => error === rollback : { code: "P2002" });
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("preparation requires an AI source, nonblank request ID and safe error category", async () => {
    const before = await snapshot();
    const prep = await db.guidePreparation.findUniqueOrThrow({ where: { id: "pa5-prep-success" } });
    const manual = await db.guideDraft.findUniqueOrThrow({ where: { id: "pa5-draft-approved" } });
    await assert.rejects(db.$transaction(async tx => {
      const draft = await tx.guideDraft.create({ data: { ...manual, id: "test-manual-source", noteId: prep.noteId, origin: "MANUAL" } });
      await tx.guidePreparation.create({ data: { ...prep, id: "test-manual-prep", requestId: "test-manual", draftId: draft.id } });
      throw new Error("Manual draft unexpectedly accepted");
    }), /requires an AI draft/i);
    await assert.rejects(db.guideDraft.update({ where: { id: prep.draftId }, data: { origin: "MANUAL" } }), /origin/i);
    await assert.rejects(db.guidePreparation.create({ data: { ...prep, id: "test-blank-request", requestId: "\t\n" } }), /GuidePreparation_outcome_check/);
    const timeout = await db.guidePreparation.findUniqueOrThrow({ where: { id: "pa5-prep-timeout" } });
    await assert.rejects(db.guidePreparation.create({ data: {
      ...timeout, id: "test-error-message", requestId: "test-error-message", errorMessage: "raw provider response",
    } }), /GuidePreparation_outcome_check/);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("keep preparation history and versioned Rider projections", async () => {
    const before = await snapshot();
    const where = { id: "pa5-prep-success" };
    await assert.rejects(db.guidePreparation.update({ where, data: { adapterName: "rewritten" } }), /append.only/i);
    await assert.rejects(db.guidePreparation.delete({ where }), /append.only/i);
    await assert.rejects(db.$executeRaw`TRUNCATE "GuidePreparation"`, /append.only/i);
    await assert.rejects(db.publishedGuide.delete({ where: guideKey }), /versioned/i);
    await assert.rejects(db.$executeRaw`TRUNCATE "PublishedGuide"`, /versioned/i);
    const rollback = new Error("rollback legacy delete");
    await assert.rejects(db.$transaction(async tx => {
      await tx.publishedGuide.delete({ where: { hubId_addressKey: { hubId, addressKey: "synthetic test street 1" } } });
      throw rollback;
    }), error => error === rollback);
    assert.deepEqual(await snapshot(), before);
  });

  await t.test("reject blank and over-limit stored text without rewriting notes", async () => {
    const before = await snapshot();
    const draft = await db.guideDraft.findUniqueOrThrow({ where: { id: "pa5-draft-approved" } });
    for (const data of [{ location: " \t" }, { location: "a".repeat(201) }, { addressKey: " " },
      { rawText: "\n" }, { rawText: "a".repeat(501) }]) {
      await assert.rejects(db.locationRawNote.create({ data: { ...note, id: "test-invalid-text", clientRequestId: null, ...data } }), /LocationRawNote_text_check/);
    }
    for (const data of [{ title: "\t" }, { title: "a".repeat(121) }, { guidance: " " }, { guidance: "a".repeat(1001) }]) {
      await assert.rejects(db.guideDraft.create({ data: { ...draft, id: "test-invalid-draft", ...data } }), /GuideDraft_text_check/);
    }
    const rollback = new Error("rollback text boundary");
    await assert.rejects(db.$transaction(async tx => {
      const rawText = ` ${"🚲".repeat(498)} `;
      const valid = await tx.locationRawNote.create({ data: { ...note, id: "test-valid-text", clientRequestId: null, rawText } });
      assert.equal(valid.rawText, rawText);
      throw rollback;
    }), error => error === rollback);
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
    await assert.rejects(db.guidePreparation.create({ data: { ...prep, id: "test-bad-outcome", requestId: "test-bad-outcome", outcome: "timeout" } }), /GuidePreparation_outcome_check/);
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

  await t.test("concurrent publications commit one winner without blocking the same address in another hub", async () => {
    const addressKey = `synthetic-publication-${randomUUID()}`;
    const original = await db.guideDraft.findUniqueOrThrow({ where: { id: "pa5-draft-approved" } });
    const outside = await db.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
    function rendezvous() {
      const bothReady = Promise.withResolvers();
      let ready = 0;
      return () => {
        ready += 1;
        if (ready === 2) bothReady.resolve();
        return bothReady.promise;
      };
    }

    function publish(targetHub, version, { synchronize, expected, failure } = {}) {
      return db.$transaction(async tx => {
        const suffix = `${addressKey}-${targetHub}-${version}`;
        const source = await tx.locationRawNote.create({ data: {
          ...note, id: `${suffix}-note`, hubId: targetHub, addressKey, clientRequestId: null,
        } });
        const draft = await tx.guideDraft.create({ data: {
          ...original, id: `${suffix}-draft`, hubId: targetHub, noteId: source.id,
        } });
        const decision = await tx.guideReviewDecision.create({ data: {
          hubId: targetHub, draftId: draft.id, draftRevision: draft.revision,
          reviewerId: draft.updatedById, outcome: "approved",
        } });
        if (synchronize) await synchronize();
        if (expected) {
          const updated = await tx.guidePublication.updateMany({
            where: { id: expected, supersededAt: null }, data: { supersededAt: decision.decidedAt },
          });
          if (updated.count !== 1) throw new Error("Stale current publication");
          if (failure) throw failure;
        }
        const publication = await tx.guidePublication.create({ data: {
          id: suffix, hubId: targetHub, addressKey, version, location: source.location,
          title: draft.title, guidance: draft.guidance, decisionId: decision.id, publishedAt: decision.decidedAt,
        } });
        const projection = { guidance: publication.guidance, currentPublicationId: publication.id };
        if (expected) {
          await tx.publishedGuide.update({
            where: { hubId_addressKey: { hubId: targetHub, addressKey } }, data: projection,
          });
        } else {
          await tx.publishedGuide.create({ data: { hubId: targetHub, addressKey, ...projection } });
        }
        return publication.id;
      });
    }

    const synchronize = rendezvous();
    const results = await Promise.allSettled([publish(hubId, 1, { synchronize }), publish(hubId, 2, { synchronize })]);
    const winner = results.find(result => result.status === "fulfilled");
    const loser = results.find(result => result.status === "rejected");
    assert.ok(winner && loser);
    assert.equal(loser.reason.code, "P2002");
    assert.match(loser.reason.message, /GuidePublication_one_current_per_address/);
    assert.equal(await db.locationRawNote.count({ where: { hubId, addressKey } }), 1);
    assert.equal(await db.guideDraft.count({ where: { hubId, note: { addressKey } } }), 1);
    assert.equal(await db.guideReviewDecision.count({ where: { hubId, draft: { note: { addressKey } } } }), 1);
    const otherId = await publish(outside.id, 1);
    const current = await db.guidePublication.findMany({ where: { addressKey, supersededAt: null } });
    assert.deepEqual(new Set(current.map(row => row.id)), new Set([winner.value, otherId]));
    const pointer = () => db.publishedGuide.findUniqueOrThrow({ where: { hubId_addressKey: { hubId, addressKey } } });
    assert.equal((await pointer()).currentPublicationId, winner.value);

    const before = await snapshot();
    const failure = new Error("Forced failure between supersession and projection");
    await assert.rejects(publish(hubId, 3, { expected: winner.value, failure }), error => error === failure);
    assert.deepEqual(await snapshot(), before);
    const replace = { expected: winner.value, synchronize: rendezvous() };
    const replacements = await Promise.allSettled([publish(hubId, 3, replace), publish(hubId, 4, replace)]);
    const next = replacements.find(result => result.status === "fulfilled");
    const stale = replacements.find(result => result.status === "rejected");
    assert.ok(next && stale);
    assert.match(stale.reason.message, /Stale current publication/);
    assert.equal((await pointer()).currentPublicationId, next.value);
    assert.equal(await db.guidePublication.count({ where: { hubId, addressKey, supersededAt: null } }), 1);
    assert.equal(await db.guidePublication.count({ where: { hubId, addressKey, supersededAt: { not: null } } }), 1);
    assert.equal(await db.locationRawNote.count({ where: { hubId, addressKey } }), 2);
  });
});

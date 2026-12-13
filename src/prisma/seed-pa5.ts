import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../generated/prisma/client.ts";
import { hashPassword, verifyPassword } from "../lib/auth/password.mjs";
import { assertDemoDatabaseUrl } from "./seed-demo-accounts.ts";
import type Contract from "../../docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json";

const url = process.env.DATABASE_URL ?? "";
assertDemoDatabaseUrl(url);
if (new URL(url).search) throw new Error("Use a direct loopback demo URL without connection overrides");
const password = process.env.VEYLO_PA5_DEMO_PASSWORD;
if (!password || password.length < 12) throw new Error("Set a local VEYLO_PA5_DEMO_PASSWORD of at least 12 characters");
const fixture: typeof Contract = JSON.parse(await readFile(
  new URL("../../docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json", import.meta.url), "utf8",
));
if (fixture.contractVersion !== "0.1.1") throw new Error("Review the PA5 fixture mapping before seeding");

const hubId = "hub-pa4-a";
const dispatcher = "dispatcher-pa4-a";
const author = "rider-pa4-a";
const sampleTime = new Date("2026-12-21T00:30:00Z");
const disabled = [
  { id: "pa5-admin-inactive", role: "ADMIN", hubId: null },
  { id: "pa5-rider-inactive", role: "RIDER", hubId },
] as const;

// Never reset existing rows, including workflow progress, to make a seed replay pass.
function match(row: object | null, expected: object, label: string) {
  if (!row || Object.entries(expected).some(([key, value]) => !isDeepStrictEqual(Reflect.get(row, key), value))) {
    throw new Error("PA5 missing dependency or conflicting fixture: " + label);
  }
}

async function accounts(tx: Prisma.TransactionClient, secret: string, hashes: string[]) {
  match(await tx.hub.findUnique({ where: { id: hubId } }), { code: "pa4-a" }, "operating hub");
  const other = await tx.hub.findUniqueOrThrow({ where: { code: "hub-b" } });
  const existing = [
    { where: { email: "admin@example.test" }, role: "ADMIN", hubId: null },
    { where: { id: dispatcher }, role: "DISPATCHER", hubId },
    { where: { id: author }, role: "RIDER", hubId },
    { where: { id: "rider-pa4-b" }, role: "RIDER", hubId },
    { where: { email: "rider-hub-b@example.test" }, role: "RIDER", hubId: other.id },
  ];
  for (const { where, ...identity } of existing) {
    match(await tx.user.findUnique({ where }), { ...identity, isActive: true }, "PA4 " + identity.role);
  }
  for (const [index, account] of disabled.entries()) {
    const { id } = account;
    const user = { ...account, email: id + "@example.test", name: id, isActive: false };
    const row = await tx.user.findUnique({ where: { id }, include: { accounts: true } });
    if (row) {
      match(row, user, id);
      const credential = row.accounts.find(a => a.providerId === "credential" && a.accountId === id);
      if (!credential?.password || !await verifyPassword(secret, credential.password)) {
        throw new Error("PA5 synthetic credential conflict");
      }
    } else {
      await tx.user.create({ data: { ...user, accounts: { create: {
        accountId: id, providerId: "credential", password: hashes[index],
      } } } });
    }
  }
}

async function seedGuides(tx: Prisma.TransactionClient) {
  const notes = new Map(fixture.notes.map(n => [n.id, n]));
  const title = (address: string) => address.replaceAll("-", " ");
  for (const source of notes.values()) {
    const row = { id: source.id, hubId, location: source.addressKey, addressKey: source.addressKey,
      authorId: author, rawText: source.rawText, clientRequestId: source.id, createdAt: sampleTime };
    match(await tx.locationRawNote.upsert({ where: { id: row.id }, create: row, update: {} }), row, row.id);
  }

  const draftBase = { hubId, createdById: dispatcher, updatedById: dispatcher, createdAt: sampleTime };
  for (const prep of fixture.preparations) {
    const note = notes.get(prep.noteId)!;
    const draftId = prep.draft ? "pa5-draft-" + prep.outcome : null;
    if (draftId && prep.draft) {
      const draft = { ...draftBase, id: draftId, noteId: note.id, origin: "AI", status: "UNAPPROVED",
        title: title(note.addressKey), guidance: note.rawText, facts: prep.draft.facts,
        uncertainty: prep.draft.uncertainty, revision: 1, updatedAt: sampleTime };
      match(await tx.guideDraft.upsert({ where: { id: draftId }, create: draft, update: {} }), draft, draftId);
    }
    const row = { id: prep.id, hubId, noteId: note.id, requestId: prep.id, adapterName: "pa5-contract-v0.1.1",
      mode: "fixture", outcome: prep.outcome, draftId, manualFallback: prep.expected.manualFallback,
      uncertainty: prep.draft?.uncertainty ?? [], errorMessage: draftId ? null : prep.outcome, preparedAt: sampleTime };
    match(await tx.guidePreparation.upsert({ where: { id: row.id }, create: row, update: {} }), row, row.id);
  }

  const guide = fixture.publishedGuides[0];
  const note = notes.get(guide.sourceNoteId)!;
  const event = fixture.auditEvents.find(e => e.action === "guide-publication")!;
  if (event.resourceId !== guide.id || note.addressKey !== guide.addressKey) throw new Error("Invalid publication fixture");
  const publishedAt = new Date(event.occurredAt);
  const rejected = fixture.rejectedDraft;
  const source = { ...draftBase, noteId: note.id, title: title(note.addressKey), origin: "MANUAL",
    facts: [], uncertainty: [], revision: 2 };
  const approved = { ...source, id: "pa5-draft-approved", status: "APPROVED", updatedAt: publishedAt,
    guidance: "Use the east entrance and the visitor parking area." };
  const declined = { ...source, id: rejected.draft.id, status: "REJECTED", revision: rejected.draft.revision,
    updatedAt: new Date(rejected.decision.decidedAt), guidance: "Use the east entrance." };
  for (const draft of [approved, declined]) {
    match(await tx.guideDraft.upsert({ where: { id: draft.id }, create: draft, update: {} }), draft, draft.id);
    const row = { id: "review-" + draft.id, hubId, draftId: draft.id, draftRevision: draft.revision,
      reviewerId: dispatcher, outcome: draft.status.toLowerCase(), decidedAt: draft.updatedAt,
      reason: draft.status === "REJECTED" ? rejected.decision.reason : null };
    match(await tx.guideReviewDecision.upsert({ where: { id: row.id }, create: row, update: {} }), row, row.id);
  }
  const key = { hubId, addressKey: note.addressKey };
  const publication = { ...key, id: guide.id, version: guide.version, location: note.addressKey,
    title: approved.title, guidance: approved.guidance, decisionId: "review-" + approved.id,
    publishedAt, supersededAt: null };
  match(await tx.guidePublication.upsert({ where: { id: guide.id }, create: publication, update: {} }), publication, guide.id);
  const projection = { ...key, currentPublicationId: guide.id, guidance: approved.guidance };
  match(await tx.publishedGuide.upsert({ where: { hubId_addressKey: key }, create: projection, update: {} }), projection, "guide");
  const audit = { ...event, hubId, actorId: dispatcher, resourceType: "GuidePublication", occurredAt: publishedAt,
    metadata: { guideVersion: guide.version, addressKey: note.addressKey, sourceNoteId: note.id,
      sourceDraftId: approved.id, sourceDraftRevision: approved.revision } };
  match(await tx.auditEvent.upsert({ where: { id: event.id }, create: audit, update: {} }), audit, event.id);
}

const hashes: string[] = [];
for (let i = 0; i < disabled.length; i++) hashes.push(await hashPassword(password));
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
try {
  await db.$transaction(async tx => {
    const [target] = await tx.$queryRaw<{ db: string; zone: string }[]>`SELECT current_database() AS db, current_setting('TimeZone') AS zone`;
    if (target.db !== "veylo_demo" || target.zone !== "UTC") throw new Error("Use the UTC veylo_demo database");
    await accounts(tx, password, hashes);
    await seedGuides(tx);
  }, { timeout: 15000 });
  console.log("PA5 synthetic accounts, notes, preparations, drafts, decisions, publication and audit verified.");
} finally {
  await db.$disconnect();
}

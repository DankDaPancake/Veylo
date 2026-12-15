import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type ContractFixtureNote = {
  id: string;
  hubId: string;
  addressKey: string;
  authorId: string;
  rawText: string;
};

export type ContractFixturePreparation = {
  id: string;
  noteId: string;
  outcome: "success" | "missing-fact" | "timeout";
  draft: {
    visibility: "dispatcher-review";
    facts: Array<{ field: string; sourceExcerpt: string }>;
    uncertainty: string[];
  } | null;
  expected: {
    rawNoteRetained: boolean;
    manualFallback: boolean;
    publicationChanged: boolean;
  };
};

export type ContractFixturePublishedGuide = {
  id: string;
  hubId: string;
  addressKey: string;
  sourceNoteId: string;
  version: number;
};

export type ContractFixtureRejectedDraft = {
  draft: {
    id: string;
    hubId: string;
    noteId: string;
    revision: number;
  };
  decision: {
    draftId: string;
    draftRevision: number;
    reviewerId: string;
    outcome: "rejected";
    reason: string;
    decidedAt: string;
  };
  before: {
    rawNoteId: string;
    rawText: string;
    publishedGuideId: string;
    publishedGuideVersion: number;
  };
  expected: {
    retained: {
      rawNoteId: string;
      rawText: string;
      publishedGuideId: string;
      publishedGuideVersion: number;
    };
    draftVisibility: "dispatcher-review";
  };
};

export type ContractFixtureAuditEvent = {
  id: string;
  action: string;
  actorId: string;
  hubId: string;
  resourceId: string;
  occurredAt: string;
};

export type Pa5SharedDataContract = {
  contractVersion: string;
  baselineSha: string;
  hubs: Array<{ id: string; purpose: string }>;
  users: Array<{ id: string; role: string; hubId: string | null; isActive: boolean }>;
  notes: ContractFixtureNote[];
  preparations: ContractFixturePreparation[];
  publishedGuides: ContractFixturePublishedGuide[];
  rejectedDraft: ContractFixtureRejectedDraft;
  auditEvents: ContractFixtureAuditEvent[];
};

let cachedContract: Pa5SharedDataContract | null = null;

function resolveFixturePath(): string {
  const candidates = [
    path.resolve(process.cwd(), "docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json"),
    path.resolve(process.cwd(), "../docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json"),
  ];
  try {
    candidates.push(
      fileURLToPath(new URL("../../../../docs/test/pa5-fixtures/pa5-shared-data-contract-v0.1.json", import.meta.url)),
    );
  } catch {
    // Ignore URL resolution failure under bundled runtimes.
  }

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(`Unable to locate pa5-shared-data-contract-v0.1.json in: ${candidates.join(", ")}`);
}

export function loadPa5ContractFixture(): Pa5SharedDataContract {
  if (!cachedContract) {
    const raw = readFileSync(resolveFixturePath(), "utf8");
    cachedContract = JSON.parse(raw) as Pa5SharedDataContract;
  }
  return structuredClone(cachedContract);
}

export function formatContractLocationLabel(addressKey: string): string {
  const withoutSynthetic = addressKey.replace(/^synthetic-/, "");
  return withoutSynthetic
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatFactGuidance(facts: ReadonlyArray<{ field: string; sourceExcerpt: string }>): string {
  if (!facts.length) return "";
  return facts
    .map((fact) => `${fact.field.charAt(0).toUpperCase() + fact.field.slice(1)}: ${fact.sourceExcerpt}`)
    .join(". ") + ".";
}

import "server-only";
import { OPENROUTER_CHAT_ENDPOINT } from "@/lib/ai/note-normalization/runtime-config";
import { recordAudit } from "@/lib/audit/record";
import { getPrisma } from "@/lib/db";
import { loadPa5ContractFixture } from "./adapters/contract-fixture.ts";
import { createF07NormalizationAdapter } from "./adapters/f07-normalizer.ts";
import { createFixtureNormalizationAdapter } from "./adapters/fixture-normalizer.ts";
import { createFixtureGuideRepository, type FixtureRepositoryHandle } from "./adapters/fixture-repository.ts";
import { createInMemoryGuideAuditLogger } from "./adapters/memory-audit.ts";
import { createPrismaGuideAuditLogger, createPrismaGuideRepository } from "./adapters/prisma-repository.ts";
import { resolveGuideActor } from "./auth.ts";
import { createGuideHttpHandlers, mergeAndFilterRiderGuideViews } from "./http.ts";
import { assertActiveRider, toRiderPublishedGuideView } from "./policy.ts";
import { createGuideService, type GuideService } from "./service.ts";
import type {
  GuideActor,
  GuideAuditLogger,
  GuideNormalizationAdapter,
  GuideRepository,
  RiderPublishedGuideView,
} from "./types.ts";
import { GuideError, normalizeAddressKey, validateResourceId, validateSearchQuery } from "./validation.ts";

const OPERATING_HUB_CODES = new Set(["hub-a", "pa4-a", "pa5-hub-a"]);
const PA4_GUIDE_PREFIX = "pa4-guide:";

type GuideRuntimeContainer = {
  storageMode: "prisma" | "fixture";
  repository: GuideRepository;
  fixtureHandle: FixtureRepositoryHandle | null;
  normalizer: GuideNormalizationAdapter;
  auditLogger: GuideAuditLogger;
  service: GuideService;
  checkedHubIds: Set<string>;
};

const globalForGuides = globalThis as typeof globalThis & {
  __veyloGuideRuntime?: GuideRuntimeContainer;
};

function selectStorageMode(): "prisma" | "fixture" {
  const mode = process.env.VEYLO_GUIDES_STORAGE?.trim().toLowerCase();
  return mode === "fixture" ? "fixture" : "prisma";
}

function selectNormalizationAdapter(): GuideNormalizationAdapter {
  const mode = process.env.VEYLO_F07_MODE?.trim().toLowerCase();
  if (mode === "fixture") {
    return createFixtureNormalizationAdapter({ contract: loadPa5ContractFixture() });
  }
  return createF07NormalizationAdapter({
    endpoint: process.env.VEYLO_F07_ENDPOINT?.trim() || OPENROUTER_CHAT_ENDPOINT,
    ...(process.env.OPENROUTER_API_KEY !== undefined ? { apiKey: process.env.OPENROUTER_API_KEY } : {}),
  });
}

function getRuntimeContainer(): GuideRuntimeContainer {
  const storageMode = selectStorageMode();
  if (!globalForGuides.__veyloGuideRuntime || globalForGuides.__veyloGuideRuntime.storageMode !== storageMode) {
    const normalizer = selectNormalizationAdapter();

    if (storageMode === "fixture") {
      const contract = loadPa5ContractFixture();
      const fixtureHandle = createFixtureGuideRepository({ contract, seedDefaultHub: true });
      const auditLogger = createInMemoryGuideAuditLogger({ contract, seedFromContract: true });
      const service = createGuideService({
        repository: fixtureHandle,
        normalizer,
        auditLogger,
        storageMode: "fixture",
      });

      globalForGuides.__veyloGuideRuntime = {
        storageMode: "fixture",
        repository: fixtureHandle,
        fixtureHandle,
        normalizer,
        auditLogger,
        service,
        checkedHubIds: new Set(["pa5-hub-a"]),
      };
    } else {
      const prisma = getPrisma();
      const repository = createPrismaGuideRepository({
        prisma,
        writePublicationAudit: async (tx, actorId, event) => {
          await recordAudit(tx, actorId, event);
        },
      });
      const auditLogger = createPrismaGuideAuditLogger(prisma);
      const service = createGuideService({
        repository,
        normalizer,
        auditLogger,
        storageMode: "prisma",
      });

      globalForGuides.__veyloGuideRuntime = {
        storageMode: "prisma",
        repository,
        fixtureHandle: null,
        normalizer,
        auditLogger,
        service,
        checkedHubIds: new Set(),
      };
    }
  }
  return globalForGuides.__veyloGuideRuntime;
}

export async function ensureOperatingHubSeeded(hubId: string | null | undefined): Promise<void> {
  if (!hubId) return;
  const runtime = getRuntimeContainer();
  if (runtime.storageMode === "prisma" || !runtime.fixtureHandle) {
    return;
  }
  if (runtime.checkedHubIds.has(hubId) || runtime.fixtureHandle.hasHubSeeded(hubId)) {
    runtime.checkedHubIds.add(hubId);
    return;
  }
  try {
    const hub = await getPrisma().hub.findUnique({
      where: { id: hubId },
      select: { code: true },
    });
    runtime.checkedHubIds.add(hubId);
    if (hub && OPERATING_HUB_CODES.has(hub.code.toLowerCase())) {
      runtime.fixtureHandle.seedOperatingHub(hubId);
    }
  } catch {
    // Allow fixture/in-memory mode to remain functional even if DB lookup is unavailable.
  }
}

function legacyGuideId(addressKey: string): string {
  return `${PA4_GUIDE_PREFIX}${Buffer.from(addressKey, "utf8").toString("base64url")}`;
}

function decodeLegacyAddressKey(guideId: string): string | null {
  if (!guideId.startsWith(PA4_GUIDE_PREFIX)) return null;
  const token = guideId.slice(PA4_GUIDE_PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    if (!decoded || decoded.includes("\u0000")) return null;
    if (Buffer.from(decoded, "utf8").toString("base64url") !== token) return null;
    return decoded;
  } catch {
    return null;
  }
}

function formatLocationLabel(addressKey: string): string {
  return addressKey
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function legacyRowToRiderView(row: { hubId: string; addressKey: string; guidance: string }): RiderPublishedGuideView {
  const label = formatLocationLabel(row.addressKey);
  return {
    id: legacyGuideId(row.addressKey),
    hubId: row.hubId,
    addressKey: row.addressKey,
    location: label,
    title: `${label} Access Guide`,
    guidance: row.guidance,
    version: 1,
    publishedAt: "2026-11-30T00:00:00.000Z",
    superseded: false,
    supersededFromVersion: null,
  };
}

export async function listLegacyGuidesForHub(hubId: string, query: string): Promise<RiderPublishedGuideView[]> {
  try {
    const rows = await getPrisma().publishedGuide.findMany({
      where: { hubId },
      select: { hubId: true, addressKey: true, guidance: true },
      orderBy: { addressKey: "asc" },
    });
    const needle = validateSearchQuery(query).toLowerCase();
    return rows
      .filter((row) => {
        if (!needle) return true;
        return row.addressKey.toLowerCase().includes(needle) || row.guidance.toLowerCase().includes(needle);
      })
      .map(legacyRowToRiderView);
  } catch {
    return [];
  }
}

export async function findLegacyGuideForHub(hubId: string, guideId: string): Promise<RiderPublishedGuideView | null> {
  const addressKey = decodeLegacyAddressKey(guideId);
  if (!addressKey) return null;

  const runtime = getRuntimeContainer();
  try {
    const row = await getPrisma().publishedGuide.findUnique({
      where: { hubId_addressKey: { hubId, addressKey } },
      select: { hubId: true, addressKey: true, guidance: true },
    });
    if (!row) return null;

    const f06Current = await runtime.repository.findCurrentPublishedGuideByAddress(hubId, normalizeAddressKey(addressKey));
    if (f06Current) {
      return toRiderPublishedGuideView(f06Current, 1);
    }
    return legacyRowToRiderView(row);
  } catch {
    return null;
  }
}

export async function getPhase1GuideService(): Promise<GuideService> {
  return getRuntimeContainer().service;
}

export function getPhase1GuideHttpHandlers() {
  const runtime = getRuntimeContainer();
  return createGuideHttpHandlers({
    resolveActor: async (requestHeaders) => {
      const actor = await resolveGuideActor(requestHeaders);
      if (runtime.storageMode === "fixture" && actor?.isActive && actor.hubId) {
        await ensureOperatingHubSeeded(actor.hubId);
      }
      return actor;
    },
    service: runtime.service,
    ...(runtime.storageMode === "fixture"
      ? {
          listLegacyGuides: listLegacyGuidesForHub,
          findLegacyGuideById: findLegacyGuideForHub,
        }
      : {}),
  });
}

export async function readMergedRiderGuides(actor: GuideActor | null, rawQuery = ""): Promise<RiderPublishedGuideView[]> {
  const rider = assertActiveRider(actor);
  const query = validateSearchQuery(rawQuery);
  const runtime = getRuntimeContainer();
  if (runtime.storageMode === "prisma") {
    return runtime.service.searchPublishedGuides(rider, query);
  }

  await ensureOperatingHubSeeded(rider.hubId);
  const [primaryAll, legacyAll] = await Promise.all([
    runtime.service.searchPublishedGuides(rider, ""),
    listLegacyGuidesForHub(rider.hubId, ""),
  ]);
  return mergeAndFilterRiderGuideViews(primaryAll, legacyAll, query);
}

export async function readMergedRiderGuideById(actor: GuideActor | null, rawGuideId: string): Promise<RiderPublishedGuideView> {
  const rider = assertActiveRider(actor);
  const guideId = validateResourceId(rawGuideId, "guideId");
  const runtime = getRuntimeContainer();
  if (runtime.storageMode === "prisma") {
    return runtime.service.getPublishedGuide(rider, guideId);
  }

  await ensureOperatingHubSeeded(rider.hubId);
  try {
    return await runtime.service.getPublishedGuide(rider, guideId);
  } catch (error) {
    if (error instanceof GuideError && error.status === 404) {
      const legacy = await findLegacyGuideForHub(rider.hubId, guideId);
      if (legacy) return legacy;
    }
    throw error;
  }
}

export async function readMergedStopPreview(
  actor: GuideActor | null,
  rawAddress: string,
): Promise<RiderPublishedGuideView | null> {
  const rider = assertActiveRider(actor);
  const runtime = getRuntimeContainer();
  if (runtime.storageMode === "prisma") {
    return runtime.service.getStopGuidePreview(rider, rawAddress);
  }

  await ensureOperatingHubSeeded(rider.hubId);
  const fromService = await runtime.service.getStopGuidePreview(rider, rawAddress);
  if (fromService) return fromService;

  const exactLower = rawAddress.trim().toLowerCase();
  const normalized = normalizeAddressKey(rawAddress);
  const keys = exactLower === normalized ? [normalized] : [exactLower, normalized];
  try {
    for (const key of keys) {
      if (!key) continue;
      const row = await getPrisma().publishedGuide.findUnique({
        where: { hubId_addressKey: { hubId: rider.hubId, addressKey: key } },
        select: { hubId: true, addressKey: true, guidance: true },
      });
      if (row) return legacyRowToRiderView(row);
    }
  } catch {
    return null;
  }
  return null;
}

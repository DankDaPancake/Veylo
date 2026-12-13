import type {
  ActiveDispatcherActor,
  ActiveRiderActor,
  GuideActor,
  PublishedLocationGuide,
  RiderPublishedGuideView,
} from "./types.ts";
import { GuideError } from "./validation.ts";

export function assertActiveRider(actor: GuideActor | null): ActiveRiderActor {
  if (!actor) {
    throw new GuideError(401, "UNAUTHENTICATED");
  }
  if (!actor.isActive || actor.role !== "RIDER" || !actor.hubId) {
    throw new GuideError(403, "FORBIDDEN");
  }
  return {
    userId: actor.userId,
    name: actor.name ?? null,
    role: "RIDER",
    hubId: actor.hubId,
    isActive: true,
  };
}

export function assertActiveDispatcher(actor: GuideActor | null): ActiveDispatcherActor {
  if (!actor) {
    throw new GuideError(401, "UNAUTHENTICATED");
  }
  // Administrator does NOT inherit Dispatcher permissions (FR-01-2, PA5-T04 boundary).
  if (!actor.isActive || actor.role !== "DISPATCHER" || !actor.hubId) {
    throw new GuideError(403, "FORBIDDEN");
  }
  return {
    userId: actor.userId,
    name: actor.name ?? null,
    role: "DISPATCHER",
    hubId: actor.hubId,
    isActive: true,
  };
}

export function canRiderReadGuide(
  actor: GuideActor | null,
  target: { hubId: string; publication: "published" | "draft" | "rejected" | "superseded" },
): boolean {
  if (!actor || !actor.isActive || actor.role !== "RIDER" || !actor.hubId) {
    return false;
  }
  if (actor.hubId !== target.hubId) {
    return false;
  }
  return target.publication === "published";
}

export function toRiderPublishedGuideView(
  guide: PublishedLocationGuide,
  supersededFromVersion: number | null = null,
): RiderPublishedGuideView {
  return {
    id: guide.id,
    hubId: guide.hubId,
    addressKey: guide.addressKey,
    location: guide.location,
    title: guide.title,
    guidance: guide.guidance,
    version: guide.version,
    publishedAt: guide.publishedAt,
    superseded: supersededFromVersion !== null,
    supersededFromVersion,
  };
}

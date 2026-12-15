export type PendingLocationNote = {
  location: string;
  rawText: string;
  clientRequestId: string;
  sourceGuideId: string | null;
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const STORAGE_PREFIX = "veylo:pending-location-note:v1:";

export function pendingNoteStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${encodeURIComponent(userId.trim())}`;
}

export function savePendingNote(
  storage: StorageLike | null | undefined,
  userId: string,
  draft: PendingLocationNote,
): void {
  if (!storage || !userId.trim()) return;
  try {
    storage.setItem(pendingNoteStorageKey(userId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota or private browsing errors cleanly.
  }
}

export function restorePendingNote(
  storage: StorageLike | null | undefined,
  userId: string,
): PendingLocationNote | null {
  if (!storage || !userId.trim()) return null;
  try {
    const raw = storage.getItem(pendingNoteStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.location !== "string" ||
      typeof record.rawText !== "string" ||
      typeof record.clientRequestId !== "string" ||
      !record.clientRequestId.trim()
    ) {
      return null;
    }
    const sourceGuideId =
      typeof record.sourceGuideId === "string" && record.sourceGuideId.trim()
        ? record.sourceGuideId.trim()
        : null;
    return {
      location: record.location,
      rawText: record.rawText,
      clientRequestId: record.clientRequestId,
      sourceGuideId,
    };
  } catch {
    return null;
  }
}

export function clearPendingNote(storage: StorageLike | null | undefined, userId: string): void {
  if (!storage || !userId.trim()) return;
  try {
    storage.removeItem(pendingNoteStorageKey(userId));
  } catch {
    // Ignore storage removal errors cleanly.
  }
}

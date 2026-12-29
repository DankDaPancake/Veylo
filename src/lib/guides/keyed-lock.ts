export function makePreparationLockKey(hubId: string, noteId: string, requestId: string): string {
  return `${hubId.length}:${hubId}:${noteId.length}:${noteId}:${requestId}`;
}

/**
 * Serializes async operations per key using promise-chain tails without holding
 * database transactions open across external I/O or poisoning subsequent callers on error.
 */
export function createKeyedLock() {
  const tails = new Map<string, Promise<void>>();

  return async function runLocked<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = tails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const nextTail = previous.then(() => current);
    tails.set(key, nextTail);

    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (tails.get(key) === nextTail) {
        tails.delete(key);
      }
    }
  };
}

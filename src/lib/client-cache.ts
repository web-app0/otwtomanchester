/**
 * Client-Side In-Memory Cache untuk perpindahan menu instan (0 detik)
 * disertai invalidasi otomatis setiap kali ada mutasi data.
 */

interface CacheEntry<T> {
  data: T;
  storedAt: number;
}

const memoryStore = new Map<string, CacheEntry<unknown>>();

export function getCachedValue<T>(key: string): T | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  return entry.data as T;
}

export function setCachedValue<T>(key: string, data: T): void {
  memoryStore.set(key, {
    data,
    storedAt: Date.now(),
  });
}

export function invalidateCachePrefix(prefix: string): void {
  const keys = Array.from(memoryStore.keys());
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      memoryStore.delete(key);
    }
  }
}

export function clearAllCache(): void {
  memoryStore.clear();
}

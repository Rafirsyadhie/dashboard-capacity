/** Tiny in-process TTL cache for read-heavy aggregate queries. */
const store = new Map<string, { expires: number; value: unknown }>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as T;
  const value = await load();
  store.set(key, { expires: Date.now() + ttlMs, value });
  return value;
}

/** Drop every cached aggregate (called after any data change). */
export function invalidateCache(prefix?: string) {
  if (!prefix) return store.clear();
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}

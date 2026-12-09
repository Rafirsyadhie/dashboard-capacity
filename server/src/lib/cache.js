/** Tiny in-process TTL cache for read-heavy aggregate queries. */
const store = new Map();

export async function cached(key, ttlMs, load) {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await load();
  // Filter options are cached per filter combination, so expired entries are swept now and then.
  if (store.size > 500) {
    const now = Date.now();
    for (const [k, v] of store) if (v.expires <= now) store.delete(k);
  }
  store.set(key, { expires: Date.now() + ttlMs, value });
  return value;
}

/** Drop every cached aggregate (called after any data change). */
export function invalidateCache(prefix) {
  if (!prefix) return store.clear();
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}

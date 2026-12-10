/** A short-lived per-server-instance memo of who a LINE user is, to skip one database round trip per request. */
export function createActorCache<T>(ttlMs: number, now: () => number = Date.now) {
  const entries = new Map<string, { value: T; expires: number }>();
  return {
    get(key: string): T | undefined {
      const hit = entries.get(key);
      if (!hit) return undefined;
      if (hit.expires < now()) { entries.delete(key); return undefined; }
      return hit.value;
    },
    set(key: string, value: T) {
      if (entries.size > 500) entries.clear();
      entries.set(key, { value, expires: now() + ttlMs });
    },
    clear: () => entries.clear(),
  };
}

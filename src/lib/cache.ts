type Entry = { value: unknown; expires: number };

const store = globalThis as unknown as { campusCache?: Map<string, Entry> };

function map() {
  store.campusCache ??= new Map();
  return store.campusCache;
}

export function cacheGet<T>(key: string): T | null {
  const hit = map().get(key);
  if (!hit || hit.expires < Date.now()) {
    map().delete(key);
    return null;
  }
  return hit.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs: number) {
  map().set(key, { value, expires: Date.now() + ttlMs });
}

export function cacheInvalidate(prefix: string) {
  for (const key of map().keys()) {
    if (key.startsWith(prefix)) map().delete(key);
  }
}

export const PUBLIC_CACHE = "public, s-maxage=30, stale-while-revalidate=120";
export const SHARE_CACHE = "public, s-maxage=60, stale-while-revalidate=300";

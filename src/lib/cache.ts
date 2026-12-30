type Entry = { value: unknown; expires: number };
type JsonEntry = { body: Buffer; expires: number; cacheControl: string };

const store = globalThis as unknown as { campusCache?: Map<string, Entry>; campusJson?: Map<string, JsonEntry> };

function map() {
  store.campusCache ??= new Map();
  return store.campusCache;
}

function jsonMap() {
  store.campusJson ??= new Map();
  return store.campusJson;
}

export function requestCacheKey(request: Request) {
  const url = new URL(request.url);
  return `${url.pathname}${url.search}`;
}

export function rememberJson(request: Request, value: unknown, ttlMs: number, cacheControl = PUBLIC_CACHE) {
  jsonMap().set(requestCacheKey(request), {
    body: Buffer.from(JSON.stringify(value)),
    expires: Date.now() + ttlMs,
    cacheControl,
  });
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
  const jsonPrefix = prefix.startsWith("events:")
    ? "/api/events"
    : prefix.startsWith("feed:")
      ? "/api/feed"
      : prefix.startsWith("chat:")
        ? "/api/chat"
        : "";
  if (!jsonPrefix) return;
  for (const key of jsonMap().keys()) {
    if (key.startsWith(jsonPrefix)) jsonMap().delete(key);
  }
}

export const PUBLIC_CACHE = "public, s-maxage=30, stale-while-revalidate=120";
export const SHARE_CACHE = "public, s-maxage=60, stale-while-revalidate=300";

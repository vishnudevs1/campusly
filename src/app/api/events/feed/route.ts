import { NextResponse } from "next/server";
import { cacheGet, cacheSet, PUBLIC_CACHE, rememberJson } from "@/lib/cache";
import { DEFAULT_COLLEGE_ID } from "@/lib/college";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sqlAs } from "@/lib/db";

const inflight = globalThis as unknown as { eventsFeedLoad?: Map<string, Promise<unknown>> };

function loads() {
  inflight.eventsFeedLoad ??= new Map();
  return inflight.eventsFeedLoad;
}

async function loadFeed(college: string, cursorAt: string | null, cursorId: string, limit: number) {
  const rows = await sqlAs<{ id: string; title: string; starts_at: string; going: number; place: string }>(
    null,
    `select id, title, starts_at, going, place
     from events
     where college_id = $1
       and approval_status = 'approved' and deleted_at is null and hidden = false
       and ($2::timestamptz is null or (starts_at, id) > ($2::timestamptz, $3))
     order by starts_at asc, id asc
     limit $4`,
    [college, cursorAt, cursorId, limit],
  );
  const last = rows[rows.length - 1];
  return {
    items: rows,
    next: rows.length === limit && last ? encodeCursor(cursorStamp(last.starts_at), last.id) : null,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const college = url.searchParams.get("college") || DEFAULT_COLLEGE_ID;
  const limit = pageLimit(url.searchParams.get("limit"), 20);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const key = `events:${college}:${cursor?.id ?? "start"}:${limit}`;
  const cached = cacheGet<unknown>(key);
  if (cached) {
    rememberJson(request, cached, 120_000);
    return NextResponse.json(cached, { headers: { "cache-control": PUBLIC_CACHE } });
  }
  const pending = loads().get(key) ?? loadFeed(college, cursor?.at ?? null, cursor?.id ?? "", limit);
  loads().set(key, pending);
  try {
    const body = await pending;
    cacheSet(key, body, 120_000);
    rememberJson(request, body, 120_000);
    return NextResponse.json(body, { headers: { "cache-control": PUBLIC_CACHE } });
  } finally {
    loads().delete(key);
  }
}

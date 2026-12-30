import { NextResponse } from "next/server";
import { cacheGet, cacheSet, PUBLIC_CACHE, rememberJson } from "@/lib/cache";
import { DEFAULT_COLLEGE_ID } from "@/lib/college";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sqlAs } from "@/lib/db";

const inflight = globalThis as unknown as { feedLoad?: Map<string, Promise<unknown>> };

function loads() {
  inflight.feedLoad ??= new Map();
  return inflight.feedLoad;
}

async function loadFeed(college: string, cursorAt: string | null, cursorId: string, limit: number) {
  const rows = await sqlAs<{ id: string; title: string; created_at: string; author: string; likes: number; saves: number }>(
    null,
    `select n.id, n.title, n.created_at, n.likes, n.saves, u.name as author
     from notes n join users u on u.id = n.author_id
     where n.college_id = $1
       and n.visibility = 'everyone'
       and n.deleted_at is null
       and n.hidden = false
       and ($2::timestamptz is null or (n.created_at, n.id) < ($2::timestamptz, $3))
     order by n.created_at desc, n.id desc
     limit $4`,
    [college, cursorAt, cursorId, limit],
  );
  const last = rows[rows.length - 1];
  return {
    items: rows,
    next: rows.length === limit && last ? encodeCursor(cursorStamp(last.created_at), last.id) : null,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const college = url.searchParams.get("college") || DEFAULT_COLLEGE_ID;
  const limit = pageLimit(url.searchParams.get("limit"), 20);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const key = `feed:${college}:${cursor?.id ?? "start"}:${limit}`;
  const cached = cacheGet<unknown>(key);
  if (cached) {
    rememberJson(request, cached, 15_000);
    return NextResponse.json(cached, { headers: { "cache-control": PUBLIC_CACHE } });
  }
  const pending = loads().get(key) ?? loadFeed(college, cursor?.at ?? null, cursor?.id ?? "", limit);
  loads().set(key, pending);
  try {
    const body = await pending;
    cacheSet(key, body, 15_000);
    rememberJson(request, body, 15_000);
    return NextResponse.json(body, { headers: { "cache-control": PUBLIC_CACHE } });
  } finally {
    loads().delete(key);
  }
}

import { NextResponse } from "next/server";
import { cacheGet, cacheSet, PUBLIC_CACHE } from "@/lib/cache";
import { DEFAULT_COLLEGE_ID } from "@/lib/college";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const college = url.searchParams.get("college") || DEFAULT_COLLEGE_ID;
  const limit = pageLimit(url.searchParams.get("limit"), 20);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const key = `events:${college}:${cursor?.id ?? "start"}:${limit}`;
  const cached = cacheGet<unknown>(key);
  if (cached) return NextResponse.json(cached, { headers: { "cache-control": PUBLIC_CACHE } });
  const rows = await sql<{ id: string; title: string; starts_at: string; going: number; place: string }>(
    `select id, title, starts_at, going, place
     from events
     where college_id = $1
       and ($2::timestamptz is null or (starts_at, id) > ($2::timestamptz, $3))
     order by starts_at asc, id asc
     limit $4`,
    [college, cursor?.at ?? null, cursor?.id ?? "", limit],
  );
  const last = rows[rows.length - 1];
  const body = {
    items: rows,
    next: rows.length === limit && last ? encodeCursor(cursorStamp(last.starts_at), last.id) : null,
  };
  cacheSet(key, body, 15_000);
  return NextResponse.json(body, { headers: { "cache-control": PUBLIC_CACHE } });
}

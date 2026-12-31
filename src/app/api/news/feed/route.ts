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
  const key = `news:${college}:${cursor?.id ?? "start"}:${limit}`;
  const cached = cacheGet<unknown>(key);
  if (cached) return NextResponse.json(cached, { headers: { "cache-control": PUBLIC_CACHE } });
  const rows = await sql<{ id: string; title: string; created_at: string; source: string }>(
    `select id, title, created_at, source from news
     where college_id = $1
       and approval_status = 'approved' and deleted_at is null and hidden = false
       and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3))
     order by created_at desc, id desc
     limit $4`,
    [college, cursor?.at ?? null, cursor?.id ?? "", limit],
  );
  const last = rows[rows.length - 1];
  const body = { items: rows, next: rows.length === limit && last ? encodeCursor(cursorStamp(last.created_at), last.id) : null };
  cacheSet(key, body, 15_000);
  return NextResponse.json(body, { headers: { "cache-control": PUBLIC_CACHE } });
}

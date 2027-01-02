import { NextResponse } from "next/server";
import { decodeCursor, pageLimit } from "@/lib/cursor";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const limit = pageLimit(url.searchParams.get("limit"), 8, 20);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  if (!q) return NextResponse.json({ notes: [], snippets: [], events: [], next: null });
  const query = `%${q}%`;
  const [notes, snippets, events] = await Promise.all([
    // public_search holds only rows that are already visible to everyone, which
    // is why the substring match can use its trigram index here.
    sql<{ id: string; title: string; created_at: string }>(
      `select id, title, created_at from public_search
       where kind = 'note' and (title ilike $1 or body ilike $1)
         and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3))
       order by created_at desc, id desc limit $4`,
      [query, cursor?.at ?? null, cursor?.id ?? "", limit],
    ),
    sql(
      `select id, title, language from public_search
       where kind = 'snippet' and (title ilike $1 or body ilike $1)
       order by created_at desc, id desc limit $2`,
      [query, limit],
    ),
    sql(
      `select id, title, place from public_search
       where kind = 'event' and title ilike $1
       order by starts_at asc, id asc limit $2`,
      [query, limit],
    ),
  ]);
  return NextResponse.json({ notes, snippets, events, next: null });
}

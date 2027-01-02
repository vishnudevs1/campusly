import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cursorStamp, decodeCursor, encodeCursor, pageLimit } from "@/lib/cursor";
import { sql } from "@/lib/db";

export async function GET(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const url = new URL(request.url);
  const limit = pageLimit(url.searchParams.get("limit"), 20);
  const cursor = decodeCursor(url.searchParams.get("cursor"));
  const items = await sql<{ id: string; text: string; created_at: string; unread: boolean }>(
    `select id, text, href, created_at, unread, group_label, kind from activity
     where user_id = $1
       and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3))
     order by created_at desc, id desc
     limit $4`,
    [user.id, cursor?.at ?? null, cursor?.id ?? "", limit],
  );
  const last = items[items.length - 1];
  return NextResponse.json({
    items,
    next: items.length === limit && last ? encodeCursor(cursorStamp(last.created_at), last.id) : null,
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "readAll") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  await sql("update activity set unread = false where user_id = $1 and unread = true", [user.id]);
  return NextResponse.json({ ok: true });
}

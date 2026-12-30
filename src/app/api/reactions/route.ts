import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { canReadConversation } from "@/lib/conversation-access";
import { sql } from "@/lib/db";
import { rateLimit, tooMany } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`react:${user.id}`, 60, 60))) return tooMany();
  const college = collegeIdOf(user as { college_id?: string });
  const body = (await request.json()) as {
    messageId?: string;
    emoji?: string;
    noteId?: string;
    snippetId?: string;
    action?: string;
  };
  if (body.messageId && body.emoji) {
    const room = await sql<{ conversation_id: string }>("select conversation_id from messages where id = $1", [body.messageId]);
    if (!room[0] || !(await canReadConversation(room[0].conversation_id, user))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await sql(
      `insert into reactions (message_id, user_id, emoji, college_id) values ($1, $2, $3, $4) on conflict do nothing`,
      [body.messageId, user.id, body.emoji, college],
    );
    cacheInvalidate(`chat:${room[0].conversation_id}:`);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "save" && body.noteId) {
    await sql(
      `with ins as (
         insert into note_saves (note_id, user_id, college_id) values ($1, $2, $3)
         on conflict do nothing returning note_id
       )
       update notes set saves = saves + 1 where id in (select note_id from ins)`,
      [body.noteId, user.id, college],
    );
    cacheInvalidate("feed:");
    return NextResponse.json({ ok: true });
  }
  if (body.action === "like" && body.noteId) {
    await sql(
      `with ins as (
         insert into note_likes (note_id, user_id, college_id) values ($1, $2, $3)
         on conflict do nothing returning note_id
       )
       update notes set likes = likes + 1 where id in (select note_id from ins)`,
      [body.noteId, user.id, college],
    );
    cacheInvalidate("feed:");
    return NextResponse.json({ ok: true });
  }
  if (body.action === "star" && body.snippetId) {
    await sql(
      `with ins as (
         insert into snippet_stars (snippet_id, user_id, college_id) values ($1, $2, $3)
         on conflict do nothing returning snippet_id
       )
       update snippets set stars = stars + 1 where id in (select snippet_id from ins)`,
      [body.snippetId, user.id, college],
    );
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

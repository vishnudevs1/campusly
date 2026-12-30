import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { canReadConversation } from "@/lib/conversation-access";
import { sql } from "@/lib/db";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as { userId?: string; theme?: string; conversationId?: string };
  if (body.conversationId && body.theme) {
    if (!(await canReadConversation(body.conversationId, user))) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await sql("update conversations set theme = $2 where id = $1", [body.conversationId, body.theme]);
    return NextResponse.json({ ok: true });
  }
  if (!body.userId) return NextResponse.json({ error: "user required" }, { status: 400 });
  const existing = await sql<{ id: string }>(
    `select c.id from conversations c
     join conversation_members a on a.conversation_id = c.id and a.user_id = $1
     join conversation_members b on b.conversation_id = c.id and b.user_id = $2
     where c.kind = 'dm'`,
    [user.id, body.userId],
  );
  if (existing[0]) return NextResponse.json({ id: existing[0].id });
  const other = await sql<{ name: string }>("select name from users where id = $1", [body.userId]);
  const id = `dm-${crypto.randomUUID()}`;
  await sql(`insert into conversations (id, kind, title) values ($1, 'dm', $2)`, [
    id,
    other[0]?.name ?? "Direct message",
  ]);
  await sql(`insert into conversation_members (conversation_id, user_id) values ($1, $2), ($1, $3)`, [
    id,
    user.id,
    body.userId,
  ]);
  return NextResponse.json({ id });
}

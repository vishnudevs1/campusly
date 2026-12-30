import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { canReadConversation } from "@/lib/conversation-access";
import { sql } from "@/lib/db";
import { publish } from "@/lib/live";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { rateLimit, tooMany } = await import("@/lib/rate-limit");
  if (!(await rateLimit(`typing:${user.id}`, 20, 10))) return tooMany();
  const { id } = await context.params;
  if (!(await canReadConversation(id, user))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await sql(
    `insert into typing (conversation_id, user_id, until)
     values ($1, $2, now() + interval '4 seconds')
     on conflict (conversation_id, user_id) do update set until = excluded.until`,
    [id, user.id],
  );
  cacheInvalidate(`chat:${id}:`);
  publish(id, { type: "typing" });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { collegeIdOf } from "@/lib/college";
import { canReadConversation } from "@/lib/conversation-access";
import { sqlAs } from "@/lib/db";
import { publish } from "@/lib/live";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  if (!(await canReadConversation(id, user))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const college = collegeIdOf(user as { college_id?: string });
  await sqlAs(
    { id: user.id, role: user.role || "student" },
    `insert into conversation_members (conversation_id, user_id, last_read_at, college_id)
     values ($1, $2, now(), $3)
     on conflict (conversation_id, user_id) do update set last_read_at = now()`,
    [id, user.id, college],
  );
  cacheInvalidate(`chat:${id}:`);
  publish(id, { type: "read", userId: user.id });
  return NextResponse.json({ ok: true });
}

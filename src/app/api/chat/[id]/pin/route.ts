import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { publish } from "@/lib/live";
import { canReadConversation } from "@/lib/conversation-access";
import { MessagePins } from "@/lib/message-pins";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  if (!(await canReadConversation(id, user))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const payload = (await request.json()) as { messageId?: string; pinned?: boolean };
  if (!payload.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });
  const result = await MessagePins.set(user, payload.messageId, payload.pinned !== false);
  if (!result.ok) {
    return NextResponse.json({ error: result.status === 403 ? "Forbidden" : "Not found" }, { status: result.status });
  }
  if (result.conversationId !== id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  cacheInvalidate(`chat:${id}:`);
  publish(id, { type: "pin", id: payload.messageId });
  return NextResponse.json({ ok: true });
}

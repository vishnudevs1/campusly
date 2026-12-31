import { NextResponse } from "next/server";
import { z } from "zod";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { publish } from "@/lib/live";
import { QaBoard } from "@/lib/qa-board";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { getSessionUser } from "@/lib/session";

const postSchema = z.object({
  action: z.enum(["ask", "answer", "verify"]),
  noteId: z.string().min(1).optional(),
  body: z.string().optional(),
  parentId: z.string().optional(),
  messageId: z.string().optional(),
  duplicateOf: z.string().nullable().optional(),
});

export async function GET(request: Request) {
  const user = await getSessionUser();
  const url = new URL(request.url);
  const noteId = url.searchParams.get("noteId")?.trim() || "";
  if (!noteId) return NextResponse.json({ error: "noteId required" }, { status: 400 });
  const similar = url.searchParams.get("similar")?.trim() || "";
  if (similar) {
    if (!(await QaBoard.canRead(noteId, user))) {
      return NextResponse.json({ error: user ? "Forbidden" : "Sign in required" }, { status: user ? 403 : 401 });
    }
    return NextResponse.json({ duplicates: await QaBoard.similar(noteId, similar, user) });
  }
  const listed = await QaBoard.list(noteId, user);
  if (!listed) {
    return NextResponse.json({ error: user ? "Forbidden" : "Sign in required" }, { status: user ? 403 : 401 });
  }
  return NextResponse.json({
    ...listed,
    canVerify: QaBoard.canVerify(user),
    canPost: Boolean(user),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`qa:${user.id}`, 30, 60))) return tooMany();
  if (!(await rateLimit(`qa-ip:${clientIp(request)}`, 80, 60))) return tooMany();
  const parsed = postSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  const payload = parsed.data;

  if (payload.action === "ask") {
    if (!payload.noteId) return NextResponse.json({ error: "noteId required" }, { status: 400 });
    const result = await QaBoard.ask(payload.noteId, user, payload.body ?? "", payload.duplicateOf);
    if (!result.ok) {
      return NextResponse.json(
        { error: result.status === 403 ? "Forbidden" : "reason" in result ? result.reason : "Could not post" },
        { status: result.status },
      );
    }
    cacheInvalidate(`chat:${result.conversationId}:`);
    publish(result.conversationId, { type: "qa", id: result.id });
    return NextResponse.json(result);
  }

  if (payload.action === "answer") {
    if (!payload.noteId || !payload.parentId) {
      return NextResponse.json({ error: "noteId and parentId required" }, { status: 400 });
    }
    const result = await QaBoard.answer(payload.noteId, user, payload.parentId, payload.body ?? "");
    if (!result.ok) {
      return NextResponse.json(
        { error: result.status === 403 ? "Forbidden" : "reason" in result ? result.reason : "Could not post" },
        { status: result.status },
      );
    }
    cacheInvalidate(`chat:${result.conversationId}:`);
    publish(result.conversationId, { type: "qa", id: result.id });
    return NextResponse.json(result);
  }

  if (!payload.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });
  const result = await QaBoard.verify(user, payload.messageId);
  if (!result.ok) return NextResponse.json({ error: result.status === 403 ? "Forbidden" : "Not found" }, { status: result.status });
  cacheInvalidate(`chat:${result.conversationId}:`);
  publish(result.conversationId, { type: "qa", id: payload.messageId });
  return NextResponse.json({ ok: true });
}

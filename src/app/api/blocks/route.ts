import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { UserBlocks } from "@/lib/user-blocks";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const payload = (await request.json()) as { userId?: string; action?: string };
  if (!payload.userId) return NextResponse.json({ error: "userId required" }, { status: 400 });
  if (payload.action === "unblock") {
    await UserBlocks.unblock(user.id, payload.userId);
    return NextResponse.json({ ok: true });
  }
  const result = await UserBlocks.block(user.id, payload.userId);
  if (!result.ok) return NextResponse.json({ error: "Cannot block that user" }, { status: result.status });
  return NextResponse.json({ ok: true });
}

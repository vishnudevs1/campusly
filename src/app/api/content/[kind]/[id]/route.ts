import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { cacheInvalidate } from "@/lib/cache";
import { editContent, restoreContent, softDeleteContent } from "@/lib/moderation";

export async function PATCH(request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { kind, id } = await context.params;
  const body = (await request.json()) as {
    title?: string;
    body?: string;
    code?: string;
    description?: string;
  };
  const result = await editContent(user, kind, id, body);
  if (!result.ok) return NextResponse.json({ error: result.status === 403 ? "Forbidden" : "Not found" }, { status: result.status });
  cacheInvalidate("feed:");
  return NextResponse.json({ ok: true, edited: true });
}

export async function DELETE(request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { kind, id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { reason?: string };
  const reason = (body.reason ?? "").trim() || (user.role === "admin" ? "" : "owner delete");
  if (user.role === "admin" && !reason) {
    return NextResponse.json({ error: "Reason required" }, { status: 400 });
  }
  const result = await softDeleteContent(user, kind, id, reason || "owner delete");
  if (!result.ok) return NextResponse.json({ error: result.status === 403 ? "Forbidden" : "Not found" }, { status: result.status });
  cacheInvalidate("feed:");
  return NextResponse.json({ ok: true, undoMs: result.undoMs });
}

export async function POST(request: Request, context: { params: Promise<{ kind: string; id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { kind, id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "restore") return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  const result = await restoreContent(user, kind, id);
  if (!result.ok) return NextResponse.json({ error: result.status === 403 ? "Forbidden" : "Not found" }, { status: result.status });
  cacheInvalidate("feed:");
  return NextResponse.json({ ok: true });
}

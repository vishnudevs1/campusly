import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sqlAs } from "@/lib/db";
import { cancelLibraryAlerts } from "@/lib/library";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const item = (
    await sqlAs<{ id: string; user_id: string }>(
      { id: "system", role: "admin" },
      "select id, user_id from planner_items where id = $1 and kind = 'Library book'",
      [id],
    )
  )[0];
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (item.user_id !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = (await request.json()) as { action?: string; dueAt?: string };
  if (body.action === "returned") {
    await sqlAs({ id: "system", role: "admin" }, "update planner_items set status = 'returned' where id = $1", [id]);
    await cancelLibraryAlerts(id);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "renewed") {
    if (!body.dueAt) return NextResponse.json({ error: "New due date required" }, { status: 400 });
    await sqlAs(
      { id: "system", role: "admin" },
      "update planner_items set status = 'renewed', starts_at = $2 where id = $1",
      [id, body.dueAt],
    );
    await cancelLibraryAlerts(id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

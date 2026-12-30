import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql, sqlAs } from "@/lib/db";
import { plannerEnabled } from "@/lib/flags";
import { enqueueCalendarSync } from "@/lib/google-calendar";
import { reminderIcs, saveAlerts, snoozeUntil } from "@/lib/planner";

async function owned(userId: string, id: string) {
  const rows = await sqlAs<{
    id: string;
    user_id: string;
    title: string;
    starts_at: string;
    notes: string;
  }>({ id: "system", role: "admin" }, "select id, user_id, title, starts_at, notes from planner_items where id = $1", [id]);
  const item = rows[0];
  if (!item) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (item.user_id !== userId) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { item };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!plannerEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const result = await owned(user.id, id);
  if ("error" in result && result.error) return result.error;
  const url = new URL(request.url);
  if (url.searchParams.get("ics") === "1") {
    return new NextResponse(reminderIcs(result.item!), {
      headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="${id}.ics"` },
    });
  }
  return NextResponse.json({ item: result.item });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!plannerEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const result = await owned(user.id, id);
  if ("error" in result && result.error) return result.error;
  const body = (await request.json()) as {
    action?: string;
    snooze?: "10m" | "1h" | "tomorrow";
    title?: string;
    startsAt?: string;
    alerts?: number[];
  };
  if (body.action === "snooze" && body.snooze) {
    await sql("update planner_items set snoozed_until = $2 where id = $1", [id, snoozeUntil(body.snooze).toISOString()]);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "delete") {
    await sql("delete from planner_items where id = $1 and user_id = $2", [id, user.id]);
    await enqueueCalendarSync(user.id, "reminder", id, "delete");
    return NextResponse.json({ ok: true });
  }
  if (body.title && body.startsAt) {
    await sql("update planner_items set title = $2, starts_at = $3 where id = $1", [id, body.title, body.startsAt]);
    if (body.alerts) await saveAlerts(id, body.alerts);
    await enqueueCalendarSync(user.id, "reminder", id, "upsert");
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";
import { plannerEnabled } from "@/lib/flags";
import { enqueueCalendarSync } from "@/lib/google-calendar";
import { ensureCalendarFeed, PLANNER_KINDS, saveAlerts } from "@/lib/planner";

export async function GET() {
  if (!plannerEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const items = await sql(
    `select p.*, coalesce(array_agg(a.remind_before_min) filter (where a.remind_before_min is not null), '{}') as alerts
     from planner_items p
     left join planner_alerts a on a.reminder_id = p.id
     where p.user_id = $1
     group by p.id
     order by p.starts_at asc`,
    [user.id],
  );
  const token = await ensureCalendarFeed(user.id);
  return NextResponse.json({ items, feed: `/api/calendar/${token}` });
}

export async function POST(request: Request) {
  if (!plannerEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    title?: string;
    kind?: string;
    startsAt?: string;
    repeat?: string;
    notes?: string;
    remindBefore?: number;
    alerts?: number[];
    sourceKind?: string;
    sourceId?: string;
  };
  const title = (body.title ?? "").trim();
  if (!title || !body.startsAt) return NextResponse.json({ error: "Title and time required" }, { status: 400 });
  const kind = PLANNER_KINDS.includes(body.kind as (typeof PLANNER_KINDS)[number]) ? body.kind : "Other";
  const id = `pl-${crypto.randomUUID()}`;
  const alerts = body.alerts?.length ? body.alerts : [body.remindBefore ?? 60];
  await sql(
    `insert into planner_items (id, user_id, title, kind, starts_at, repeat, notes, remind_before_min, source_kind, source_id)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [
      id,
      user.id,
      title,
      kind,
      body.startsAt,
      body.repeat || "none",
      body.notes || "",
      alerts[0] ?? 60,
      body.sourceKind || null,
      body.sourceId || null,
    ],
  );
  await saveAlerts(id, alerts);
  await enqueueCalendarSync(user.id, "reminder", id, "upsert");
  return NextResponse.json({ id });
}

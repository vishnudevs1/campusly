import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { plannerEnabled } from "@/lib/flags";
import { syncedIds } from "@/lib/google-calendar";
import { ensureCalendarFeed } from "@/lib/planner";
import { getSessionUser } from "@/lib/session";
import { PlannerBoard, type PlannerItem } from "./PlannerBoard";

export const dynamic = "force-dynamic";

export default async function PlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; startsAt?: string; kind?: string; sourceKind?: string; sourceId?: string }>;
}) {
  if (!plannerEnabled()) notFound();
  const user = await getSessionUser();
  if (!user) notFound();
  const prefill = await searchParams;
  const items = await sql<PlannerItem>(
    `select id, title, kind, starts_at, repeat, notes, status from planner_items where user_id = $1 order by starts_at`,
    [user.id],
  );
  const forms = await sql<{ id: string; title: string; url: string; deadline: string; note: string; filled: boolean }>(
    `select f.id, f.title, f.url, f.deadline, f.note,
            exists(select 1 from form_marks m where m.form_id = f.id and m.user_id = $1) as filled
     from form_tasks f
     where f.status = 'open' and (f.personal = false or f.author_id = $1)
     order by f.deadline asc
     limit 6`,
    [user.id],
  );
  const official = await sql<{ id: string; title: string; starts_at: string; category: string; place: string; source_url: string | null }>(
    `select id, title, starts_at, category, place, source_url from events
     where college_id = 'col-vgu' and official = true and approval_status = 'approved' and deleted_at is null and hidden = false
       and source_url is not null and source_url <> ''
       and coalesce(ends_at, starts_at) >= now()
     order by starts_at asc limit 6`,
  );
  const synced = await syncedIds(user.id, "reminder");
  const token = await ensureCalendarFeed(user.id);
  return (
    <div className="page planner-page">
      <PageHeader icon="events" tone="events" eyebrow="Private to you · Asia/Kolkata" title="My week" />
      <PlannerBoard
        initial={items.map((item) => ({ ...item, synced: synced.has(item.id) }))}
        forms={forms}
        official={official}
        feed={`/api/calendar/${token}`}
        prefill={prefill}
      />
    </div>
  );
}

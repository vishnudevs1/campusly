import { sql } from "./db";
import type { CalendarItem, CalendarItemKind } from "./calendar-month";

type MonthRow = {
  kind: CalendarItemKind;
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  href: string;
  meta: string;
  rsvp_status: string | null;
};

const MONTH_SQL = `
select kind, id, title, starts_at, ends_at, all_day, href, meta, rsvp_status
from (
  select
    'event'::text as kind,
    e.id,
    e.title,
    e.starts_at,
    e.ends_at,
    false as all_day,
    '/events/' || e.id as href,
    coalesce(e.place, '') as meta,
    r.status as rsvp_status
  from events e
  left join rsvps r on r.event_id = e.id and r.user_id = $1
  where e.college_id = 'col-vgu'
    and e.approval_status = 'approved'
    and e.deleted_at is null
    and e.hidden = false
    and e.starts_at < $3::timestamptz
    and coalesce(e.ends_at, e.starts_at) >= $2::timestamptz

  union all

  select
    'deadline'::text,
    d.id,
    d.title,
    d.due_at,
    d.due_at,
    false,
    '/deadlines',
    coalesce(d.subject, d.kind),
    null
  from deadlines d
  where d.college_id = 'col-vgu'
    and d.due_at >= $2::timestamptz
    and d.due_at < $3::timestamptz

  union all

  select
    'reminder'::text,
    p.id,
    p.title,
    p.starts_at,
    p.ends_at,
    coalesce(p.all_day, false),
    '/planner',
    p.kind,
    null
  from planner_items p
  where p.user_id = $1
    and coalesce(p.status, 'active') <> 'returned'
    and p.starts_at < $3::timestamptz
    and coalesce(p.ends_at, p.starts_at) >= $2::timestamptz

  union all

  select
    'form'::text,
    f.id,
    f.title,
    f.deadline,
    f.deadline,
    false,
    '/forms',
    'Form due',
    null
  from form_tasks f
  where f.status = 'open'
    and (f.personal = false or f.author_id = $1)
    and f.deadline >= $2::timestamptz
    and f.deadline < $3::timestamptz

  union all

  select
    'notice'::text,
    n.id,
    n.title,
    case
      when n.date_start is not null then (n.date_start::text || 'T00:00:00+05:30')::timestamptz
      else n.deadline
    end,
    case
      when n.date_end is not null then (n.date_end::text || 'T23:59:00+05:30')::timestamptz
      when n.date_start is not null then (n.date_start::text || 'T23:59:00+05:30')::timestamptz
      else n.deadline
    end,
    n.date_start is not null,
    '/notices',
    coalesce(n.calendar_label, n.category, 'Notice'),
    null
  from notices n
  where n.status = 'published'
    and (
      (
        n.date_start is not null
        and n.date_start < ($3::timestamptz at time zone 'Asia/Kolkata')::date
        and coalesce(n.date_end, n.date_start) >= ($2::timestamptz at time zone 'Asia/Kolkata')::date
      )
      or (
        n.date_start is null
        and n.deadline is not null
        and n.deadline >= $2::timestamptz
        and n.deadline < $3::timestamptz
      )
    )
) month_items
order by starts_at asc, id asc
`;

export async function loadMonthItems(userId: string, rangeStartIso: string, rangeEndIso: string): Promise<CalendarItem[]> {
  const rows = await sql<MonthRow>(MONTH_SQL, [userId, rangeStartIso, rangeEndIso]);
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: row.ends_at ? new Date(row.ends_at).toISOString() : null,
    allDay: Boolean(row.all_day),
    href: row.href,
    meta: row.meta,
    rsvpStatus: row.rsvp_status,
  }));
}

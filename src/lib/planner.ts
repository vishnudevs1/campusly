import { sql, sqlAs } from "./db";
import { enqueueCalendarSync } from "./google-calendar";
import { enqueue } from "./jobs";
import { googleCalendarUrl } from "./planner-links";

export { googleCalendarUrl };

export const PLANNER_KINDS = ["Study", "Assignment/Deadline", "Call", "Event", "Exam", "Library book", "Form", "Other"] as const;
export const REMIND_BEFORE = [10, 60, 1440] as const;

export function plannerNow(override?: Date) {
  if (override) return override;
  const raw = process.env.PLANNER_NOW?.trim();
  return raw ? new Date(raw) : new Date();
}

export function nextOccurrence(startsAt: Date, repeat: string, after: Date) {
  const next = new Date(startsAt);
  if (repeat === "none") return next;
  const step = repeat === "weekly" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  while (next.getTime() <= after.getTime()) next.setTime(next.getTime() + step);
  return next;
}

export function fireAt(startsAt: Date, remindBeforeMin: number, snoozedUntil?: string | null) {
  if (snoozedUntil) return new Date(snoozedUntil);
  return new Date(startsAt.getTime() - remindBeforeMin * 60 * 1000);
}

export function snoozeUntil(kind: "10m" | "1h" | "tomorrow", now = new Date()) {
  if (kind === "10m") return new Date(now.getTime() + 10 * 60 * 1000);
  if (kind === "1h") return new Date(now.getTime() + 60 * 60 * 1000);
  const next = new Date(now);
  next.setDate(next.getDate() + 1);
  next.setHours(9, 0, 0, 0);
  return next;
}

export function reminderIcs(item: { id: string; title: string; starts_at: string; notes?: string }) {
  const stamp = (value: string) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const end = new Date(new Date(item.starts_at).getTime() + 60 * 60 * 1000).toISOString();
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Campusly//Planner//EN",
    "BEGIN:VEVENT",
    `UID:${item.id}@campusly`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(item.starts_at)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${item.title.replace(/\n/g, " ")}`,
    `DESCRIPTION:${(item.notes || "").replace(/\n/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function feedIcs(items: Array<{ id: string; title: string; starts_at: string; notes?: string }>) {
  const events = items
    .map((item) => reminderIcs(item).split("BEGIN:VEVENT")[1]?.split("END:VCALENDAR")[0] ?? "")
    .join("");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Campusly//Planner//EN", "BEGIN:VEVENT" + events + "END:VCALENDAR", ""].join(
    "\r\n",
  );
}

export async function saveAlerts(reminderId: string, minutes: number[]) {
  const unique = [...new Set(minutes.filter((value) => Number.isFinite(value) && value >= 0))];
  await sqlAs({ id: "system", role: "admin" }, "delete from planner_alerts where reminder_id = $1", [reminderId]);
  for (const value of unique.length ? unique : [60]) {
    await sqlAs(
      { id: "system", role: "admin" },
      `insert into planner_alerts (id, reminder_id, remind_before_min) values ($1, $2, $3)
       on conflict (reminder_id, remind_before_min) do nothing`,
      [crypto.randomUUID(), reminderId, value],
    );
  }
}

export async function fireDueReminders(now = plannerNow()) {
  const due = await sqlAs<{
    id: string;
    user_id: string;
    title: string;
    starts_at: string;
    repeat: string;
    remind_before_min: number;
    snoozed_until: string | null;
    alert_minutes: number[] | null;
  }>(
    { id: "system", role: "admin" },
    `select p.id, p.user_id, p.title, p.starts_at, p.repeat, p.remind_before_min, p.snoozed_until,
            (select array_agg(a.remind_before_min) from planner_alerts a where a.reminder_id = p.id) as alert_minutes
     from planner_items p
     where exists (
             select 1
             from unnest(
               coalesce(
                 (select array_agg(a.remind_before_min) from planner_alerts a where a.reminder_id = p.id),
                 array[p.remind_before_min]
               )
             ) as minutes(value)
             where coalesce(p.snoozed_until, p.starts_at - make_interval(mins => minutes.value)) <= $1::timestamptz
               and not exists (
                 select 1 from planner_sends s
                 where s.reminder_id = p.id
                   and s.channel = 'in-app:' || minutes.value
                   and s.fire_at = coalesce(p.snoozed_until, p.starts_at - make_interval(mins => minutes.value))
               )
           )
        or (p.repeat in ('daily', 'weekly') and p.starts_at <= $1::timestamptz)
        or (p.snoozed_until is not null and p.snoozed_until <= $1::timestamptz)`,
    [now.toISOString()],
  );
  let fired = 0;
  for (const item of due) {
    const minutes = item.alert_minutes?.length ? item.alert_minutes.map(Number) : [item.remind_before_min];
    for (const remindBefore of minutes) {
      const when = fireAt(new Date(item.starts_at), remindBefore, item.snoozed_until);
      if (when.getTime() > now.getTime()) continue;
      const channel = `in-app:${remindBefore}`;
      const inserted = await sqlAs<{ reminder_id: string }>(
        { id: "system", role: "admin" },
        `insert into planner_sends (reminder_id, fire_at, channel)
         values ($1, $2, $3)
         on conflict do nothing
         returning reminder_id`,
        [item.id, when.toISOString(), channel],
      );
      if (!inserted[0]) continue;
      fired += 1;
      await sqlAs(
        { id: "system", role: "admin" },
        `insert into activity (id, user_id, kind, text, href, college_id)
         values ($1, $2, 'reminder', $3, $4, 'col-vgu')`,
        [crypto.randomUUID(), item.user_id, `Reminder: ${item.title}`, `/planner?snooze=${item.id}`],
      );
      await sqlAs(
        { id: "system", role: "admin" },
        `insert into planner_sends (reminder_id, fire_at, channel)
         values ($1, $2, $3) on conflict do nothing`,
        [item.id, when.toISOString(), `push:${remindBefore}`],
      );
      await enqueue("push-deliver", {
        userId: item.user_id,
        title: "Campusly reminder",
        body: item.title,
        href: `/planner?snooze=${item.id}`,
        reminderId: item.id,
      });
    }
    if (item.repeat === "daily" || item.repeat === "weekly") {
      const latest = Math.max(...minutes.map((value) => fireAt(new Date(item.starts_at), value, item.snoozed_until).getTime()));
      if (latest <= now.getTime()) {
        const next = nextOccurrence(new Date(item.starts_at), item.repeat, now);
        await sqlAs(
          { id: "system", role: "admin" },
          "update planner_items set starts_at = $2, snoozed_until = null where id = $1",
          [item.id, next.toISOString()],
        );
        await enqueueCalendarSync(item.user_id, "reminder", item.id, "upsert");
      }
    } else if (item.snoozed_until) {
      await sqlAs({ id: "system", role: "admin" }, "update planner_items set snoozed_until = null where id = $1", [item.id]);
    }
  }
  return fired;
}

export async function ensureCalendarFeed(userId: string) {
  const existing = await sql<{ token: string; revoked: boolean }>(
    "select token, revoked from calendar_feeds where user_id = $1",
    [userId],
  );
  if (existing[0] && !existing[0].revoked) return existing[0].token;
  const token = crypto.randomUUID().replace(/-/g, "");
  await sql(
    `insert into calendar_feeds (user_id, token, revoked) values ($1, $2, false)
     on conflict (user_id) do update set token = excluded.token, revoked = false`,
    [userId, token],
  );
  return token;
}

export async function todayItems(userId: string, now = plannerNow()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return sqlAs<{ id: string; title: string; kind: string; starts_at: string }>(
    { id: userId, role: "student" },
    `select id, title, kind, starts_at from planner_items
     where user_id = $1 and starts_at >= $2 and starts_at < $3
     order by starts_at asc limit 3`,
    [userId, start.toISOString(), end.toISOString()],
  );
}

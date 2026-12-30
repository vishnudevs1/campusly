import { ocrBytes } from "./notice-extract";
import { sqlAs } from "./db";

export const LIBRARY_DEFAULT = "VGU Central Library";

export function libraryLoanDays() {
  const raw = process.env.LIBRARY_DEFAULT_LOAN_DAYS?.trim() ?? "";
  if (!raw) return null;
  const days = Number(raw);
  return Number.isFinite(days) && days > 0 ? days : null;
}

export function libraryAlertTimes(dueAt: Date, extra: number[] = []) {
  const dueMorning = new Date(dueAt);
  // 9 AM IST = 03:30 UTC
  const morning = new Date(`${dueAt.toISOString().slice(0, 10)}T09:00:00+05:30`);
  const twoDays = new Date(morning.getTime() - 2 * 24 * 60 * 60 * 1000);
  const times = [
    { kind: "2d", at: twoDays },
    { kind: "due-morning", at: morning },
  ];
  for (const days of extra) {
    times.push({ kind: `${days}d`, at: new Date(morning.getTime() - days * 24 * 60 * 60 * 1000) });
  }
  void dueMorning;
  return times;
}

export function parseLibrarySlip(text: string) {
  const title = text.match(/Title:\s*(.+)/i)?.[1]?.trim() ?? "";
  const issued = text.match(/Issue date:\s*(.+)/i)?.[1]?.trim() ?? "";
  const due = text.match(/Due date:\s*(.+)/i)?.[1]?.trim() ?? "";
  const library = text.match(/VGU Central Library/i) ? LIBRARY_DEFAULT : LIBRARY_DEFAULT;
  return {
    title,
    issuedAt: issued ? new Date(issued).toISOString() : null,
    dueAt: due ? new Date(`${due} 09:00:00 GMT+0530`).toISOString() : null,
    library,
    needsConfirm: true,
  };
}

export async function prefillLibrarySlip(bytes: Buffer, mime: string) {
  const text = await ocrBytes(bytes, mime);
  return { text, ...parseLibrarySlip(text) };
}

export async function markOverdueBooks(now = new Date()) {
  await sqlAs(
    { id: "system", role: "admin" },
    `update planner_items set status = 'overdue'
     where kind = 'Library book' and status = 'active' and starts_at < $1`,
    [now.toISOString()],
  );
}

export async function fireLibraryAlerts(now = new Date()) {
  const books = await sqlAs<{
    id: string;
    user_id: string;
    title: string;
    starts_at: string;
    status: string;
  }>(
    { id: "system", role: "admin" },
    `select id, user_id, title, starts_at, status from planner_items
     where kind = 'Library book' and status in ('active', 'overdue', 'renewed')`,
  );
  let fired = 0;
  for (const book of books) {
    if (book.status === "returned") continue;
    const alerts = await sqlAs<{ remind_before_min: number }>(
      { id: "system", role: "admin" },
      "select remind_before_min from planner_alerts where reminder_id = $1",
      [book.id],
    );
    const extras = alerts.map((row) => Math.round(row.remind_before_min / 1440)).filter((days) => days !== 2);
    for (const alert of libraryAlertTimes(new Date(book.starts_at), extras)) {
      if (alert.at.getTime() > now.getTime()) continue;
      const inserted = await sqlAs<{ item_id: string }>(
        { id: "system", role: "admin" },
        `insert into library_alert_sends (item_id, fire_at, kind) values ($1,$2,$3)
         on conflict do nothing returning item_id`,
        [book.id, alert.at.toISOString(), alert.kind],
      );
      if (!inserted[0]) continue;
      fired += 1;
      await sqlAs(
        { id: "system", role: "admin" },
        `insert into activity (id, user_id, kind, text, href, college_id)
         values ($1,$2,'library',$3,'/planner','col-vgu')`,
        [crypto.randomUUID(), book.user_id, `Library book due: ${book.title}`],
      );
    }
  }
  return fired;
}

export async function cancelLibraryAlerts(itemId: string) {
  await sqlAs({ id: "system", role: "admin" }, "delete from library_alert_sends where item_id = $1", [itemId]);
}

import { checkLinksForUser } from "./link-safety";
import { sqlAs } from "./db";
import type { CampusUser } from "./session";

export const FORM_WARNING = "Never enter your password, OTP or bank PIN in a form.";

export function isTrustedFormUrl(raw: string) {
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "forms.gle") return true;
    if (host === "docs.google.com" && url.pathname.startsWith("/forms")) return true;
    if (host === "forms.office.com") return true;
    return false;
  } catch {
    return false;
  }
}

export function isAllowedPostedFormUrl(raw: string) {
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (isTrustedFormUrl(raw)) return true;
    return host === "vgu.ac.in" || host.endsWith(".vgu.ac.in");
  } catch {
    return false;
  }
}

export function canPostCampusForm(user: Pick<CampusUser, "role">) {
  return user.role === "faculty" || user.role === "admin" || user.role === "class_rep";
}

export function trustedFormBadge(url: string, user: Pick<CampusUser, "role">) {
  return isTrustedFormUrl(url) && (user.role === "faculty" || user.role === "class_rep" || user.role === "admin");
}

export function formReminderTimes(deadline: Date) {
  const twoDays = new Date(deadline.getTime() - 2 * 24 * 60 * 60 * 1000);
  const morning = new Date(`${deadline.toISOString().slice(0, 10)}T09:00:00+05:30`);
  const threeHours = new Date(deadline.getTime() - 3 * 60 * 60 * 1000);
  return [
    { kind: "2d", at: twoDays },
    { kind: "morning", at: morning },
    { kind: "3h", at: threeHours },
  ];
}

export async function assertFormLink(user: CampusUser, url: string, personal: boolean) {
  const checks = await checkLinksForUser(user.id, new Date(user.created_at), url);
  const check = checks[0];
  if (!check || check.verdict === "blocked") return { ok: false as const, error: "Link removed: flagged as spam" };
  if (!personal && !isAllowedPostedFormUrl(url)) {
    return { ok: false as const, error: "Campus forms must use Google Forms, Microsoft Forms, or a vgu.ac.in link" };
  }
  return { ok: true as const, check, trusted: trustedFormBadge(url, user) };
}

export async function audienceUserIds(form: {
  audience: string;
  branch: string | null;
  semester: number | null;
  section: string | null;
  circle_id: string | null;
  author_id: string;
  personal: boolean;
  id: string;
}) {
  if (form.personal) return [form.author_id];
  if (form.audience === "specific") {
    const rows = await sqlAs<{ user_id: string }>(
      { id: "system", role: "admin" },
      "select user_id from form_recipients where form_id = $1",
      [form.id],
    );
    return rows.map((row) => row.user_id);
  }
  if (form.audience === "circle" && form.circle_id) {
    const rows = await sqlAs<{ user_id: string }>(
      { id: "system", role: "admin" },
      "select user_id from circle_members where circle_id = $1",
      [form.circle_id],
    );
    return rows.map((row) => row.user_id);
  }
  if (form.audience === "batch") {
    const rows = await sqlAs<{ id: string }>(
      { id: "system", role: "admin" },
      `select id from users where ($1::text is null or branch = $1)
         and ($2::int is null or semester = $2)
         and ($3::text is null or section = $3)`,
      [form.branch, form.semester, form.section],
    );
    return rows.map((row) => row.id);
  }
  const rows = await sqlAs<{ id: string }>({ id: "system", role: "admin" }, "select id from users");
  return rows.map((row) => row.id);
}

export async function formProgress(formId: string) {
  const form = (
    await sqlAs<{
      id: string;
      audience: string;
      branch: string | null;
      semester: number | null;
      section: string | null;
      circle_id: string | null;
      author_id: string;
      personal: boolean;
    }>({ id: "system", role: "admin" }, "select * from form_tasks where id = $1", [formId])
  )[0];
  if (!form) return { done: 0, total: 0 };
  const ids = await audienceUserIds(form);
  const marks = await sqlAs<{ user_id: string }>(
    { id: "system", role: "admin" },
    "select user_id from form_marks where form_id = $1",
    [formId],
  );
  const marked = new Set(marks.map((row) => row.user_id));
  return { done: ids.filter((id) => marked.has(id)).length, total: ids.length };
}

export async function closeExpiredForms(now = new Date()) {
  await sqlAs(
    { id: "system", role: "admin" },
    "update form_tasks set status = 'closed' where status = 'open' and deadline < $1",
    [now.toISOString()],
  );
}

export async function fireFormReminders(now = new Date()) {
  await closeExpiredForms(now);
  const forms = await sqlAs<{
    id: string;
    title: string;
    deadline: string;
    status: string;
    audience: string;
    branch: string | null;
    semester: number | null;
    section: string | null;
    circle_id: string | null;
    author_id: string;
    personal: boolean;
  }>({ id: "system", role: "admin" }, "select * from form_tasks where status = 'open'");
  let fired = 0;
  for (const form of forms) {
    const ids = await audienceUserIds(form);
    const marks = await sqlAs<{ user_id: string }>(
      { id: "system", role: "admin" },
      "select user_id from form_marks where form_id = $1",
      [form.id],
    );
    const done = new Set(marks.map((row) => row.user_id));
    for (const userId of ids) {
      if (done.has(userId)) continue;
      for (const reminder of formReminderTimes(new Date(form.deadline))) {
        if (reminder.at.getTime() > now.getTime()) continue;
        const inserted = await sqlAs<{ form_id: string }>(
          { id: "system", role: "admin" },
          `insert into form_reminder_sends (form_id, user_id, kind, fire_at)
           values ($1,$2,$3,$4) on conflict do nothing returning form_id`,
          [form.id, userId, reminder.kind, reminder.at.toISOString()],
        );
        if (!inserted[0]) continue;
        fired += 1;
        await sqlAs(
          { id: "system", role: "admin" },
          `insert into activity (id, user_id, kind, text, href, college_id)
           values ($1,$2,'form',$3,$4,'col-vgu')`,
          [crypto.randomUUID(), userId, `Action needed: ${form.title}`, "/forms"],
        );
      }
    }
  }
  return fired;
}

export function extractFormUrl(text: string) {
  const match = text.match(/https?:\/\/(?:forms\.gle|docs\.google\.com\/forms|forms\.office\.com)[^\s)]+/i);
  return match?.[0] ?? null;
}

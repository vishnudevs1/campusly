import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sqlAs } from "@/lib/db";
import { assertFormLink, canPostCampusForm, FORM_WARNING, formProgress } from "@/lib/forms";

export async function GET() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const rows = await sqlAs<{
    id: string;
    title: string;
    url: string;
    deadline: string;
    note: string;
    trusted: boolean;
    status: string;
    personal: boolean;
    author_id: string;
    audience: string;
  }>(
    { id: "system", role: "admin" },
    `select id, title, url, deadline, note, trusted, status, personal, author_id, audience
     from form_tasks
     where status = 'open' and (personal = false or author_id = $1 or audience = 'everyone' or author_id = $1)
     order by deadline asc`,
    [user.id],
  );
  const items = [];
  for (const row of rows) {
    const progress = await formProgress(row.id);
    const marked = await sqlAs<{ user_id: string }>(
      { id: "system", role: "admin" },
      "select user_id from form_marks where form_id = $1 and user_id = $2",
      [row.id, user.id],
    );
    items.push({
      ...row,
      filled: Boolean(marked[0]),
      done: progress.done,
      total: progress.total,
      mine: row.author_id === user.id,
    });
  }
  return NextResponse.json({ items, warning: FORM_WARNING, canPostCampus: canPostCampusForm(user) });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    title?: string;
    url?: string;
    deadline?: string;
    note?: string;
    audience?: string;
    personal?: boolean;
    branch?: string;
    semester?: number;
    section?: string;
    circleId?: string;
    recipientIds?: string[];
  };
  const title = (body.title ?? "").trim();
  const url = (body.url ?? "").trim();
  if (!title || !url || !body.deadline) {
    return NextResponse.json({ error: "Title, link, and deadline required" }, { status: 400 });
  }
  const personal = Boolean(body.personal);
  if (!personal && !canPostCampusForm(user)) {
    return NextResponse.json({ error: "Only approved faculty, admins, and class reps can post campus forms" }, { status: 403 });
  }
  const check = await assertFormLink(user, url, personal);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  const id = `frm-${crypto.randomUUID()}`;
  await sqlAs(
    { id: "system", role: "admin" },
    `insert into form_tasks (id, author_id, title, url, deadline, note, audience, branch, semester, section, circle_id, personal, trusted)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      id,
      user.id,
      title,
      url,
      body.deadline,
      body.note || "",
      personal ? "personal" : body.audience || "everyone",
      body.branch || null,
      body.semester ?? null,
      body.section || null,
      body.circleId || null,
      personal,
      check.trusted,
    ],
  );
  for (const recipient of body.recipientIds ?? []) {
    await sqlAs(
      { id: "system", role: "admin" },
      "insert into form_recipients (form_id, user_id) values ($1,$2) on conflict do nothing",
      [id, recipient],
    );
  }
  return NextResponse.json({ id, trusted: check.trusted, warning: FORM_WARNING });
}

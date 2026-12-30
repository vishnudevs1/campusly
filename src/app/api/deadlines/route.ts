import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { collegeIdOf } from "@/lib/college";
import { sql } from "@/lib/db";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";
import { getSessionUser } from "@/lib/session";

export async function GET() {
  const user = await getSessionUser();
  const college = collegeIdOf(user);
  const rows = await sql(
    `select d.*, u.name as author,
            exists(select 1 from deadline_pins p where p.deadline_id = d.id and p.user_id = $2) as pinned
     from deadlines d join users u on u.id = d.author_id
     where d.college_id = $1
     order by d.due_at asc, d.id asc
     limit 40`,
    [college, user?.id ?? ""],
  );
  return NextResponse.json({ items: rows });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`deadline:${user.id}`, 20, 60))) return tooMany();
  if (!(await rateLimit(`deadline-ip:${clientIp(request)}`, 40, 60))) return tooMany();
  const body = (await request.json()) as {
    action?: string;
    id?: string;
    title?: string;
    kind?: string;
    subject?: string;
    dueAt?: string;
  };
  const college = collegeIdOf(user);
  if (body.action === "confirm" && body.id) {
    await sql(
      `insert into deadline_confirmations (deadline_id, user_id, college_id) values ($1,$2,$3)
       on conflict do nothing`,
      [body.id, user.id, college],
    );
    await sql(
      `update deadlines set confirm_count = (select count(*) from deadline_confirmations where deadline_id = $1), updated_at = now() where id = $1`,
      [body.id],
    );
    return NextResponse.json({ ok: true });
  }
  if (body.action === "pin" && body.id) {
    await sql(
      `insert into deadline_pins (user_id, deadline_id, college_id) values ($1,$2,$3) on conflict do nothing`,
      [user.id, body.id, college],
    );
    const { enqueueCalendarSync } = await import("@/lib/google-calendar");
    await enqueueCalendarSync(user.id, "deadline", body.id, "upsert");
    return NextResponse.json({ ok: true });
  }
  if (body.action === "unpin" && body.id) {
    await sql("delete from deadline_pins where user_id = $1 and deadline_id = $2", [user.id, body.id]);
    const { enqueueCalendarSync } = await import("@/lib/google-calendar");
    await enqueueCalendarSync(user.id, "deadline", body.id, "delete");
    return NextResponse.json({ ok: true });
  }
  if (body.action === "edit" && body.id && body.title && body.dueAt) {
    const current = await sql<{ title: string; due_at: string }>("select title, due_at from deadlines where id = $1", [body.id]);
    if (!current[0]) return NextResponse.json({ error: "Missing deadline" }, { status: 404 });
    await sql(
      `insert into deadline_edits (id, college_id, deadline_id, editor_id, before_title, after_title, before_due_at, after_due_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [crypto.randomUUID(), college, body.id, user.id, current[0].title, body.title, current[0].due_at, body.dueAt],
    );
    await sql("update deadlines set title = $2, due_at = $3, updated_at = now() where id = $1", [body.id, body.title, body.dueAt]);
    return NextResponse.json({ ok: true });
  }
  const title = (body.title ?? "").trim();
  if (!title || !body.dueAt) return NextResponse.json({ error: "Title and date required" }, { status: 400 });
  const id = `dl-${crypto.randomUUID()}`;
  await sql(
    `insert into deadlines (id, college_id, author_id, title, kind, subject, branch, semester, due_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [id, college, user.id, title, body.kind || "exam", body.subject || null, user.branch, user.semester, body.dueAt],
  );
  await sql(
    `insert into deadline_confirmations (deadline_id, user_id, college_id) values ($1,$2,$3)`,
    [id, user.id, college],
  );
  return NextResponse.json({ id });
}

import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canViewCircle } from "@/lib/permissions";
import { rateLimit, tooMany } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const user = await getSessionUser();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    const rows = await sql(
      `select id, name, visibility, member_count, theme from circles where college_id = 'col-vgu' order by member_count desc, id`,
    );
    return NextResponse.json({ items: rows });
  }
  const rows = await sql<{ id: string; name: string; visibility: string; theme: string }>(
    "select id, name, visibility, theme, member_count from circles where id = $1",
    [id],
  );
  const circle = rows[0];
  if (!circle) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const member = user
    ? await sql("select 1 from circle_members where circle_id = $1 and user_id = $2", [id, user.id])
    : [];
  if (!canViewCircle({ visibility: circle.visibility, isMember: member.length > 0 })) {
    return NextResponse.json({ error: "Private circle" }, { status: 403 });
  }
  return NextResponse.json({ circle });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  if (!(await rateLimit(`circle:${user.id}`, 20, 60))) return tooMany();
  const body = (await request.json()) as { circleId?: string };
  if (!body.circleId) return NextResponse.json({ error: "circle required" }, { status: 400 });
  const circle = (await sql<{ visibility: string }>("select visibility from circles where id = $1", [body.circleId]))[0];
  if (!circle) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (circle.visibility !== "public") {
    return NextResponse.json({ error: "Invite required" }, { status: 403 });
  }
  const inserted = await sql(
    `insert into circle_members (circle_id, user_id, college_id) values ($1, $2, 'col-vgu')
     on conflict do nothing returning circle_id`,
    [body.circleId, user.id],
  );
  if (inserted.length) {
    await sql("update circles set member_count = member_count + 1 where id = $1", [body.circleId]);
  }
  return NextResponse.json({ ok: true });
}

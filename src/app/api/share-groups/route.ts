import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";

export async function GET() {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const groups = await sql<{ id: string; name: string }>(
    "select id, name from share_groups where owner_id = $1 order by name",
    [user.id],
  );
  const members = await sql<{ group_id: string; user_id: string; name: string }>(
    `select m.group_id, m.user_id, u.name
     from share_group_members m join users u on u.id = m.user_id
     join share_groups g on g.id = m.group_id
     where g.owner_id = $1`,
    [user.id],
  );
  return NextResponse.json({
    groups: groups.map((group) => ({
      ...group,
      members: members.filter((member) => member.group_id === group.id),
    })),
  });
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as { name?: string; memberIds?: string[] };
  const name = (body.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });
  const id = `grp-${crypto.randomUUID()}`;
  await sql("insert into share_groups (id, owner_id, name) values ($1, $2, $3)", [id, user.id, name]);
  for (const memberId of body.memberIds ?? []) {
    await sql("insert into share_group_members (group_id, user_id) values ($1, $2) on conflict do nothing", [
      id,
      memberId,
    ]);
  }
  return NextResponse.json({ id, name });
}

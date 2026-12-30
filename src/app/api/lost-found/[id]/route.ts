import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql, sqlAs } from "@/lib/db";
import { lostFoundEnabled } from "@/lib/flags";
import { openClaimDm } from "@/lib/lost-found";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!lostFoundEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const rows = await sql(
    `select i.*, u.name as author, u.role as author_role
     from lost_found_items i join users u on u.id = i.author_id
     where i.id = $1 and i.deleted_at is null`,
    [id],
  );
  if (!rows[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ item: rows[0] });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!lostFoundEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const body = (await request.json()) as { action?: string; description?: string };
  const rows = await sqlAs<{
    id: string;
    author_id: string;
    item: string;
    status: string;
    claimed_by: string | null;
    verification_question: string | null;
  }>(
    { id: "system", role: "admin" },
    "select id, author_id, item, status, claimed_by, verification_question from lost_found_items where id = $1 and deleted_at is null",
    [id],
  );
  const item = rows[0];
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.action === "claim") {
    if (item.author_id === user.id) return NextResponse.json({ error: "You posted this item" }, { status: 400 });
    if (item.status !== "open") return NextResponse.json({ error: "This item is no longer open" }, { status: 400 });
    const description = (body.description ?? "").trim();
    if (!description) return NextResponse.json({ error: "Describe the item to claim it" }, { status: 400 });
    const conversationId = await openClaimDm(
      user.id,
      item.author_id,
      item.item,
      description,
      item.verification_question,
    );
    await sqlAs(
      { id: "system", role: "admin" },
      "update lost_found_items set status = 'claimed', claimed_by = $2 where id = $1",
      [id, user.id],
    );
    return NextResponse.json({ ok: true, conversationId });
  }
  if (body.action === "returned") {
    if (user.id !== item.author_id && user.id !== item.claimed_by && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    await sqlAs({ id: "system", role: "admin" }, "update lost_found_items set status = 'returned' where id = $1", [id]);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

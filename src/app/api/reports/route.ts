import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";
import { isReportCategory, PRIORITY_CATEGORIES, ticketId } from "@/lib/grievance";

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as {
    targetKind?: string;
    targetId?: string;
    reason?: string;
    category?: string;
  };
  if (!body.targetKind || !body.targetId) {
    return NextResponse.json({ error: "Target required" }, { status: 400 });
  }
  const raw = (body.category || body.reason || "other").trim();
  const category = isReportCategory(raw) ? raw : "other";
  const ticket = ticketId();
  const priority = PRIORITY_CATEGORIES.has(category);
  const ack = `Ticket ${ticket} received. We acknowledged this report at ${new Date().toISOString()}.`;
  await sql(
    `insert into reports (
       id, reporter_id, target_kind, target_id, reason, category,
       acknowledged_at, ticket_id, priority, status, ack_message
     ) values ($1, $2, $3, $4, $5, $6, now(), $7, $8, 'acknowledged', $9)`,
    [
      crypto.randomUUID(),
      user.id,
      body.targetKind,
      body.targetId,
      body.reason || category,
      category,
      ticket,
      priority,
      ack,
    ],
  );
  await sql(
    `insert into activity (id, user_id, kind, text, href, college_id)
     values ($1, $2, 'report', $3, '/settings', 'col-vgu')`,
    [crypto.randomUUID(), user.id, ack],
  );
  return NextResponse.json({ ok: true, ticketId: ticket, acknowledged: true, ack });
}

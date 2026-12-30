import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sql } from "@/lib/db";
import { grievanceOfficer, isReportCategory, PRIORITY_CATEGORIES, ticketId } from "@/lib/grievance";

export async function GET() {
  return NextResponse.json(grievanceOfficer());
}

export async function POST(request: Request) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const body = (await request.json()) as { category?: string; reason?: string };
  const reason = (body.reason ?? "").trim();
  if (!reason) return NextResponse.json({ error: "Describe the grievance" }, { status: 400 });
  const raw = (body.category || "other").trim();
  const category = isReportCategory(raw) ? raw : "other";
  const ticket = ticketId();
  const priority = PRIORITY_CATEGORIES.has(category);
  const ack = `Ticket ${ticket} received. We acknowledged this grievance at ${new Date().toISOString()}.`;
  await sql(
    `insert into reports (
       id, reporter_id, target_kind, target_id, reason, category,
       acknowledged_at, ticket_id, priority, status, ack_message
     ) values ($1, $2, 'grievance', $3, $4, $5, now(), $6, $7, 'acknowledged', $8)`,
    [crypto.randomUUID(), user.id, user.id, reason, category, ticket, priority, ack],
  );
  await sql(
    `insert into activity (id, user_id, kind, text, href, college_id)
     values ($1, $2, 'report', $3, '/settings', 'col-vgu')`,
    [crypto.randomUUID(), user.id, ack],
  );
  return NextResponse.json({ ok: true, ticketId: ticket, acknowledged: true, ack, sla: { ackHours: 24, resolveDays: 15 } });
}

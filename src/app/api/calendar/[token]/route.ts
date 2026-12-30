import { NextResponse } from "next/server";
import { sqlAs } from "@/lib/db";
import { plannerEnabled } from "@/lib/flags";
import { feedIcs } from "@/lib/planner";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  if (!plannerEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { token } = await context.params;
  const feeds = await sqlAs<{ user_id: string }>(
    { id: "system", role: "admin" },
    "select user_id from calendar_feeds where token = $1 and revoked = false",
    [token],
  );
  if (!feeds[0]) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const items = await sqlAs<{ id: string; title: string; starts_at: string; notes: string }>(
    { id: "system", role: "admin" },
    "select id, title, starts_at, notes from planner_items where user_id = $1 order by starts_at",
    [feeds[0].user_id],
  );
  return new NextResponse(feedIcs(items), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "private, max-age=60",
    },
  });
}

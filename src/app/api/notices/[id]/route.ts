import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { noticeBotEnabled } from "@/lib/flags";
import { canPublishDirectly, canReviewNotices, mergeNotice, publishNotice, rejectNotice } from "@/lib/notices";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!noticeBotEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const body = (await request.json()) as {
    action?: string;
    reason?: string;
    title?: string;
    summary?: string;
    department?: string;
    audience?: string;
    deadline?: string | null;
    category?: string;
    datesConfirmed?: boolean;
  };
  if (body.action === "merge") {
    if (!(await canReviewNotices(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const result = await mergeNotice(id, user.id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json(result);
  }
  if (body.action === "reject") {
    if (!(await canReviewNotices(user))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    await rejectNotice(id, user.id, body.reason || "Rejected");
    return NextResponse.json({ ok: true });
  }
  if (body.action === "publish") {
    const reviewer = (await canReviewNotices(user)) || canPublishDirectly(user);
    if (!reviewer) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const result = await publishNotice(id, user, body);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json(result);
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

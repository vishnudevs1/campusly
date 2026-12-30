import { NextResponse } from "next/server";
import { isUser, requireApiUser } from "@/lib/api";
import { sqlAs } from "@/lib/db";
import { formProgress } from "@/lib/forms";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireApiUser();
  if (!isUser(user)) return user;
  const { id } = await context.params;
  const body = (await request.json()) as { action?: string };
  const form = (
    await sqlAs<{ id: string; author_id: string; nudged_at: string | null; title: string }>(
      { id: "system", role: "admin" },
      "select id, author_id, nudged_at, title from form_tasks where id = $1",
      [id],
    )
  )[0];
  if (!form) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (body.action === "filled") {
    await sqlAs(
      { id: "system", role: "admin" },
      "insert into form_marks (form_id, user_id) values ($1,$2) on conflict do nothing",
      [id, user.id],
    );
    return NextResponse.json({ ok: true, progress: await formProgress(id) });
  }
  if (body.action === "nudge") {
    if (form.author_id !== user.id && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (form.nudged_at) return NextResponse.json({ error: "Already nudged once" }, { status: 409 });
    await sqlAs({ id: "system", role: "admin" }, "update form_tasks set nudged_at = now() where id = $1", [id]);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

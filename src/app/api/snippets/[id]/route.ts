import { NextResponse } from "next/server";
import { canViewSnippet, loadSnippetGate, saveSnippetAudience } from "@/lib/audience";
import { sql, sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  const gate = await loadSnippetGate(id);
  if (!gate || gate.deleted_at) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canViewSnippet(user, gate))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const rows = await sqlAs<Record<string, unknown>>(
    { id: "system", role: "admin" },
    "select id, title, code, language, visibility, audience_label, author_id from snippets where id = $1",
    [id],
  );
  return NextResponse.json(rows[0]);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await context.params;
  const gate = await loadSnippetGate(id);
  if (!gate) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (gate.author_id !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await request.json()) as {
    visibility?: string;
    recipientIds?: string[];
    batches?: string[];
    groupIds?: string[];
    addRecipientIds?: string[];
    removeRecipientIds?: string[];
  };
  if (body.removeRecipientIds || body.addRecipientIds) {
    for (const userId of body.addRecipientIds ?? []) {
      await sql(
        `insert into snippet_recipients (snippet_id, user_id, source) values ($1, $2, 'person') on conflict do nothing`,
        [id, userId],
      );
    }
    for (const userId of body.removeRecipientIds ?? []) {
      await sql("delete from snippet_recipients where snippet_id = $1 and user_id = $2", [id, userId]);
    }
    return NextResponse.json({ ok: true });
  }
  const saved = await saveSnippetAudience(id, user, body);
  return NextResponse.json({ ok: true, ...saved });
}

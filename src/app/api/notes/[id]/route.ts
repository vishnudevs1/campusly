import { NextResponse } from "next/server";
import { canViewNote, loadNoteGate, saveNoteAudience, signFileUrl } from "@/lib/audience";
import { sql, sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  const gate = await loadNoteGate(id);
  if (!gate || gate.deleted_at) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!(await canViewNote(user, gate))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const rows = await sqlAs<Record<string, unknown>>(
    { id: "system", role: "admin" },
    "select id, title, body, kind, visibility, audience_label, file_id, author_id from notes where id = $1",
    [id],
  );
  const note = rows[0];
  const fileUrl =
    note?.file_id && user && gate.visibility !== "everyone"
      ? await signFileUrl(String(note.file_id), user.id)
      : note?.file_id
        ? `/api/files/${note.file_id}`
        : null;
  return NextResponse.json({ ...note, fileUrl });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await context.params;
  const gate = await loadNoteGate(id);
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
  if (body.addRecipientIds || body.removeRecipientIds) {
    if (gate.visibility !== "specific" && body.visibility !== "specific") {
      await sql("update notes set visibility = 'specific' where id = $1", [id]);
    }
    for (const userId of body.addRecipientIds ?? []) {
      await sql(
        `insert into note_recipients (note_id, user_id, source) values ($1, $2, 'person') on conflict do nothing`,
        [id, userId],
      );
    }
    for (const userId of body.removeRecipientIds ?? []) {
      await sql("delete from note_recipients where note_id = $1 and user_id = $2", [id, userId]);
    }
    const recipients = await sql<{ user_id: string }>("select user_id from note_recipients where note_id = $1", [id]);
    const { audienceLabel } = await import("@/lib/audience");
    const label = await audienceLabel(
      "specific",
      gate.circle_id,
      recipients.map((row) => row.user_id),
    );
    await sql("update notes set visibility = 'specific', audience_label = $2 where id = $1", [id, label]);
    return NextResponse.json({ ok: true, label });
  }
  const saved = await saveNoteAudience(id, user, body);
  return NextResponse.json({ ok: true, ...saved });
}

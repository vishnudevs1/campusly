import { canViewNote, loadNoteGate } from "@/lib/audience";
import { sqlAs } from "@/lib/db";
import { renderNotePreview } from "@/lib/preview";
import { getSessionUser } from "@/lib/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getSessionUser();
  const gate = await loadNoteGate(id);
  if (!gate) return new Response("Not found", { status: 404 });
  if (!(await canViewNote(user, gate))) return new Response("Forbidden", { status: 403 });
  const notes = await sqlAs<{ title: string; body: string; preview_id: string | null }>(
    { id: "system", role: "admin" },
    "select title, body, preview_id from notes where id = $1",
    [id],
  );
  const note = notes[0];
  if (!note) return new Response("Not found", { status: 404 });
  if (note.preview_id) {
    const files = await sqlAs<{ bytes: Buffer | Uint8Array | null }>(
      { id: "system", role: "admin" },
      "select bytes from uploads where id = $1",
      [note.preview_id],
    );
    const bytes = files[0]?.bytes;
    if (bytes) {
      const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
      return new Response(new Uint8Array(buf), {
        headers: { "content-type": "image/webp", "cache-control": "public, max-age=86400" },
      });
    }
  }
  const preview = await renderNotePreview(note.title, note.body);
  return new Response(new Uint8Array(preview), {
    headers: { "content-type": "image/webp", "cache-control": "public, max-age=3600" },
  });
}

import { buildNotePdf } from "./pdf";
import { renderNotePreview } from "./preview";
import { ensureAcademicCalendar } from "./calendar-seed";
import { ensureVguEvents } from "./vgu-event-seed";
import { ensureLostFoundSamples } from "./lost-found-seed";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export async function ensureLaunchSeed(query: Query) {
  if (process.env.SEED_DEMO_DATA === "0") return;
  await ensureVguEvents(query);
  await ensureAcademicCalendar(query);
  await ensureLostFoundSamples(query);
  const notes = await query<{
    id: string;
    author_id: string;
    title: string;
    body: string;
    file_name: string | null;
    file_id: string | null;
    preview_id: string | null;
    college_id: string;
  }>("select id, author_id, title, body, file_name, file_id, preview_id, college_id from notes");
  for (const note of notes) {
    let fileId = note.file_id;
    if (!fileId) {
      fileId = `file-${note.id}`;
      const pdf = buildNotePdf(note.title, note.body);
      await query(
        `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
         values ($1,$2,'application/pdf',$3,$4,$5,'note',$6,'ready')
         on conflict (id) do nothing`,
        [fileId, note.author_id, note.file_name || `${note.id}.pdf`, pdf, pdf.length, note.college_id || "col-vgu"],
      );
    }
    let previewId = note.preview_id;
    if (!previewId) {
      previewId = crypto.randomUUID();
      const bytes = await renderNotePreview(note.title, note.body);
      await query(
        `insert into uploads (id, owner_id, mime, file_name, bytes, size, kind, college_id, status)
         values ($1,$2,'image/webp',$3,$4,$5,'preview',$6,'ready')`,
        [previewId, note.author_id, `${note.id}.webp`, bytes, bytes.length, note.college_id || "col-vgu"],
      );
    }
    if (!note.file_id || !note.preview_id) {
      await query("update notes set file_id = $2, preview_id = $3, lite_file_id = $3 where id = $1", [
        note.id,
        fileId,
        previewId,
      ]);
    }
  }
}

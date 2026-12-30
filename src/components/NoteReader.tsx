"use client";

import { useState } from "react";
import { saveNoteOffline } from "@/lib/offline-notes";

export function NoteReader({
  noteId,
  title,
  kind,
  fileId,
  pages,
}: {
  noteId: string;
  title: string;
  kind: string;
  fileId: string | null;
  pages: number;
}) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [saved, setSaved] = useState(false);
  const preview = `/api/notes/${noteId}/preview`;
  const fileUrl = fileId ? `/api/files/${fileId}` : "";

  async function download(resumeFrom = 0) {
    if (!fileUrl) return;
    setStatus("Downloading");
    let offset = resumeFrom;
    const chunks: Uint8Array[] = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const head = await fetch(fileUrl, { method: "HEAD" }).catch(() => null);
        const total = Number(head?.headers.get("content-length") || 0);
        while (true) {
          const res = await fetch(fileUrl, { headers: { range: `bytes=${offset}-` } });
          if (!res.ok && res.status !== 206) throw new Error("download failed");
          const buf = new Uint8Array(await res.arrayBuffer());
          chunks.push(buf);
          offset += buf.length;
          const size = total || offset;
          setProgress(Math.min(100, Math.round((offset / size) * 100)));
          if (res.status !== 206 || buf.length === 0 || (total && offset >= total)) break;
        }
        const blob = new Blob(chunks as BlobPart[], { type: "application/pdf" });
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = `${title}.pdf`;
        a.click();
        setStatus("Saved to downloads");
        return;
      } catch {
        setStatus("Retrying download");
      }
    }
    setStatus("Download failed. Tap retry.");
  }

  return (
    <div className="note-reader" data-testid="note-reader">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="note-preview" src={preview} alt={`First page preview of ${title}`} width={720} height={960} />
      <div className="caption muted">Page 1 of {pages} · preview loads first, PDF streams after</div>
      {fileId ? (
        <iframe className="note-pdf" title={`${title} PDF`} src={`${fileUrl}#view=FitH`} />
      ) : null}
      <div className="row">
        <button className="btn btn-primary" type="button" onClick={() => void download(0)}>
          Download PDF
        </button>
        <button className="btn btn-secondary" type="button" onClick={() => void download(0)}>
          Retry
        </button>
        <a className="btn btn-secondary" href={fileId ? `/api/files/${fileId}?variant=lite` : preview}>
          Lite version
        </a>
        <button
          className="btn btn-secondary"
          type="button"
          onClick={() =>
            void saveNoteOffline({
              id: noteId,
              title,
              kind,
              previewUrl: preview,
              fileUrl: fileUrl || preview,
              savedAt: new Date().toISOString(),
            }).then(() => setSaved(true))
          }
        >
          {saved ? "Saved offline" : "Save offline"}
        </button>
      </div>
      {status ? (
        <div data-testid="download-progress">
          <div className="caption">{status}</div>
          <progress max={100} value={progress} />
        </div>
      ) : null}
    </div>
  );
}

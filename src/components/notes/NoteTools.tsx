"use client";

import { useState } from "react";
import { DownloadProgress } from "./DownloadProgress";
import { OfflineToggle } from "./OfflineControls";
import { PdfQuickPreview } from "./PdfQuickPreview";

export function NoteTools({
  noteId,
  title,
  subject,
  author,
  kind,
  pages,
  sizeLabel,
  fileUrl,
}: {
  noteId: string;
  title: string;
  subject: string;
  author: string;
  kind: string;
  pages: number;
  sizeLabel: string;
  fileUrl: string;
}) {
  const [download, setDownload] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <PdfQuickPreview
        noteId={noteId}
        title={title}
        subject={subject}
        author={author}
        pages={pages}
        sizeLabel={sizeLabel}
        onDownload={() => setDownload(true)}
      />
      {download && fileUrl ? <DownloadProgress title={title} fileUrl={fileUrl} /> : null}
      {fileUrl ? (
        <OfflineToggle noteId={noteId} title={title} kind={kind} fileUrl={fileUrl} sizeLabel={sizeLabel} />
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";

export function SharedNoteHeader({
  author,
  title,
  pages,
  noteId,
}: {
  author: string;
  title: string;
  pages: number;
  noteId: string;
}) {
  const [opened, setOpened] = useState(false);
  return (
    <section aria-label="Shared note" style={{ display: "flex", flexDirection: "column", borderRadius: 16 }} data-testid="shared-note-header">
      <header className="frosted" style={{ display: "flex", flexDirection: "column", gap: 12, padding: "14px 16px", borderRadius: "16px 16px 0 0" }}>
        <div className="nr-row nr-between">
          <div className="nr-row">
            <span className="nr-sm-title">Shared from WhatsApp</span>
          </div>
          <span className="nr-tag">Read-only</span>
        </div>
        <div className="nr-meta">{author} from VGU B.Tech CSE · Sec A shared a note with you</div>
        <div className="nr-row">
          {opened ? (
            <button type="button" className="nr-btn fill" aria-disabled="true">
              Opened
            </button>
          ) : (
            <button type="button" className="nr-btn primary fill" data-action="shared-open" onClick={() => setOpened(true)}>
              Open
            </button>
          )}
          <Link href="/sign-in" className="nr-btn fill">
            Sign in to save
          </Link>
        </div>
      </header>
      <div className="nr-card" style={{ borderRadius: "0 0 16px 16px", borderTop: 0, boxShadow: "none" }}>
        <div className="nr-row" style={{ gap: 12 }}>
          <div className="nr-grow">
            <div className="nr-title">{title}</div>
            <div className="nr-meta">PDF · {pages} pages</div>
          </div>
        </div>
        {opened ? (
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="nr-paper" src={`/api/notes/${noteId}/preview`} alt={`First page of ${title}`} width={124} height={164} />
            <div className="nr-meta">You can read this note without signing in. Sign in to save it for offline use.</div>
          </div>
        ) : null}
        <div className="nr-row nr-meta">
          <span>Safe link · checked with Safe Browsing</span>
        </div>
      </div>
    </section>
  );
}

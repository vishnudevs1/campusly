"use client";

import { useState } from "react";
import { APP_SAMPLE_LABEL } from "@/brand";

export function PdfQuickPreview({
  noteId,
  title,
  subject,
  author,
  pages,
  sizeLabel,
  onDownload,
}: {
  noteId: string;
  title: string;
  subject: string;
  author: string;
  pages: number;
  sizeLabel: string;
  onDownload: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(true);
  const preview = `/api/notes/${noteId}/preview`;
  if (!open) {
    return (
      <button className="nr-btn" type="button" onClick={() => setOpen(true)}>
        Open quick preview
      </button>
    );
  }
  return (
    <section className="nr nr-card nr-sheet nr-preview" aria-label="PDF quick preview" aria-busy={!loaded} data-testid="pdf-preview">
      <div className="nr-grab" />
      <div className="nr-row nr-between">
        <div className="nr-eyebrow">Quick preview</div>
        <button type="button" className="nr-btn icon" aria-label="Close preview" onClick={() => setOpen(false)}>
          ×
        </button>
      </div>
      <div className="nr-row" style={{ alignItems: "flex-start", gap: 16 }}>
        <div className="nr-thumb-slot" style={{ width: 124, height: 164, flex: "none", position: "relative" }}>
          {!loaded ? (
            <div className="nr-skeleton nr-thumb-skeleton" style={{ width: 124, height: 164 }} role="img" aria-label="Loading first-page preview" />
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="nr-paper"
            src={preview}
            alt={`First page of ${title}`}
            width={124}
            height={164}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
            style={loaded ? undefined : { position: "absolute", inset: 0, opacity: 0 }}
          />
        </div>
        <div className="nr-grow nr-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
          <div className="nr-tags">
            <span className="nr-tag">VGU · {APP_SAMPLE_LABEL}</span>
          </div>
          <div className="nr-title">{title}</div>
          <div className="nr-meta">
            {subject} · {author}
          </div>
          <div className="nr-meta">{loaded ? "First page shown" : "Loading first page…"}</div>
        </div>
      </div>
      <div className="nr-row nr-between" style={{ padding: "10px 12px", borderRadius: 10, background: "var(--color-surface-subtle)" }}>
        <span className="nr-row nr-sm-title">PDF</span>
        <span className="nr-mono">{pages} pages</span>
        <span className="nr-mono">{sizeLabel}</span>
      </div>
      <div className="nr-row" role="group" aria-label="Choose how to open">
        <a className="nr-btn primary fill" href={preview} target="_blank" rel="noreferrer">
          Preview
        </a>
        <button type="button" className="nr-btn fill" onClick={onDownload}>
          Download
        </button>
      </div>
      <div className="nr-meta" style={{ textAlign: "center" }}>
        Preview loads one page at a time to save data.
      </div>
    </section>
  );
}

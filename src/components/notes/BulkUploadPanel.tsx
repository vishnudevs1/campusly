"use client";

import { useRef, useState } from "react";
import { APP_SAMPLE_LABEL } from "@/brand";
import { formatBytes } from "@/lib/note-download";

type Row = {
  id: string;
  file: File;
  status: "waiting" | "uploading" | "done" | "failed";
  sent: number;
};

export function BulkUploadPanel() {
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [kind, setKind] = useState("pyq");
  const [subject, setSubject] = useState("Operating Systems");

  function addFiles(files: FileList | null) {
    if (!files) return;
    setRows((prev) => [
      ...prev,
      ...Array.from(files).map((file) => ({
        id: crypto.randomUUID(),
        file,
        status: "waiting" as const,
        sent: 0,
      })),
    ]);
  }

  async function uploadRow(row: Row) {
    setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: "uploading" } : item)));
    try {
      const form = new FormData();
      form.set("branch", "CSE");
      form.set("semester", "5");
      form.set("subject", subject);
      form.set("kind", kind);
      form.append("files", row.file);
      const res = await fetch("/api/admin/import", { method: "POST", body: form });
      if (!res.ok) throw new Error("upload failed");
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: "done", sent: row.file.size } : item)));
    } catch {
      setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, status: "failed" } : item)));
    }
  }

  async function uploadAll() {
    for (const row of rows.filter((item) => item.status === "waiting" || item.status === "failed")) {
      await uploadRow(row);
    }
  }

  const done = rows.filter((row) => row.status === "done").length;

  return (
    <section className="nr nr-card" data-testid="bulk-upload">
      <div className="nr-row" style={{ gap: 12 }}>
        <div className="nr-grow">
          <div className="nr-title">Upload papers in bulk</div>
          <div className="nr-meta">VGU class representative · {APP_SAMPLE_LABEL}</div>
        </div>
      </div>
      <div className="nr-tags">
        <span className="nr-tag">{kind.toUpperCase()}</span>
        <span className="nr-tag">{subject}</span>
        <span className="nr-tag">Shared with Sec A</span>
      </div>
      <div className="nr-row" style={{ gap: 8 }}>
        <select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="pyq">PYQ</option>
          <option value="note">Note</option>
        </select>
        <input className="field" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </div>
      <div className="nr-row nr-between">
        <span className="nr-meta">
          {done} of {rows.length} uploaded
        </span>
        <button type="button" className="nr-btn small" onClick={() => input.current?.click()}>
          Add files
        </button>
        <input ref={input} type="file" multiple accept=".pdf,image/*" hidden onChange={(e) => addFiles(e.target.files)} />
      </div>
      {rows.map((row) => {
        const pct = row.file.size ? Math.round((row.sent / row.file.size) * 100) : 0;
        return (
          <div key={row.id} className="nr-upload-row" style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, border: "1px solid var(--color-border)", borderRadius: 12 }}>
            <div className="nr-row">
              <div className="nr-grow">
                <div className="nr-sm-title nr-truncate">{row.file.name}</div>
                <div className="nr-mono" style={row.status === "failed" ? { color: "var(--color-danger)" } : undefined}>
                  {row.status === "done"
                    ? `Uploaded · ${formatBytes(row.file.size)} · 100%`
                    : row.status === "failed"
                      ? `Failed · connection dropped · ${pct}%`
                      : row.status === "uploading"
                        ? `Uploading · ${formatBytes(row.sent)} / ${formatBytes(row.file.size)} · ${pct}%`
                        : `Waiting · ${formatBytes(row.file.size)} · 0%`}
                </div>
              </div>
              {row.status === "failed" ? (
                <button type="button" className="nr-btn icon" aria-label={`Retry upload of ${row.file.name}`} onClick={() => void uploadRow(row)}>
                  ↻
                </button>
              ) : null}
            </div>
            <div className="nr-track thin" role="progressbar" aria-label={`Upload progress for ${row.file.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={row.status === "done" ? 100 : pct}>
              <div className={`nr-fill ${row.status === "done" ? "done" : ""} ${row.status === "failed" ? "failed" : ""}`} style={{ width: `${row.status === "done" ? 100 : pct}%` }} />
            </div>
          </div>
        );
      })}
      {rows.length ? (
        <button type="button" className="nr-btn primary" onClick={() => void uploadAll()}>
          Upload selected papers
        </button>
      ) : null}
    </section>
  );
}

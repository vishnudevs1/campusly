"use client";

import { useRef, useState } from "react";
import { downloadPercent, formatBytes, type DownloadState } from "@/lib/note-download";

export function DownloadProgress({
  title,
  fileUrl,
  onPreview,
}: {
  title: string;
  fileUrl: string;
  onPreview?: () => void;
}) {
  const [state, setState] = useState<DownloadState>("idle");
  const [received, setReceived] = useState(0);
  const [total, setTotal] = useState(0);
  const chunks = useRef<Uint8Array[]>([]);
  const abort = useRef<AbortController | null>(null);
  const offset = useRef(0);

  async function run(fromResume: boolean) {
    setState(fromResume ? "resumed" : "downloading");
    abort.current = new AbortController();
    try {
      if (!total) {
        const head = await fetch(fileUrl, { method: "HEAD" });
        setTotal(Number(head.headers.get("content-length") || 0));
      }
      const res = await fetch(fileUrl, {
        headers: { range: `bytes=${offset.current}-` },
        signal: abort.current.signal,
      });
      if (!res.ok && res.status !== 206) throw new Error("download failed");
      const reader = res.body?.getReader();
      if (!reader) throw new Error("no body");
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.current.push(value);
          offset.current += value.length;
          setReceived(offset.current);
        }
      }
      const blob = new Blob(chunks.current as BlobPart[], { type: "application/pdf" });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `${title}.pdf`;
      a.click();
      setState("done");
    } catch (error) {
      if ((error as { name?: string }).name === "AbortError") {
        setState("paused");
        return;
      }
      setState("failed");
    }
  }

  const pct = downloadPercent(received, total || received || 1);
  if (state === "idle") {
    return (
      <button className="nr-btn" type="button" data-testid="start-download" onClick={() => void run(false)}>
        Download
      </button>
    );
  }

  return (
    <section className="nr nr-card nr-download" data-download={state} data-testid="download-progress">
      <div className="nr-row nr-between">
        <div className="nr-grow">
          <div className="nr-sm-title">{title}</div>
          <div className="nr-meta" style={{ marginTop: 2 }} aria-live="polite">
            {state === "paused"
              ? "Paused"
              : state === "resumed"
                ? `Resuming from ${pct}%`
                : state === "failed"
                  ? "Failed"
                  : state === "done"
                    ? "Saved to downloads"
                    : "Downloading"}
          </div>
        </div>
        {state !== "failed" ? <div className="nr-pct">{pct}%</div> : <span className="nr-tag nr-danger">Failed</span>}
      </div>
      <div className="nr-track" role="progressbar" aria-label="Download progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div
          className={`nr-fill ${state === "paused" ? "paused" : ""} ${state === "failed" ? "failed" : ""} ${state === "done" ? "done" : ""}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="nr-row nr-between">
        <span className="nr-mono">
          {formatBytes(received)} / {formatBytes(total || received)}
        </span>
        {state === "downloading" || state === "resumed" ? (
          <button
            type="button"
            className="nr-btn small"
            data-action="pause"
            onClick={() => abort.current?.abort()}
          >
            Pause
          </button>
        ) : null}
        {state === "paused" ? (
          <button type="button" className="nr-btn small" data-action="resume" onClick={() => void run(true)}>
            Resume
          </button>
        ) : null}
      </div>
      {state === "resumed" ? (
        <div className="nr-notice nr-warning">
          <span>On slow data — we&apos;ll keep going in the background</span>
        </div>
      ) : null}
      {state === "failed" ? (
        <>
          <div className="nr-row">
            <svg className="nr-mascot" viewBox="0 0 256 256" width="56" height="56" aria-hidden>
              <use href="/art/mascot-sprite.svg#mascot-curious" />
            </svg>
            <div className="nr-grow">
              <div className="nr-sm-title">The connection dropped.</div>
              <div className="nr-meta">No worries, we kept what you already downloaded.</div>
            </div>
          </div>
          <div className="nr-row">
            <button type="button" className="nr-btn primary fill" data-action="retry" onClick={() => void run(true)}>
              Retry
            </button>
            {onPreview ? (
              <button type="button" className="nr-btn fill" onClick={onPreview}>
                Preview instead
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

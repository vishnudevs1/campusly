"use client";

import { useEffect, useState } from "react";

type Notice = {
  id: string;
  title: string;
  summary: string;
  status: string;
  badge: string;
  category: string;
  group_key: string | null;
  calendar_label: string | null;
  important: boolean;
  date_start: string | null;
  approx_label: string | null;
  low_confidence: string[];
  duplicate_of: string | null;
};

export function NoticeBoard({ canReview, canPublishOfficial }: { canReview: boolean; canPublishOfficial: boolean }) {
  const [published, setPublished] = useState<Notice[]>([]);
  const [queue, setQueue] = useState<Notice[]>([]);
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const pub = await fetch("/api/notices");
    const pubData = (await pub.json()) as { items?: Notice[] };
    setPublished(pubData.items ?? []);
    if (canReview) {
      const draft = await fetch("/api/notices?queue=1");
      const draftData = (await draft.json()) as { items?: Notice[] };
      setQueue(draftData.items ?? []);
    }
  }

  useEffect(() => {
    void load();
  }, [canReview]);

  async function submit(file?: File) {
    setError("");
    const form = new FormData();
    form.set("text", text);
    form.set("url", url);
    if (file) form.set("file", file);
    const res = await fetch("/api/notices", { method: "POST", body: form });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(data.error || "Could not save");
      return;
    }
    setText("");
    setUrl("");
    await load();
  }

  const groups = [...new Set(queue.map((item) => item.group_key || "Inbox"))];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <form
        className="card"
        data-testid="notice-submit"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <strong>Share a notice</strong>
        <textarea
          className="field textarea"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste the notice text"
          aria-label="Notice text"
        />
        <input
          className="field"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://vgu.ac.in/..."
          aria-label="Notice link"
        />
        <input
          className="field"
          type="file"
          accept="image/*,application/pdf"
          aria-label="Notice photo or PDF"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void submit(file);
          }}
        />
        {canPublishOfficial ? <p className="caption">Approved faculty posts can be marked official after review.</p> : <p className="caption muted">Student posts stay Student-submitted until a reviewer publishes them.</p>}
        {error ? <div className="alert">{error}</div> : null}
        <button className="btn btn-primary" type="submit">
          Send for review
        </button>
      </form>
      {canReview
        ? groups.map((group) => (
            <section key={group} className="card" data-testid="notice-review">
              <div className="eyebrow">{group}</div>
              {queue
                .filter((item) => (item.group_key || "Inbox") === group)
                .map((item) => (
                  <article key={item.id} style={{ marginTop: 12, fontWeight: item.important ? 700 : 400 }}>
                    <div className="space">
                      <strong>{item.title}</strong>
                      <span className="chip">{item.badge}</span>
                    </div>
                    <p className="caption muted">
                      {item.calendar_label || item.summary} · {item.approx_label || item.date_start || "date unconfirmed"}
                    </p>
                    {item.low_confidence?.length ? <p className="caption">Confirm highlighted dates before publishing.</p> : null}
                    {item.duplicate_of ? <p className="caption">Possible duplicate of an existing notice.</p> : null}
                    <div className="row">
                      {item.duplicate_of ? (
                        <button
                          className="btn btn-secondary"
                          type="button"
                          onClick={() =>
                            void fetch(`/api/notices/${item.id}`, {
                              method: "POST",
                              headers: { "content-type": "application/json" },
                              body: JSON.stringify({ action: "merge" }),
                            }).then(() => load())
                          }
                        >
                          Merge duplicates
                        </button>
                      ) : (
                      <button
                        className="btn btn-secondary"
                        type="button"
                        onClick={() =>
                          void fetch(`/api/notices/${item.id}`, {
                            method: "POST",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({ action: "publish", datesConfirmed: true }),
                          }).then(() => load())
                        }
                      >
                        Publish
                      </button>
                      )}
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() =>
                          void fetch(`/api/notices/${item.id}`, {
                            method: "POST",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({ action: "reject", reason: "Not a campus notice" }),
                          }).then(() => load())
                        }
                      >
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
            </section>
          ))
        : null}
      {published.length === 0 && !canReview ? (
        <div className="empty card">
          <strong>No notices yet</strong>
          <p>Got an official notice? Paste the text or drop a photo and share it with campus.</p>
        </div>
      ) : null}
      {published.map((item) => (
        <article key={item.id} className="card">
          <span className="chip">{item.badge}</span>
          <h2 className="h3">{item.title}</h2>
          <p className="secondary">{item.summary}</p>
        </article>
      ))}
    </div>
  );
}

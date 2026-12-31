"use client";

import { useEffect, useState } from "react";

type Book = {
  id: string;
  title: string;
  starts_at: string;
  status: string;
  library_name: string | null;
};

export function LibraryBoard({ initialItems = [] }: { initialItems?: Book[] }) {
  const [items, setItems] = useState<Book[]>(initialItems);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [confirm, setConfirm] = useState(false);

  async function load() {
    const res = await fetch("/api/library");
    const data = (await res.json()) as { items?: Book[] };
    setItems(data.items ?? []);
  }

  useEffect(() => {
    if (initialItems.length === 0) void load();
  }, [initialItems.length]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <form
        className="card"
        data-testid="library-form"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          void fetch("/api/library", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title, dueAt, issuedAt }),
          }).then(() => {
            setTitle("");
            setConfirm(false);
            return load();
          });
        }}
      >
        <strong>Add a borrowed book</strong>
        <input
          className="field"
          type="file"
          accept="image/*"
          aria-label="Library slip photo"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const form = new FormData();
            form.set("file", file);
            void fetch("/api/library", { method: "POST", body: form })
              .then((res) => res.json())
              .then((data: { title?: string; dueAt?: string; issuedAt?: string }) => {
                if (data.title) setTitle(data.title);
                if (data.dueAt) setDueAt(data.dueAt.slice(0, 16));
                if (data.issuedAt) setIssuedAt(data.issuedAt.slice(0, 16));
                setConfirm(true);
              });
          }}
        />
        <input className="field" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Book title" required />
        <input className="field" value={issuedAt} onChange={(event) => setIssuedAt(event.target.value)} type="datetime-local" aria-label="Issue date" />
        <input className="field" value={dueAt} onChange={(event) => setDueAt(event.target.value)} type="datetime-local" required aria-label="Due date" />
        {confirm ? <p className="caption">Check the OCR dates before saving.</p> : null}
        <button className="btn btn-primary" type="submit">
          Save book
        </button>
      </form>
      {items.map((item) => (
        <article key={item.id} className="card">
          <div className="space">
            <strong>{item.title}</strong>
            <span className="chip">{item.status}</span>
          </div>
          <p className="caption muted">
            {item.library_name || "VGU Central Library"} · due {new Date(item.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
          </p>
          {item.status !== "returned" ? (
            <div className="row">
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() =>
                  void fetch(`/api/library/${item.id}`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "returned" }),
                  }).then(() => load())
                }
              >
                Returned
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => {
                  const next = prompt("New due date (YYYY-MM-DD)");
                  if (!next) return;
                  void fetch(`/api/library/${item.id}`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "renewed", dueAt: `${next}T09:00:00+05:30` }),
                  }).then(() => load());
                }}
              >
                Renewed
              </button>
            </div>
          ) : null}
        </article>
      ))}
    </div>
  );
}

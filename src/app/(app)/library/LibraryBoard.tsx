"use client";

import { useEffect, useState } from "react";
import { ymdInZone } from "@/lib/calendar-month";

type Book = {
  id: string;
  title: string;
  starts_at: string | Date;
  status: string;
  library_name: string | null;
};

export function LibraryBoard({ initialItems = [] }: { initialItems?: Book[] }) {
  const [items, setItems] = useState<Book[]>(initialItems);
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const [renewFor, setRenewFor] = useState<string | null>(null);
  const [renewDate, setRenewDate] = useState("");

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
          }).then(async (res) => {
            if (!res.ok) {
              const data = (await res.json().catch(() => ({}))) as { error?: string };
              setError(data.error || "That didn't save — give it another go.");
              return;
            }
            setError("");
            setTitle("");
            setIssuedAt("");
            setDueAt("");
            setConfirm(false);
            await load();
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
        <label className="label">
          Book title
          <input className="field" style={{ marginTop: 6 }} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Book title" required />
        </label>
        <label className="label">
          Issued on (optional)
          <input className="field" style={{ marginTop: 6 }} value={issuedAt} onChange={(event) => setIssuedAt(event.target.value)} type="datetime-local" />
        </label>
        <label className="label">
          Due date
          <input className="field" style={{ marginTop: 6 }} value={dueAt} onChange={(event) => setDueAt(event.target.value)} type="datetime-local" required />
        </label>
        {confirm ? <p className="caption">Check the OCR dates before saving.</p> : null}
        {error ? (
          <div className="alert" role="alert">
            {error}
          </div>
        ) : null}
        <button className="btn btn-primary" type="submit">
          Save book
        </button>
      </form>
      {items.length === 0 ? (
        <div className="empty card">
          <strong>No library drama yet</strong>
          <p>Add a borrowed book or snap the slip and we&apos;ll ping you before it&apos;s due.</p>
        </div>
      ) : null}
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
                  setRenewFor(renewFor === item.id ? null : item.id);
                  setRenewDate(ymdInZone(item.starts_at));
                }}
              >
                Renewed
              </button>
            </div>
          ) : null}
          {item.status !== "returned" && renewFor === item.id ? (
            <form
              className="row"
              style={{ marginTop: 8 }}
              onSubmit={(event) => {
                event.preventDefault();
                if (!renewDate) return;
                void fetch(`/api/library/${item.id}`, {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ action: "renewed", dueAt: `${renewDate}T09:00:00+05:30` }),
                }).then(() => {
                  setRenewFor(null);
                  return load();
                });
              }}
            >
              <input
                className="field"
                type="date"
                value={renewDate}
                onChange={(event) => setRenewDate(event.target.value)}
                aria-label={`New due date for ${item.title}`}
                style={{ maxWidth: 200 }}
              />
              <button className="btn btn-primary" type="submit">
                Save new due date
              </button>
            </form>
          ) : null}
        </article>
      ))}
    </div>
  );
}

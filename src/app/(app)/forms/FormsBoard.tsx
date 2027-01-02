"use client";

import { useEffect, useState } from "react";

type FormItem = {
  id: string;
  title: string;
  url: string;
  deadline: string;
  note: string;
  trusted: boolean;
  filled: boolean;
  done: number;
  total: number;
  mine: boolean;
};

export function FormsBoard() {
  const [items, setItems] = useState<FormItem[]>([]);
  const [warning, setWarning] = useState("Never enter your password, OTP or bank PIN in a form.");
  const [canPostCampus, setCanPostCampus] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/forms");
    const data = (await res.json()) as { items?: FormItem[]; warning?: string; canPostCampus?: boolean };
    setItems(data.items ?? []);
    if (data.warning) setWarning(data.warning);
    setCanPostCampus(Boolean(data.canPostCampus));
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <p className="alert" data-testid="form-warning">
        {warning}
      </p>
      <form
        className="card"
        data-testid="form-create"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          const formEl = event.currentTarget;
          const form = new FormData(formEl);
          void fetch("/api/forms", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              title: form.get("title"),
              url: form.get("url"),
              deadline: form.get("deadline"),
              note: form.get("note"),
              personal: form.get("personal") === "on" || !canPostCampus,
              audience: form.get("audience") || "everyone",
            }),
          }).then(async (res) => {
            const data = (await res.json()) as { error?: string };
            if (!res.ok) setError(data.error || "Could not save");
            else {
              setError("");
              formEl.reset();
            }
            await load();
          });
        }}
      >
        <strong>{canPostCampus ? "Post a campus form" : "Add a personal form"}</strong>
        <label className="label">
          Form title
          <input className="field" style={{ marginTop: 6 }} name="title" placeholder="Hostel form" required />
        </label>
        <label className="label">
          Form link
          <input className="field" style={{ marginTop: 6 }} name="url" type="url" placeholder="https://forms.gle/..." required />
        </label>
        <label className="label">
          Deadline
          <input className="field" style={{ marginTop: 6 }} name="deadline" type="datetime-local" required />
        </label>
        <label className="label">
          Note (optional)
          <textarea className="field textarea" style={{ marginTop: 6 }} name="note" placeholder="Who needs to fill it, what to bring" />
        </label>
        {canPostCampus ? (
          <select className="field" name="audience" defaultValue="everyone">
            <option value="everyone">Everyone</option>
            <option value="batch">My batch</option>
          </select>
        ) : (
          <label className="caption">
            <input type="checkbox" name="personal" defaultChecked /> Personal reminder
          </label>
        )}
        {error ? <div className="alert">{error}</div> : null}
        <button className="btn btn-primary" type="submit">
          Save form
        </button>
      </form>
      {items.length === 0 ? (
        <div className="empty card">
          <strong>No forms on your plate 🎉</strong>
          <p>Add a personal reminder, or drop a campus form for everyone.</p>
        </div>
      ) : null}
      {items.map((item) => (
        <article key={item.id} className="card" data-testid="form-card">
          <div className="space">
            <strong>{item.title}</strong>
            {item.trusted ? <span className="chip chip-on">Trusted form</span> : null}
          </div>
          <p className="caption muted">
            Due {new Date(item.deadline).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {item.done}/{item.total} filled
          </p>
          {item.note ? <p className="secondary">{item.note}</p> : null}
          <div className="row">
            <a className="btn btn-secondary" href={item.url} target="_blank" rel="noreferrer">
              Open form
            </a>
            {!item.filled ? (
              <button
                className="btn btn-primary"
                type="button"
                onClick={() =>
                  void fetch(`/api/forms/${item.id}`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "filled" }),
                  }).then(() => load())
                }
              >
                I&apos;ve filled it
              </button>
            ) : (
              <span className="chip">Filled</span>
            )}
            {item.mine ? (
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() =>
                  void fetch(`/api/forms/${item.id}`, {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ action: "nudge" }),
                  }).then(() => load())
                }
              >
                Nudge once
              </button>
            ) : null}
          </div>
        </article>
      ))}
    </div>
  );
}

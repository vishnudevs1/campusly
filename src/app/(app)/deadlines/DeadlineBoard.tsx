"use client";

import { useState } from "react";
import { RemindMeButton } from "@/components/RemindMeButton";

type Item = {
  id: string;
  title: string;
  kind: string;
  subject: string | null;
  due_at: string;
  confirm_count: number;
  pinned: boolean;
};

export function DeadlineBoard({ initial }: { initial: Item[] }) {
  const [items, setItems] = useState(initial);
  const [history, setHistory] = useState<Record<string, string>>({});

  async function act(payload: Record<string, unknown>) {
    await fetch("/api/deadlines", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const res = await fetch("/api/deadlines");
    const data = (await res.json()) as { items: Item[] };
    setItems(data.items);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
      <form
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void act({
            title: form.get("title"),
            kind: form.get("kind"),
            subject: form.get("subject"),
            dueAt: form.get("dueAt"),
          });
          event.currentTarget.reset();
        }}
      >
        <strong>Add a date</strong>
        <input className="field" name="title" placeholder="DSA Mid-Sem" required />
        <select className="field" name="kind" defaultValue="exam">
          <option value="exam">Exam</option>
          <option value="assignment">Assignment</option>
          <option value="timetable">Timetable</option>
          <option value="registration">Registration</option>
        </select>
        <input className="field" name="subject" placeholder="Subject" />
        <input className="field" name="dueAt" type="datetime-local" required />
        <button className="btn btn-primary" type="submit">
          Save deadline
        </button>
      </form>
      {items.map((item) => (
        <article key={item.id} className="card" data-testid="deadline-card">
          <div className="caption muted">
            {item.kind.toUpperCase()} · {item.subject ?? "General"} · {item.confirm_count} confirmed
          </div>
          <strong>{item.title}</strong>
          <div className="caption">{new Date(item.due_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</div>
          <div className="row" style={{ marginTop: 8 }}>
            <RemindMeButton
              title={item.title}
              startsAt={item.due_at}
              kind={item.kind === "exam" ? "Exam" : "Assignment/Deadline"}
              sourceKind="deadline"
              sourceId={item.id}
            />
            <button className="btn btn-secondary" type="button" onClick={() => void act({ action: "confirm", id: item.id })}>
              Confirm
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => void act({ action: item.pinned ? "unpin" : "pin", id: item.id })}
            >
              {item.pinned ? "Unpin" : "Pin to Home"}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() =>
                void fetch(`/api/deadlines/${item.id}/history`)
                  .then((r) => r.json())
                  .then((d: { items: Array<{ editor: string; after_title: string }> }) =>
                    setHistory((prev) => ({
                      ...prev,
                      [item.id]: d.items.map((row) => `${row.editor}: ${row.after_title}`).join(" · ") || "No edits yet",
                    })),
                  )
              }
            >
              Edit history
            </button>
          </div>
          {history[item.id] ? <p className="caption muted">{history[item.id]}</p> : null}
        </article>
      ))}
    </div>
  );
}

"use client";

import { useState } from "react";

export function AdminImport() {
  const [status, setStatus] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <form
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void fetch("/api/admin/import", { method: "POST", body: form })
            .then((r) => r.json())
            .then((d: { created?: string[]; error?: string }) => setStatus(d.error ?? `Imported ${d.created?.length ?? 0} notes`));
        }}
      >
        <strong>Notes and PYQs</strong>
        <input className="field" name="branch" defaultValue="CS" />
        <input className="field" name="semester" defaultValue="4" />
        <input className="field" name="subject" defaultValue="DSA" />
        <select className="field" name="kind" defaultValue="pyq">
          <option value="note">Note</option>
          <option value="pyq">PYQ</option>
        </select>
        <input type="file" name="files" multiple accept=".pdf,image/*" />
        <button className="btn btn-primary" type="submit">
          Import files
        </button>
      </form>
      <form
        className="card"
        style={{ display: "flex", flexDirection: "column", gap: 8 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const title = String(form.get("title") || "");
          const startsAt = String(form.get("startsAt") || "");
          void fetch("/api/admin/import", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              events: [{ title, startsAt, place: form.get("place"), category: "Study group", official: false }],
            }),
          })
            .then((r) => r.json())
            .then((d: { created?: string[]; error?: string }) => setStatus(d.error ?? `Imported ${d.created?.length ?? 0} events`));
        }}
      >
        <strong>Event import</strong>
        <input className="field" name="title" placeholder="Study group" required />
        <input className="field" name="startsAt" type="datetime-local" required />
        <input className="field" name="place" defaultValue="Library lawn" />
        <button className="btn btn-primary" type="submit">
          Import event
        </button>
      </form>
      {status ? <p className="caption">{status}</p> : null}
    </div>
  );
}

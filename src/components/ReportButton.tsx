"use client";

import { useState } from "react";
import { REPORT_CATEGORIES } from "@/lib/grievance";

export function ReportButton({ targetKind, targetId, label = "Report" }: { targetKind: string; targetId: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [ticket, setTicket] = useState("");
  return (
    <div>
      <button className="btn btn-ghost" type="button" onClick={() => setOpen((value) => !value)}>
        {label}
      </button>
      {open ? (
        <form
          className="card"
          style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void fetch("/api/reports", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                targetKind,
                targetId,
                category: data.get("category"),
                reason: data.get("reason"),
              }),
            })
              .then((res) => res.json())
              .then((body: { ticketId?: string }) => setTicket(body.ticketId ?? ""));
          }}
        >
          <select className="field" name="category" defaultValue="spam" aria-label="Report category">
            {REPORT_CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
          <input className="field" name="reason" placeholder="What happened?" />
          <button className="btn btn-secondary" type="submit">
            Send report
          </button>
          {ticket ? <p className="caption">Acknowledged · ticket {ticket}</p> : null}
        </form>
      ) : null}
    </div>
  );
}

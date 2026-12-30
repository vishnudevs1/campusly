"use client";

import { useState } from "react";
import { REPORT_CATEGORIES } from "@/lib/grievance";

export function GrievanceForm() {
  const [ticket, setTicket] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      className="card"
      data-testid="grievance-form"
      style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void fetch("/api/grievance", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ category: data.get("category"), reason: data.get("reason") }),
        })
          .then(async (res) => {
            const body = (await res.json()) as { ticketId?: string; error?: string };
            if (!res.ok) {
              setError(body.error || "Sign in to send a grievance");
              return;
            }
            setError("");
            setTicket(body.ticketId ?? "");
          })
          .catch(() => setError("Could not send"));
      }}
    >
      <strong>Send a grievance</strong>
      <p className="caption muted">Goes to the admin reports queue. Acknowledge within 24 hours, resolve within 15 days.</p>
      <select className="field" name="category" defaultValue="other" aria-label="Grievance category">
        {REPORT_CATEGORIES.map((category) => (
          <option key={category}>{category}</option>
        ))}
      </select>
      <textarea className="field textarea" name="reason" placeholder="What happened?" required aria-label="Grievance details" />
      <button className="btn btn-secondary" type="submit">
        Submit grievance
      </button>
      {ticket ? <p className="caption">Acknowledged · ticket {ticket} · 24h / 15d SLA</p> : null}
      {error ? <p className="alert">{error}</p> : null}
    </form>
  );
}

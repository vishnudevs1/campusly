"use client";

import { useState } from "react";

export function RsvpButtons({ eventId, initial }: { eventId: string; initial?: string | null }) {
  const [status, setStatus] = useState(initial ?? "");

  async function rsvp(next: string) {
    setStatus(next);
    await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "rsvp", eventId, status: next }),
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <button className="btn btn-primary" onClick={() => void rsvp("going")}>
        {status === "going" ? "✓ Going" : "Going"}
      </button>
      <button className="btn btn-secondary" onClick={() => void rsvp("interested")}>
        Interested
      </button>
      <a className="btn btn-secondary" href={`/api/events/${eventId}/ics`}>
        Add to calendar (.ics)
      </a>
    </div>
  );
}

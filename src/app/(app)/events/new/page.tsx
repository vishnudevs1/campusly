"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/BackLink";

export default function NewEventPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  async function onSubmit(formData: FormData) {
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: formData.get("title"),
        description: formData.get("description"),
        startsAt: formData.get("startsAt"),
        place: formData.get("place"),
        campus: formData.get("campus"),
        category: formData.get("category"),
        attachedSnippetId: formData.get("attachedSnippetId"),
      }),
    });
    const data = (await res.json()) as { id?: string; error?: string };
    if (!res.ok || !data.id) {
      setError(data.error ?? "Could not save");
      return;
    }
    router.push(`/events/${data.id}`);
  }
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <BackLink href="/events" label="Back to Events" />
      <form action={onSubmit} className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <h1 className="h2">Create Campus Event</h1>
        <p className="caption muted">Events appear on the campus calendar after an admin or moderator approves them.</p>
        <label className="label">
          Event name
          <input className="field" name="title" placeholder="Study group or club meetup" required />
        </label>
        <div className="grid-2">
          <label className="label">
            Date & start
            <input className="field" name="startsAt" type="datetime-local" required />
          </label>
          <label className="label">
            Category
            <select className="field" name="category" defaultValue="Tech">
              {["Hackathons", "Tech", "Cultural", "Workshops", "Study group", "Fest side event", "Meetup"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="label">
          Venue & map link
          <input className="field" name="place" defaultValue="VGU Innovation Hub, Jagatpura, Jaipur" />
        </label>
        <input type="hidden" name="campus" value="VGU Jaipur" />
        <label className="label">
          Attach snippet
          <input className="field" name="attachedSnippetId" placeholder="Optional snippet ID" />
        </label>
        <textarea className="field textarea" name="description" placeholder="Agenda" />
        {error ? <div className="alert">{error}</div> : null}
        <div className="space">
          <span className="caption muted">Visibility: VGU Jaipur · RSVP ON</span>
          <div className="row">
            <button className="btn btn-secondary" type="button">
              Save draft
            </button>
            <button className="btn btn-primary" type="submit">
              Publish event
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

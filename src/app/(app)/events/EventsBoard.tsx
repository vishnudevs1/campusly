"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EVENT_CHIPS, eventMatchesChip } from "@/lib/event-filter";
import { formatDayHeading, formatEventSpan } from "@/lib/format";

export type EventCard = {
  id: string;
  title: string;
  starts_at: string;
  place: string;
  campus: string;
  category: string;
  going: number;
  attached_snippet_id: string | null;
  ends_at: string | null;
  multi_day: boolean;
  official: boolean;
};

export function EventsBoard({
  events,
  rsvps,
}: {
  events: EventCard[];
  rsvps: Array<{ event_id: string; status: string }>;
}) {
  const [chip, setChip] = useState<(typeof EVENT_CHIPS)[number]>("All VGU");
  const visible = useMemo(() => events.filter((event) => eventMatchesChip(event, chip)), [events, chip]);
  const groups = new Map<string, EventCard[]>();
  for (const event of visible) {
    const key = new Date(event.starts_at).toDateString();
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return (
    <>
      <div className="events-toolbar">
        <div className="view-switch">
          <span className="on">List</span>
          <span>Gallery</span>
          <span>Calendar</span>
        </div>
      </div>
      <div className="tabs" data-testid="event-chips">
        {EVENT_CHIPS.map((value) => (
          <button key={value} type="button" className={chip === value ? "on" : ""} onClick={() => setChip(value)}>
            {value}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <div className="empty card">
          <strong>No events in {chip}</strong>
          <p>Try another category or host a meetup.</p>
        </div>
      ) : null}
      {[...groups.entries()].map(([day, list]) => {
        const heading = formatDayHeading(list[0]!.starts_at);
        return (
          <section key={day} style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 16 }}>
            <div>
              <strong>{heading.label}</strong>
              <div className="caption muted">{heading.sub}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {list.map((event) => {
                const mine = rsvps.find((r) => r.event_id === event.id);
                return (
                  <article key={event.id} className="card space">
                    <div>
                      <div className="caption muted">
                        {formatEventSpan(event.starts_at, event.multi_day ? event.ends_at : null)} · {event.category.toUpperCase()} · {event.campus.toUpperCase()}
                      </div>
                      <Link href={`/events/${event.id}`}>
                        <h2 className="h3">{event.title}</h2>
                      </Link>
                      <div className="muted caption">
                        {event.place} · {event.going} going
                        {event.multi_day ? " · Multi-day" : ""}
                        {event.attached_snippet_id ? " · snippet attached" : ""}
                      </div>
                    </div>
                    <span className="chip">{mine ? (mine.status === "going" ? "✓ Going" : "Interested") : "RSVP"}</span>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

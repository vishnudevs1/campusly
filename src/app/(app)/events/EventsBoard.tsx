"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { EventArt, eventTone } from "@/components/events/EventArt";
import { EVENT_CHIPS, eventMatchesChip } from "@/lib/event-filter";
import { eventPhase, eventStatusLabel } from "@/lib/event-status";
import { formatEventSpan } from "@/lib/format";

export type EventCard = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  place: string;
  campus: string;
  category: string;
  going: number;
  host: string | null;
  source_url: string | null;
  attached_snippet_id: string | null;
  multi_day: boolean;
  official: boolean;
};

function eventTime(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

function matchesQuery(event: EventCard, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [event.title, event.place, event.host ?? "", event.category, event.description]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

export function EventsBoard({
  events,
  rsvps,
}: {
  events: EventCard[];
  rsvps: Array<{ event_id: string; status: string }>;
}) {
  const [chip, setChip] = useState<(typeof EVENT_CHIPS)[number]>("All VGU");
  const [query, setQuery] = useState("");
  const visible = useMemo(
    () => events.filter((event) => eventMatchesChip(event, chip) && matchesQuery(event, query)),
    [events, chip, query],
  );
  const featured = visible.find((event) => eventPhase(event.starts_at, event.ends_at) !== "ended") ?? visible[0] ?? null;
  const rest = featured ? visible.filter((event) => event.id !== featured.id) : visible;
  const rsvpFor = (id: string) => rsvps.find((rsvp) => rsvp.event_id === id)?.status ?? "";

  return (
    <>
      <div className="ev-toolbar">
        <label className="ev-search">
          <Search size={16} aria-hidden />
          <span className="ev-sr">Search events</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search events, venues, hosts"
          />
        </label>
      </div>
      <div className="tabs ev-chips" data-testid="event-chips">
        {EVENT_CHIPS.map((value) => (
          <button key={value} type="button" className={chip === value ? "on" : ""} onClick={() => setChip(value)}>
            {value}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="empty card ev-empty">
          <strong>
            {query.trim() ? `No events match “${query.trim()}”` : `No events in ${chip}`}
          </strong>
          <p>Try another category, clear the search, or host a meetup.</p>
          <Link href="/events/new" className="btn btn-primary">
            Host event
          </Link>
        </div>
      ) : null}

      {featured ? (
        <Link
          href={`/events/${featured.id}`}
          className={`ev-featured${eventPhase(featured.starts_at, featured.ends_at) === "ended" ? " ended" : ""}`}
          data-tone={eventTone(featured.category)}
        >
          <EventArt title={featured.title} category={featured.category} startsAt={featured.starts_at} size="hero" />
          <div className="ev-featured-copy">
            <span className="ev-kicker">
              {eventPhase(featured.starts_at, featured.ends_at) === "ended" ? "Recently held" : "Next up at VGU"}
              {" · "}
              {featured.category}
            </span>
            <h2 className="ev-featured-title">{featured.title}</h2>
            <p className="ev-featured-desc">{featured.description}</p>
            <div className="ev-featured-meta">
              <span>{formatEventSpan(featured.starts_at, featured.multi_day ? featured.ends_at : null)}</span>
              <span className="ev-dot" aria-hidden />
              <span>{featured.place}</span>
              <span className="ev-dot" aria-hidden />
              <span>{featured.going} going</span>
              {featured.host ? (
                <>
                  <span className="ev-dot" aria-hidden />
                  <span>{featured.host}</span>
                </>
              ) : null}
            </div>
            <span className="ev-featured-cta">
              View event <ArrowRight size={16} aria-hidden />
            </span>
          </div>
        </Link>
      ) : null}

      {rest.length > 0 ? (
        <div className="ev-grid">
          {rest.map((event) => {
            const mine = rsvpFor(event.id);
            const ended = eventPhase(event.starts_at, event.ends_at) === "ended";
            return (
              <article key={event.id} className={`ev-card${ended ? " ended" : ""}`} data-tone={eventTone(event.category)}>
                <Link href={`/events/${event.id}`} className="ev-card-link">
                  <EventArt title={event.title} category={event.category} startsAt={event.starts_at} size="card" />
                  <div className="ev-card-body">
                    <div className="ev-card-kicker">
                      <span>{event.official ? "VGU" : "Student"}</span>
                      <span className="ev-dot" aria-hidden />
                      <span>{event.multi_day ? "Multi-day" : event.category}</span>
                      {!ended ? (
                        <span className="ev-card-status" suppressHydrationWarning>
                          {eventStatusLabel(event.starts_at, event.ends_at)}
                        </span>
                      ) : (
                        <span className="ev-card-status ended">Ended</span>
                      )}
                    </div>
                    <h2 className="ev-card-title">{event.title}</h2>
                    <div className="ev-card-meta">
                      <span className="ev-card-time">{eventTime(event.starts_at)}</span>
                      <span className="ev-card-place">
                        <MapPin size={14} aria-hidden /> {event.place}
                      </span>
                    </div>
                    <div className="ev-card-foot">
                      <span className="ev-card-going">{event.going} going</span>
                      {mine ? (
                        <span className="ev-card-mine">
                          {mine === "going" ? "✓ You're going" : "✓ Interested"}
                        </span>
                      ) : (
                        <span className="ev-card-cue">
                          RSVP <ArrowRight size={14} aria-hidden />
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

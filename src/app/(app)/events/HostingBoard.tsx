import Link from "next/link";
import { EventArt } from "@/components/events/EventArt";
import { formatEventSpan } from "@/lib/format";

export type HostedEvent = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  place: string;
  category: string;
  official: boolean;
  approval_status: string;
  going: number;
  interested: number;
  attendees: Array<{ name: string; status: string }>;
};

const STATUS_LABEL: Record<string, string> = {
  approved: "Published",
  pending: "In review",
  rejected: "Needs changes",
};

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function HostingBoard({ events }: { events: HostedEvent[] }) {
  if (events.length === 0) {
    return (
      <div className="empty card ev-empty">
        <strong>You haven&apos;t hosted an event yet</strong>
        <p>Publish a meetup and its RSVPs, attendees, and status show up here.</p>
        <Link href="/events/new" className="btn btn-primary">
          Host event
        </Link>
      </div>
    );
  }
  const totals = events.reduce(
    (sum, event) => ({
      going: sum.going + event.going,
      interested: sum.interested + event.interested,
      published: sum.published + (event.approval_status === "approved" ? 1 : 0),
    }),
    { going: 0, interested: 0, published: 0 },
  );
  return (
    <div className="ev-hosting" data-testid="hosting-board">
      <div className="ev-stats">
        <div className="ev-stat">
          <span className="ev-stat-label">Events</span>
          <strong className="ev-stat-value">{events.length}</strong>
          <span className="caption muted">{totals.published} published</span>
        </div>
        <div className="ev-stat">
          <span className="ev-stat-label">Going</span>
          <strong className="ev-stat-value">{totals.going}</strong>
          <span className="caption muted">across all events</span>
        </div>
        <div className="ev-stat">
          <span className="ev-stat-label">Interested</span>
          <strong className="ev-stat-value">{totals.interested}</strong>
          <span className="caption muted">to nudge later</span>
        </div>
      </div>
      <div className="ev-hosting-list">
        {events.map((event) => {
          const status = STATUS_LABEL[event.approval_status] ?? event.approval_status;
          const going = event.attendees.filter((person) => person.status === "going");
          return (
            <article key={event.id} className="ev-host-card">
              <Link href={`/events/${event.id}`} className="ev-host-main">
                <EventArt title={event.title} category={event.category} startsAt={event.starts_at} size="mini" />
                <div className="ev-host-copy">
                  <span className="ev-kicker">
                    <span className={`ev-status-chip ${event.approval_status}`}>{status}</span>
                    <span className="ev-dot" aria-hidden />
                    {event.category}
                  </span>
                  <h2 className="ev-host-title">{event.title}</h2>
                  <span className="caption muted">
                    {formatEventSpan(event.starts_at, event.ends_at)} · {event.place}
                  </span>
                </div>
              </Link>
              <div className="ev-host-side">
                <div className="ev-host-numbers">
                  <div>
                    <strong>{event.going}</strong>
                    <span className="caption muted">going</span>
                  </div>
                  <div>
                    <strong>{event.interested}</strong>
                    <span className="caption muted">interested</span>
                  </div>
                </div>
                <div className="ev-host-people" aria-label={`${event.going} attendees going`}>
                  {going.slice(0, 5).map((person) => (
                    <span key={person.name} className="avatar avatar-sm" title={person.name}>
                      {initialsOf(person.name)}
                    </span>
                  ))}
                  {event.going > 5 ? <span className="caption muted">+{event.going - Math.min(going.length, 5)}</span> : null}
                  {event.going === 0 ? <span className="caption muted">No RSVPs yet</span> : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

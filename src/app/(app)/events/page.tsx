import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { formatDayHeading, formatEventSpan } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const user = await getSessionUser();
  const events = await sql<{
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
    source_url: string | null;
  }>("select * from events where college_id = 'col-vgu' order by starts_at asc");
  const rsvps = user
    ? await sql<{ event_id: string; status: string }>("select event_id, status from rsvps where user_id = $1", [
        user.id,
      ])
    : [];
  const groups = new Map<string, typeof events>();
  for (const event of events) {
    const key = new Date(event.starts_at).toDateString();
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return (
    <div className="page">
      <PageHeader
        icon="events"
        tone="events"
        eyebrow="VGU Jaipur calendar"
        title="VGU Events"
        actionHref="/events/new"
        actionLabel="+ Host event"
        tabs={
          <>
            {["All VGU", "Hackathons", "Tech", "Cultural", "Workshops", "Unofficial"].map((c) => (
              <span key={c} className={c === "All VGU" ? "on" : ""}>
                {c}
              </span>
            ))}
          </>
        }
      />
      <div className="caption" style={{ color: "var(--color-accent)" }}>
        My RSVPs ({rsvps.length})
      </div>
      {events.length === 0 ? (
        <div className="empty card">
          <strong>No campus events yet</strong>
          <p>Host the first meetup for your VGU batch.</p>
        </div>
      ) : null}
      {[...groups.entries()].map(([day, list]) => {
        const heading = formatDayHeading(list[0].starts_at);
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
    </div>
  );
}

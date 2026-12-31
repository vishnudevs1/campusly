import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { EventsBoard, type EventCard } from "./EventsBoard";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const user = await getSessionUser();
  const events = await sql<EventCard>(
    `select id, title, starts_at, place, campus, category, going, attached_snippet_id, ends_at, multi_day, official
     from events where college_id = 'col-vgu' order by starts_at asc`,
  );
  const rsvps = user
    ? await sql<{ event_id: string; status: string }>("select event_id, status from rsvps where user_id = $1", [user.id])
    : [];
  return (
    <div className="page page-events">
      <PageHeader
        icon="events"
        tone="events"
        eyebrow="VGU Jaipur calendar"
        title="VGU Events"
        actionHref="/events/new"
        actionLabel="+ Host event"
      />
      <div className="caption" style={{ color: "var(--color-accent)" }}>
        My RSVPs ({rsvps.length})
      </div>
      {events.length === 0 ? (
        <div className="empty card">
          <strong>No campus events yet</strong>
          <p>Host the first meetup for your VGU batch.</p>
        </div>
      ) : (
        <EventsBoard events={events} rsvps={rsvps} />
      )}
    </div>
  );
}

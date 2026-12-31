import { ApprovalQueue } from "@/components/ApprovalQueue";
import { PageHeader } from "@/components/PageHeader";
import { canApproveContent } from "@/lib/content-approval";
import { sql, sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { EventsBoard, type EventCard } from "./EventsBoard";

export const dynamic = "force-dynamic";

export default async function EventsPage() {
  const user = await getSessionUser();
  const events = await sql<EventCard>(
    `select id, title, starts_at, place, campus, category, going, attached_snippet_id, ends_at, multi_day, official
     from events where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false
     order by starts_at asc`,
  );
  const canApprove = user ? await canApproveContent(user) : false;
  const pending = canApprove
    ? await sqlAs<{ id: string; title: string; starts_at: string; place: string; author: string }>(
        { id: user!.id, role: "admin" },
        `select e.id, e.title, e.starts_at, e.place, u.name as author
         from events e join users u on u.id = e.author_id
         where e.college_id = 'col-vgu' and e.approval_status = 'pending' and e.deleted_at is null and e.hidden = false
         order by e.created_at desc limit 20`,
      )
    : [];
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
      <ApprovalQueue
        title="Pending events"
        description="Approved events are published to the campus calendar."
        api="/api/events"
        items={pending.map((event) => ({
          id: event.id,
          title: event.title,
          meta: `${new Date(event.starts_at).toLocaleString("en-IN")} · ${event.place} · ${event.author}`,
        }))}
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

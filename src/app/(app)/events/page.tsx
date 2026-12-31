import Link from "next/link";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { PageHeader } from "@/components/PageHeader";
import { canApproveContent } from "@/lib/content-approval";
import { sql, sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { EventsBoard, type EventCard } from "./EventsBoard";

export const dynamic = "force-dynamic";

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "rsvps" ? "rsvps" : "all";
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
  const visibleEvents = tab === "rsvps" ? events.filter((event) => rsvps.some((rsvp) => rsvp.event_id === event.id)) : events;
  return (
    <div className="page page-events">
      <PageHeader
        icon="events"
        tone="events"
        eyebrow="VGU Jaipur calendar"
        title="VGU Events"
        actionHref="/events/new"
        actionLabel="+ Host event"
        tabs={
          <>
            <Link href="/events" className={tab === "all" ? "on" : ""}>
              All events
            </Link>
            <Link href="/events?tab=rsvps" className={tab === "rsvps" ? "on" : ""}>
              My RSVPs ({rsvps.length})
            </Link>
          </>
        }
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
      {visibleEvents.length === 0 ? (
        <div className="empty card">
          <strong>{tab === "rsvps" ? "No RSVPs yet" : "No campus events yet"}</strong>
          <p>{tab === "rsvps" ? "RSVP to a campus event and it will show up here." : "Host the first meetup for your VGU batch."}</p>
          <Link href={tab === "rsvps" ? "/events" : "/events/new"} className="btn btn-primary">
            {tab === "rsvps" ? "Browse events" : "Host event"}
          </Link>
        </div>
      ) : (
        <EventsBoard events={visibleEvents} rsvps={rsvps} />
      )}
    </div>
  );
}

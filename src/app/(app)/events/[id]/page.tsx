import Link from "next/link";
import { notFound } from "next/navigation";
import { ChatPanelLazy } from "@/components/ChatPanelLazy";
import { RemindMeButton } from "@/components/RemindMeButton";
import { EventPhotoWall } from "@/components/EventPhotoWall";
import { RsvpButtons } from "@/components/RsvpButtons";
import { canApproveContent } from "@/lib/content-approval";
import { sql } from "@/lib/db";
import { formatEventSpan } from "@/lib/format";
import { getSessionUser } from "@/lib/session";
import { UNIFEST_PROGRAMME } from "@/seed/vgu-events";

export const dynamic = "force-dynamic";

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const rows = await sql<{
    id: string;
    title: string;
    description: string;
    starts_at: string;
    ends_at: string | null;
    place: string;
    campus: string;
    category: string;
    going: number;
    attached_snippet_id: string | null;
    source_url: string | null;
    host: string | null;
    multi_day: boolean;
    author_id: string;
    approval_status: string;
  }>("select * from events where id = $1", [id]);
  const event = rows[0];
  if (!event) notFound();
  if (event.approval_status !== "approved") {
    const canView = Boolean(user && (user.id === event.author_id || (await canApproveContent(user))));
    if (!canView) notFound();
  }
  const snippet = event.attached_snippet_id
    ? (
        await sql<{ id: string; title: string; code: string; stars: number; forks: number; language: string }>(
          "select id, title, code, stars, forks, language from snippets where id = $1",
          [event.attached_snippet_id],
        )
      )[0]
    : null;
  const thread = (
    await sql<{ id: string }>(
      "select id from conversations where item_kind = 'event' and item_id = $1 order by id asc limit 1",
      [id],
    )
  )[0];
  const days = event.multi_day
    ? await sql<{ id: string; day_date: string; label: string; summary: string }>(
        "select id, day_date::text as day_date, label, summary from event_days where event_id = $1 order by sort_order, day_date",
        [id],
      )
    : [];
  const slots = event.multi_day
    ? await sql<{ id: string; day_id: string; time_label: string; title: string; venue: string; detail: string }>(
        "select id, day_id, time_label, title, venue, detail from event_slots where event_id = $1 order by sort_order",
        [id],
      )
    : [];
  const venues = await sql<{ id: string; name: string; detail: string }>(
    "select id, name, detail from event_venues where event_id = $1 order by sort_order",
    [id],
  );
  const photos = event.multi_day
    ? await sql<{ id: string; image_url: string | null; upload_id: string | null; caption: string }>(
        "select id, image_url, upload_id, caption from event_photos where event_id = $1 order by created_at desc",
        [id],
      )
    : [];

  return (
    <div className="page detail-grid">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Link href="/events" className="caption muted">
          ← Back to Events
        </Link>
        {event.approval_status !== "approved" ? (
          <div className="alert">
            This event is {event.approval_status} and will not appear on the Events page until a moderator approves it.
          </div>
        ) : null}
        <div className="caption muted">Events / VGU / {event.title}</div>
        <section className="hero-event">
          <div className="space">
            <span className="caption" style={{ color: "var(--coral)" }}>
              {formatEventSpan(event.starts_at, event.ends_at)}
            </span>
            <span className="caption muted">{event.category.toUpperCase()} · VGU JAIPUR</span>
          </div>
          <h1 className="h1" style={{ marginTop: 16 }}>
            {event.title}
          </h1>
          <p className="muted">
            {event.place} · {event.campus}
          </p>
        </section>
        <div className="grid-2">
          <div className="card">
            <div className="eyebrow">Venue</div>
            <strong>{event.place}</strong>
            <div className="caption muted">{event.campus}</div>
          </div>
          <div className="card">
            <div className="eyebrow">Hosted by</div>
            <strong>{event.host || "VGU"}</strong>
            {event.source_url ? (
              <a
                className="caption"
                style={{ color: "var(--color-accent)", display: "inline-block", marginTop: 6 }}
                href={event.source_url}
                target="_blank"
                rel="noreferrer"
                data-testid="event-source"
              >
                Source ↗
              </a>
            ) : null}
          </div>
        </div>
        <section>
          <div className="eyebrow">About</div>
          <p className="secondary" style={{ marginTop: 8 }}>
            {event.description}
          </p>
        </section>
        {days.length > 0 ? (
          <section data-testid="day-schedule">
            <div className="eyebrow">Day-by-day schedule</div>
            <div className="day-schedule">
              {days.map((day) => (
                <article key={day.id} className="card">
                  <div className="caption" style={{ color: "var(--color-accent)" }}>
                    {new Date(`${day.day_date}T00:00:00+05:30`).toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      timeZone: "Asia/Kolkata",
                    })}
                  </div>
                  <strong>{day.label}</strong>
                  <p className="caption muted">{day.summary}</p>
                  <div className="day-slots">
                    {slots
                      .filter((slot) => slot.day_id === day.id)
                      .map((slot) => (
                        <div key={slot.id}>
                          <div className="caption mono">{slot.time_label}</div>
                          <div>{slot.title}</div>
                          <div className="caption muted">{slot.venue}</div>
                          {slot.detail ? <p className="caption secondary">{slot.detail}</p> : null}
                        </div>
                      ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}
        {event.id === "evt-unifest" ? (
          <section data-testid="unifest-programme">
            <div className="eyebrow">28 events in the brochure</div>
            <ol className="programme-list">
              {UNIFEST_PROGRAMME.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </section>
        ) : null}
        {venues.length > 0 ? (
          <section data-testid="event-venues">
            <div className="eyebrow">Venues</div>
            <div className="grid-2" style={{ marginTop: 8 }}>
              {venues.map((venue) => (
                <article key={venue.id} className="card">
                  <strong>{venue.name}</strong>
                  <p className="caption muted">{venue.detail}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}
        {event.multi_day ? <EventPhotoWall eventId={event.id} photos={photos} canPost={Boolean(user)} /> : null}
        {snippet ? (
          <Link href={`/snippets/${snippet.id}`} className="card" style={{ background: "var(--lime-soft)" }}>
            <div className="caption" style={{ color: "var(--lime-ink)" }}>
              ATTACHED STARTER SNIPPET · {snippet.language.toUpperCase()}
            </div>
            <strong>{snippet.title}</strong>
            <div className="caption muted">
              ★ {snippet.stars} stars · ⑂ {snippet.forks} forks · Tap to open →
            </div>
          </Link>
        ) : null}
        {thread ? (
          <ChatPanelLazy conversationId={thread.id} title="Q&A" subtitle="Event thread" canPost={Boolean(user)} />
        ) : null}
      </div>
      <aside style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="eyebrow">RSVP</div>
        <RsvpButtons eventId={event.id} />
        {user ? (
          <RemindMeButton title={event.title} startsAt={event.starts_at} kind="Event" sourceKind="event" sourceId={event.id} />
        ) : null}
        <Link href={`/share/events/${event.id}`} className="btn btn-secondary">
          Copy WhatsApp share link
        </Link>
        <div className="caption muted">{event.going} going</div>
      </aside>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CalendarDays, MapPin, User } from "lucide-react";
import { ChatPanelLazy } from "@/components/ChatPanelLazy";
import { RemindMeButton } from "@/components/RemindMeButton";
import { EventArt } from "@/components/events/EventArt";
import { EventCountdown } from "@/components/events/EventCountdown";
import { EventPhotoWall } from "@/components/EventPhotoWall";
import { EventRegistration } from "@/components/events/EventRegistration";
import { canApproveContent } from "@/lib/content-approval";
import { sql } from "@/lib/db";
import { eventPhase, eventStatusLabel } from "@/lib/event-status";
import { qrMatrix, ticketCode } from "@/lib/event-ticket";
import { formatEventSpan } from "@/lib/format";
import { getSessionUser } from "@/lib/session";
import { UNIFEST_PROGRAMME } from "@/seed/vgu-events";

export const dynamic = "force-dynamic";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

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
    official: boolean;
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
  const goingRows = await sql<{ name: string }>(
    `select u.name from rsvps r join users u on u.id = r.user_id
     where r.event_id = $1 and r.status = 'going' order by u.name asc limit 12`,
    [id],
  );
  const myRsvp = user
    ? (
        await sql<{ status: string }>("select status from rsvps where event_id = $1 and user_id = $2", [id, user.id])
      )[0]?.status ?? ""
    : "";
  const goingCount = Math.max(event.going, goingRows.length);
  const active = eventPhase(event.starts_at, event.ends_at) !== "ended";
  const initialStatus = eventStatusLabel(event.starts_at, event.ends_at);
  const passCode = user ? ticketCode(event.id, user.id) : "";
  const pass = user ? { code: passCode, qr: qrMatrix(passCode) } : null;
  const isAuthor = Boolean(user && user.id === event.author_id);
  const hostName = event.host || "VGU Jaipur";

  return (
    <div className="page ev-detail" data-tone="coral">
      <div className="ev-crumbs">
        <Link href="/events" className="back-link">
          ← Back to Events
        </Link>
        <span className="caption muted">
          Events / VGU / {event.title}
        </span>
      </div>
      {event.approval_status !== "approved" ? (
        <div className="alert">
          This event is {event.approval_status} and will not appear on the Events page until a moderator approves it.
        </div>
      ) : null}

      <header className="ev-hero">
        <EventArt title={event.title} category={event.category} startsAt={event.starts_at} size="hero" />
        <div className="ev-hero-copy">
          <div className="ev-hero-kicker">
            <span className="ev-pill">{event.category}</span>
            <span className="ev-pill subtle">{event.official ? "VGU campus" : "Student hosted"}</span>
            {event.multi_day ? <span className="ev-pill subtle">Multi-day</span> : null}
          </div>
          <h1 className="ev-hero-title">{event.title}</h1>
          <div className="ev-hero-meta">
            <span className="ev-meta-item">
              <CalendarDays size={16} aria-hidden />
              {formatEventSpan(event.starts_at, event.ends_at)}
            </span>
            <span className="ev-meta-item">
              <MapPin size={16} aria-hidden />
              {event.place} · {event.campus}
            </span>
            <span className="ev-meta-item">
              <User size={16} aria-hidden />
              {hostName}
            </span>
          </div>
          {event.source_url ? (
            <a
              className="ev-source"
              href={event.source_url}
              target="_blank"
              rel="noreferrer"
              data-testid="event-source"
            >
              Official source <ArrowUpRight size={14} aria-hidden />
            </a>
          ) : null}
        </div>
      </header>

      <div className="ev-detail-body">
        <div className="ev-detail-main">
          <section className="ev-section">
            <div className="eyebrow">About</div>
            <p className="ev-about">{event.description}</p>
          </section>

          {days.length > 0 ? (
            <section data-testid="day-schedule" className="ev-section">
              <div className="eyebrow">Day-by-day schedule</div>
              <div className="ev-schedule">
                {days.map((day) => (
                  <article key={day.id} className="ev-day">
                    <div className="ev-day-head">
                      <span className="ev-day-date">
                        {new Date(`${day.day_date}T00:00:00+05:30`).toLocaleDateString("en-IN", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          timeZone: "Asia/Kolkata",
                        })}
                      </span>
                      <strong>{day.label}</strong>
                      <p className="caption muted">{day.summary}</p>
                    </div>
                    <div className="ev-slots">
                      {slots
                        .filter((slot) => slot.day_id === day.id)
                        .map((slot) => (
                          <div key={slot.id} className="ev-slot">
                            <div className="ev-slot-time">{slot.time_label}</div>
                            <div className="ev-slot-body">
                              <strong>{slot.title}</strong>
                              <div className="caption muted">{slot.venue}</div>
                              {slot.detail ? <p className="caption secondary">{slot.detail}</p> : null}
                            </div>
                          </div>
                        ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {event.id === "evt-unifest" ? (
            <section data-testid="unifest-programme" className="ev-section">
              <div className="eyebrow">28 events in the brochure</div>
              <ol className="programme-list">
                {UNIFEST_PROGRAMME.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            </section>
          ) : null}

          {venues.length > 0 ? (
            <section data-testid="event-venues" className="ev-section">
              <div className="eyebrow">Venues</div>
              <div className="ev-venues">
                {venues.map((venue) => (
                  <article key={venue.id} className="ev-venue">
                    <strong>{venue.name}</strong>
                    <p className="caption muted">{venue.detail}</p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {event.multi_day ? <EventPhotoWall eventId={event.id} photos={photos} canPost={Boolean(user)} /> : null}

          {snippet ? (
            <Link href={`/snippets/${snippet.id}`} className="ev-snippet-card">
              <div className="caption ev-snippet-kicker">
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

        <aside className="ev-detail-side">
          <div className="ev-panel">
            <div className="ev-panel-head">
              <span className="eyebrow">Registration</span>
              <EventCountdown startsAt={event.starts_at} endsAt={event.ends_at} initial={initialStatus} />
            </div>
            <EventRegistration
              eventId={event.id}
              initial={myRsvp}
              pass={pass}
              event={{ title: event.title, startsAt: event.starts_at, place: event.place, going: goingCount }}
              attendee={user?.name ?? ""}
              signedIn={Boolean(user)}
              active={active}
            />
          </div>

          {user ? (
            <RemindMeButton title={event.title} startsAt={event.starts_at} kind="Event" sourceKind="event" sourceId={event.id} />
          ) : null}
          <Link href={`/share/events/${event.id}`} className="btn btn-secondary">
            Copy WhatsApp share link
          </Link>

          <div className="ev-panel ev-attendees">
            <div className="eyebrow">{goingCount} going</div>
            {goingRows.length > 0 ? (
              <div className="ev-attendee-row">
                {goingRows.slice(0, 6).map((person) => (
                  <span key={person.name} className="avatar avatar-sm" title={person.name}>
                    {initialsOf(person.name)}
                  </span>
                ))}
                {goingCount > 6 ? <span className="caption muted">+{goingCount - 6}</span> : null}
              </div>
            ) : (
              <p className="caption muted">Be the first to RSVP.</p>
            )}
          </div>

          {isAuthor ? (
            <Link href="/events?tab=hosting" className="ev-organiser-link">
              Organiser view · registrations & RSVPs →
            </Link>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

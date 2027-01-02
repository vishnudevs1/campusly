import Link from "next/link";
import { CalendarDays, MapPin, User } from "lucide-react";
import { EventArt, eventTone } from "@/components/events/EventArt";
import { formatEventSpan } from "@/lib/format";

type PublicEvent = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  place: string;
  campus: string;
  category: string;
  host: string | null;
  source_url: string | null;
  multi_day: boolean;
  days: Array<{ id: string; day_date: string; label: string; summary: string }>;
  slots: Array<{ id: string; day_id: string; time_label: string; title: string; venue: string; detail: string }>;
  venues: Array<{ id: string; name: string; detail: string }>;
  photos: Array<{ id: string; image_url: string | null; upload_id: string | null; caption: string }>;
  programme: readonly string[];
};

export function PublicEventView({ event }: { event: PublicEvent }) {
  return (
    <article className="share ev-public" data-testid="public-event" data-tone={eventTone(event.category)}>
      <header className="ev-hero">
        <EventArt title={event.title} category={event.category} startsAt={event.starts_at} size="hero" />
        <div className="ev-hero-copy">
          <div className="ev-hero-kicker">
            <span className="ev-pill">{event.category}</span>
            {event.multi_day ? <span className="ev-pill subtle">Multi-day</span> : null}
            <span className="ev-pill subtle">{event.campus}</span>
          </div>
          <h1 className="ev-hero-title">{event.title}</h1>
          <div className="ev-hero-meta">
            <span className="ev-meta-item">
              <CalendarDays size={16} aria-hidden />
              {formatEventSpan(event.starts_at, event.ends_at)}
            </span>
            <span className="ev-meta-item">
              <MapPin size={16} aria-hidden />
              {event.place}
            </span>
            <span className="ev-meta-item">
              <User size={16} aria-hidden />
              {event.host || "VGU"}
            </span>
          </div>
          {event.source_url ? (
            <a href={event.source_url} target="_blank" rel="noreferrer" data-testid="event-source" className="ev-source">
              Official source ↗
            </a>
          ) : null}
          <Link href="/sign-in" className="btn btn-primary" style={{ marginTop: 4 }}>
            Sign in to RSVP
          </Link>
        </div>
      </header>
      <p className="ev-about">{event.description}</p>
      {event.days.length > 0 ? (
        <section data-testid="day-schedule" className="ev-section">
          <div className="eyebrow">Day-by-day schedule</div>
          <div className="ev-schedule">
            {event.days.map((day) => (
              <article key={day.id} className="ev-day">
                <div className="ev-day-head">
                  <strong>{day.label}</strong>
                  <p className="caption muted">{day.summary}</p>
                </div>
                <div className="ev-slots">
                  {event.slots
                    .filter((slot) => slot.day_id === day.id)
                    .map((slot) => (
                      <div key={slot.id} className="ev-slot">
                        <div className="ev-slot-time">{slot.time_label}</div>
                        <div className="ev-slot-body">
                          <strong>{slot.title}</strong>
                          <div className="caption muted">{slot.venue}</div>
                        </div>
                      </div>
                    ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {event.programme.length > 0 ? (
        <section data-testid="unifest-programme" className="ev-section">
          <div className="eyebrow">28 events in the brochure</div>
          <ol className="programme-list">
            {event.programme.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
      ) : null}
      {event.venues.length > 0 ? (
        <section data-testid="event-venues" className="ev-section">
          <div className="eyebrow">Venues</div>
          <div className="ev-venues">
            {event.venues.map((venue) => (
              <article key={venue.id} className="ev-venue">
                <strong>{venue.name}</strong>
                <p className="caption muted">{venue.detail}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {event.multi_day ? (
        <section data-testid="photo-wall" className="ev-section">
          <div className="eyebrow">Photo wall</div>
          <div className="photo-wall">
            {event.photos.map((photo) => {
              const src = photo.upload_id ? `/api/files/${photo.upload_id}` : photo.image_url;
              if (!src) return null;
              return (
                <figure key={photo.id} className="photo-tile">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={photo.caption || "Festival photo"} />
                  <figcaption className="caption muted">{photo.caption}</figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ) : null}
    </article>
  );
}

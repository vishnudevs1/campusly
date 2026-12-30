import Link from "next/link";
import { formatEventSpan } from "@/lib/format";

type PublicEvent = {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  ends_at: string | null;
  place: string;
  campus: string;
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
    <article className="share" data-testid="public-event">
      <div className="hero-event">
        <div className="caption">{formatEventSpan(event.starts_at, event.ends_at)}</div>
        <h1 className="h1">{event.title}</h1>
        <p>
          {event.place} · {event.campus}
        </p>
      </div>
      <p>{event.description}</p>
      <p className="muted">Hosted by {event.host || "VGU"}</p>
      {event.source_url ? (
        <a href={event.source_url} target="_blank" rel="noreferrer" data-testid="event-source">
          Source ↗
        </a>
      ) : null}
      {event.days.length > 0 ? (
        <section data-testid="day-schedule">
          <div className="eyebrow">Day-by-day schedule</div>
          <div className="day-schedule">
            {event.days.map((day) => (
              <article key={day.id} className="card">
                <strong>{day.label}</strong>
                <p className="caption muted">{day.summary}</p>
                {event.slots
                  .filter((slot) => slot.day_id === day.id)
                  .map((slot) => (
                    <div key={slot.id} className="day-slots">
                      <div className="caption">{slot.time_label}</div>
                      <div>{slot.title}</div>
                      <div className="caption muted">{slot.venue}</div>
                    </div>
                  ))}
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {event.programme.length > 0 ? (
        <section data-testid="unifest-programme">
          <div className="eyebrow">28 events in the brochure</div>
          <ol className="programme-list">
            {event.programme.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
      ) : null}
      {event.venues.length > 0 ? (
        <section data-testid="event-venues">
          <div className="eyebrow">Venues</div>
          {event.venues.map((venue) => (
            <article key={venue.id} className="card" style={{ marginTop: 8 }}>
              <strong>{venue.name}</strong>
              <p className="caption muted">{venue.detail}</p>
            </article>
          ))}
        </section>
      ) : null}
      {event.multi_day ? (
        <section data-testid="photo-wall">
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
      <Link href="/sign-in" className="btn btn-primary">
        Sign in to RSVP
      </Link>
    </article>
  );
}

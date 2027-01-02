"use client";

import { useState } from "react";
import { Check, Clock, Ticket, Users } from "lucide-react";
import { EventPass } from "@/components/events/EventPass";
import type { QrMatrix } from "@/lib/event-ticket";
import { OptimisticAction } from "@/lib/optimistic";

export function EventRegistration({
  eventId,
  initial,
  pass,
  event,
  attendee,
  signedIn,
  active,
}: {
  eventId: string;
  initial: string;
  pass: { code: string; qr: QrMatrix } | null;
  event: { title: string; startsAt: string; place: string; going: number };
  attendee: string;
  signedIn: boolean;
  active: boolean;
}) {
  const [status, setStatus] = useState(initial);
  const goingCount = event.going + (status === "going" && initial !== "going" ? 1 : 0) - (status !== "going" && initial === "going" ? 1 : 0);

  async function rsvp(next: string) {
    const previous = status;
    await OptimisticAction.run({
      apply: () => setStatus(next),
      rollback: () => setStatus(previous),
      request: () =>
        fetch("/api/events", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "rsvp", eventId, status: next }),
        }),
      failMessage: "Could not update your RSVP. Try again.",
    });
  }

  return (
    <div className="ev-register">
      <div className="ev-register-state" data-status={status || "none"}>
        <span className="ev-register-icon" aria-hidden>
          {status === "going" ? <Ticket size={16} /> : status === "interested" ? <Clock size={16} /> : <Users size={16} />}
        </span>
        <div>
          <strong>
            {status === "going"
              ? "You're going"
              : status === "interested"
                ? "You're interested"
                : active
                  ? "Free entry · RSVP open"
                  : "This event has ended"}
          </strong>
          <div className="caption muted">
            {goingCount} going · no ticket fee
          </div>
        </div>
      </div>

      {active && signedIn ? (
        <>
          <button
            type="button"
            className={`btn ev-rsvp-primary${status === "going" ? " on" : ""}`}
            aria-pressed={status === "going"}
            onClick={() => void rsvp("going")}
          >
            {status === "going" ? (
              <>
                <Check size={16} aria-hidden /> Going
              </>
            ) : (
              "Going"
            )}
          </button>
          <button
            type="button"
            className={`btn btn-secondary${status === "interested" ? " on" : ""}`}
            aria-pressed={status === "interested"}
            onClick={() => void rsvp("interested")}
          >
            {status === "interested" ? (
              <>
                <Check size={16} aria-hidden /> Interested
              </>
            ) : (
              "Interested"
            )}
          </button>
        </>
      ) : null}
      {active && !signedIn ? (
        <a className="btn btn-primary" href="/sign-in">
          Sign in to RSVP
        </a>
      ) : null}

      {status === "going" && pass ? (
        <div className="ev-pass-reveal" role="status">
          <EventPass
            code={pass.code}
            qr={pass.qr}
            title={event.title}
            startsAt={event.startsAt}
            place={event.place}
            attendee={attendee}
          />
        </div>
      ) : null}

      <a className="btn btn-secondary" href={`/api/events/${eventId}/ics`}>
        Add to calendar (.ics)
      </a>
    </div>
  );
}

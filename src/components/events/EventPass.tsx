import type { QrMatrix } from "@/lib/event-ticket";
import { formatEventWhen } from "@/lib/format";

export function EventPass({
  code,
  qr,
  title,
  startsAt,
  place,
  attendee,
}: {
  code: string;
  qr: QrMatrix;
  title: string;
  startsAt: string;
  place: string;
  attendee: string;
}) {
  return (
    <div className="ev-pass" role="group" aria-label="Your RSVP confirmation" data-testid="event-pass">
      <div className="ev-pass-main">
        <div className="ev-pass-kicker">
          <span className="ev-pass-dot" aria-hidden />
          Campusly RSVP
        </div>
        <strong className="ev-pass-title">{title}</strong>
        <div className="ev-pass-meta">
          <span>{formatEventWhen(startsAt)}</span>
          <span>{place}</span>
          <span>{attendee}</span>
        </div>
      </div>
      <div className="ev-pass-stub">
        <div className="ev-pass-qr">
          <svg
            viewBox={`0 0 ${qr.size} ${qr.size}`}
            role="img"
            aria-label={`QR code for pass ${code}`}
            shapeRendering="crispEdges"
          >
            {qr.cells.map((cell) => (
              <rect
                key={cell}
                x={cell % qr.size}
                y={Math.floor(cell / qr.size)}
                width={1}
                height={1}
                fill="currentColor"
              />
            ))}
          </svg>
        </div>
        <div className="ev-pass-stub-copy">
          <code className="ev-pass-code">{code}</code>
          <span className="ev-pass-hint">Your RSVP confirmation</span>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";

export function TodayCircleCard({
  themeLabel,
  batchLabel,
  circleHref,
  shares,
  deadlines,
  events,
}: {
  themeLabel: string;
  batchLabel: string;
  circleHref: string;
  shares: Array<{ href: string; title: string; meta: string; kind: string; initials: string }>;
  deadlines: Array<{ title: string; when: string; left: string; urgent?: boolean }>;
  events: Array<{ title: string; when: string }>;
}) {
  return (
    <section className="nr nr-card nr-circle" data-theme="chai-sunset" data-testid="today-circle">
      <div className="nr-circle-head">
        <div className="nr-row nr-between">
          <span className="nr-meta" style={{ color: "var(--color-text-primary)", fontWeight: 500 }}>
            Today in your circle
          </span>
          <span className="nr-theme-dot">{themeLabel}</span>
        </div>
        <div className="nr-row nr-between">
          <div className="nr-title" style={{ font: "600 20px/26px var(--font-display)" }}>
            {batchLabel}
          </div>
          <Link href={circleHref} className="nr-btn icon" aria-label="Open your circle">
            →
          </Link>
        </div>
      </div>
      <div className="nr-circle-sec">
        <div className="nr-label">New shares · {shares.length}</div>
        {shares.length === 0 ? <p className="nr-meta">No new shares in your circle yet.</p> : null}
        {shares.map((share) => (
          <Link key={share.href} href={share.href} className="nr-row" style={{ gap: 10 }}>
            <span className="nr-avatar" aria-hidden>
              {share.initials}
            </span>
            <div className="nr-grow">
              <div className="nr-sm-title nr-truncate">{share.title}</div>
              <div className="nr-meta">{share.meta}</div>
            </div>
            <span className="nr-tag">{share.kind}</span>
          </Link>
        ))}
      </div>
      <div className="nr-circle-sec">
        <div className="nr-label">Upcoming deadlines · {deadlines.length}</div>
        {deadlines.length === 0 ? <p className="nr-meta">No upcoming deadlines.</p> : null}
        {deadlines.map((item) => (
          <div key={item.title} className="nr-deadline">
            <div className="nr-grow">
              <div className="nr-sm-title nr-truncate">{item.title}</div>
              <div className="nr-meta">{item.when}</div>
            </div>
            <span className={`nr-tag nr-count ${item.urgent ? "nr-danger" : ""}`}>{item.left}</span>
          </div>
        ))}
      </div>
      <div className="nr-circle-sec">
        <div className="nr-label">This week · student events</div>
        {events.length === 0 ? <p className="nr-meta">No student events this week.</p> : null}
        {events.map((event) => (
          <div key={event.title} className="nr-row">
            <div className="nr-grow nr-sm-title">{event.title}</div>
            <span className="nr-mono">{event.when}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

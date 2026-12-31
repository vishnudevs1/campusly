import Link from "next/link";
import { StartupCatalog, StartupLinks, type StartupRecord } from "@/lib/startups";

export function StartupLogo({
  startup,
  size = 56,
}: {
  startup: Pick<StartupRecord, "name" | "logo_upload_id">;
  size?: number;
}) {
  const src = StartupCatalog.logoUrl(startup);
  const initials = startup.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="startup-logo" src={src} alt="" width={size} height={size} />
    );
  }
  return (
    <span className="startup-logo startup-logo-fallback" style={{ width: size, height: size }} aria-hidden>
      {initials || "VG"}
    </span>
  );
}

export function StartupHiringLink({ startup }: { startup: Pick<StartupRecord, "hiring" | "careers_url" | "name"> }) {
  const href = StartupLinks.hiringHref(startup);
  if (!href) return null;
  return (
    <a className="chip chip-on startup-hiring" href={href} target="_blank" rel="noreferrer" data-testid="startup-hiring">
      We&apos;re hiring
    </a>
  );
}

export function StartupCard({
  startup,
  featured = false,
}: {
  startup: StartupRecord;
  featured?: boolean;
}) {
  return (
    <article className={`card startup-card${featured ? " startup-featured" : ""}`} data-testid={featured ? "startup-featured" : "startup-card"}>
      <div className="startup-card-main">
        <StartupLogo startup={startup} size={featured ? 72 : 56} />
        <div className="startup-card-copy">
          {featured ? <span className="tag tag-startup">FEATURED · {startup.category.toUpperCase()}</span> : null}
          <Link href={`/startups/${startup.id}`}>
            <h2 className={featured ? "h2" : "h3"}>{startup.name}</h2>
          </Link>
          <p className="secondary">{startup.one_liner}</p>
          <div className="row startup-meta">
            <span className="chip">{startup.stage}</span>
            {!featured ? <span className="chip">{startup.category}</span> : null}
            {startup.hiring ? <span className="chip">Hiring</span> : null}
          </div>
        </div>
      </div>
      <div className="startup-card-actions">
        <StartupHiringLink startup={startup} />
        <Link href={`/startups/${startup.id}`} className="caption">
          View startup →
        </Link>
      </div>
    </article>
  );
}

import Link from "next/link";
import { StartupCatalog, type StartupRecord } from "@/lib/startups";

export function StartupLogo({
  startup,
  size = 48,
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

export function StartupCard({ startup, featured = false }: { startup: StartupRecord; featured?: boolean }) {
  const founder = startup.members.find((member) => member.isFounder) ?? startup.members[0];
  const openRoles = startup.roles.filter((role) => role.isOpen).length;
  return (
    <article className={`card startup-card${featured ? " startup-featured" : ""}`} data-testid={featured ? "startup-featured" : "startup-card"}>
      {featured ? (
        <div className="space">
          <span className="caption startup-kicker">FEATURED · VGU INCUBATION</span>
          {startup.hiring ? <span className="chip startup-hiring-chip">Hiring · {openRoles} roles</span> : null}
        </div>
      ) : null}
      <div className="startup-card-main">
        <StartupLogo startup={startup} size={featured ? 56 : 44} />
        <div className="startup-card-copy">
          <div className="space">
            <Link href={StartupCatalog.href(startup)}>
              <h2 className={featured ? "h2" : "h3"}>{startup.name}</h2>
            </Link>
            {!featured && startup.hiring ? <span className="chip startup-hiring-chip">Hiring · {openRoles || 1}</span> : null}
          </div>
          {featured && founder ? (
            <div className="caption muted">
              {founder.name} · {founder.batch}
            </div>
          ) : null}
          <p className="secondary">{startup.one_liner}</p>
          <div className="row startup-meta">
            {!featured && founder ? (
              <span className="caption muted">
                {founder.name} · {founder.batch}
              </span>
            ) : null}
            <span className="chip">{startup.stage}</span>
            <span className="chip">{startup.category}</span>
          </div>
        </div>
      </div>
      {featured ? (
        <div className="startup-card-actions">
          <span className="caption muted">
            {startup.followers_count} followers · {startup.members.length} team
          </span>
          <Link href={StartupCatalog.href(startup)} className="btn btn-primary">
            Explore venture →
          </Link>
        </div>
      ) : null}
    </article>
  );
}

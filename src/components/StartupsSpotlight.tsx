import Link from "next/link";
import { Icon } from "@/components/Icon";
import type { StartupRecord } from "@/lib/startups";
import { StartupLogo } from "./StartupCard";

export function StartupsSpotlight({
  featured,
  hiringCount,
  total,
}: {
  featured: StartupRecord | null;
  hiringCount: number;
  total: number;
}) {
  return (
    <section className="card startup-spotlight" data-testid="startups-spotlight">
      <div className="space">
        <span className="caption startup-kicker">
          <Icon name="startups" size={16} tone="startups" /> VGU STARTUPS · FEATURED
        </span>
        <span className="chip startup-hiring-chip">{hiringCount} hiring</span>
      </div>
      {featured ? (
        <div className="startup-card-main">
          <StartupLogo startup={featured} size={44} />
          <div>
            <strong>{featured.name}</strong>
            <p className="caption muted">{featured.one_liner}</p>
          </div>
        </div>
      ) : (
        <p className="caption muted">Student ventures from VGU founders.</p>
      )}
      <div className="row">
        <Link href="/startups" className="btn btn-primary">
          Explore {total} startups
        </Link>
        <Link href="/startups/new" className="btn btn-secondary">
          + Submit
        </Link>
      </div>
    </section>
  );
}

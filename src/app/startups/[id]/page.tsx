import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { StartupHiringLink, StartupLogo } from "@/components/StartupCard";
import { APP_NAME } from "@/brand";
import { getSessionUser } from "@/lib/session";
import { StartupApproval, StartupCatalog, StartupFounders, StartupLinks } from "@/lib/startups";
import { FeatureStartupButton } from "./FeatureStartupButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const startup = await StartupCatalog.get(id);
  if (!startup || !StartupApproval.isPublic(startup)) return { title: APP_NAME };
  const description = startup.one_liner;
  return {
    title: `${startup.name} · VGU Startups · ${APP_NAME}`,
    description,
    openGraph: {
      title: startup.name,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: startup.name,
      description,
    },
  };
}

export default async function StartupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const startup = await StartupCatalog.get(id);
  if (!startup) notFound();
  const canDecide = user ? await StartupApproval.canDecide(user) : false;
  if (!StartupApproval.canView(startup, user, canDecide)) notFound();
  const socials = Object.entries(startup.socials).filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <div className="page page-startups startup-detail">
      <BackLink href="/startups" label="Back to Startups" />
      {startup.approval_status !== "approved" ? (
        <div className="alert">
          This startup is {startup.approval_status} and will not appear in the directory until a moderator approves it.
        </div>
      ) : null}
      <section className="card startup-hero">
        <StartupLogo startup={startup} size={80} />
        <div>
          <div className="row startup-meta">
            {startup.featured ? <span className="tag tag-startup">FEATURED</span> : null}
            <span className="chip">{startup.stage}</span>
            <span className="chip">{startup.category}</span>
            {startup.hiring ? <span className="chip">Hiring</span> : null}
          </div>
          <h1 className="h1">{startup.name}</h1>
          <p className="secondary">{startup.one_liner}</p>
        </div>
      </section>
      <div className="startup-detail-grid">
        <div className="startup-detail-main">
          <section>
            <div className="eyebrow">About</div>
            <p className="secondary" style={{ marginTop: 8 }}>
              {startup.description || startup.one_liner}
            </p>
          </section>
          <section>
            <div className="eyebrow">Founders</div>
            <div className="row" style={{ marginTop: 8 }}>
              {startup.founders.map((founder) => {
                const href = StartupFounders.profileHref(founder, user?.id);
                return href ? (
                  <Link key={`${founder.name}-${founder.userId}`} href={href} className="chip">
                    {founder.name}
                  </Link>
                ) : (
                  <span key={founder.name} className="chip">
                    {founder.name}
                  </span>
                );
              })}
            </div>
          </section>
          {startup.hiring && startup.open_roles.length > 0 ? (
            <section data-testid="startup-open-roles">
              <div className="eyebrow">Open roles</div>
              <div className="startup-roles">
                {startup.open_roles.map((role) => (
                  <a key={`${role.title}-${role.link}`} className="card space" href={role.link} target="_blank" rel="noreferrer">
                    <strong>{role.title}</strong>
                    <span className="caption">Apply ↗</span>
                  </a>
                ))}
              </div>
            </section>
          ) : null}
        </div>
        <aside className="startup-detail-side">
          <StartupHiringLink startup={startup} />
          {startup.website ? (
            <a className="btn btn-secondary" href={startup.website} target="_blank" rel="noreferrer">
              Website ↗
            </a>
          ) : null}
          {startup.contact ? (
            <a
              className="btn btn-secondary"
              href={StartupLinks.contactHref(startup.contact)}
              data-testid="startup-contact"
              {...(StartupLinks.isHttpUrl(startup.contact) ? { target: "_blank", rel: "noreferrer" } : {})}
            >
              Contact
            </a>
          ) : null}
          {socials.map(([network, href]) => (
            <a key={network} className="caption" href={href} target="_blank" rel="noreferrer">
              {network} ↗
            </a>
          ))}
          {user?.role === "admin" && StartupApproval.isPublic(startup) ? (
            <FeatureStartupButton startupId={startup.id} featured={startup.featured} />
          ) : null}
        </aside>
      </div>
    </div>
  );
}

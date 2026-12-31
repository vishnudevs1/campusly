import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StartupLogo } from "@/components/StartupCard";
import { APP_NAME } from "@/brand";
import { getSessionUser } from "@/lib/session";
import { StartupApproval, StartupCatalog, StartupLinks, StartupMembers } from "@/lib/startups";
import { FollowButton } from "../FollowButton";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const startup = await StartupCatalog.get(id);
  if (!startup || !StartupApproval.isPublic(startup)) return { title: APP_NAME };
  return {
    title: `${startup.name} · VGU Startups · ${APP_NAME}`,
    description: startup.one_liner,
    openGraph: { title: startup.name, description: startup.one_liner, type: "website" },
  };
}

export default async function StartupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const startup = await StartupCatalog.get(id, user?.id);
  if (!startup || !StartupApproval.canView(startup, user)) notFound();
  const openRoles = startup.roles.filter((role) => role.isOpen);
  const contact = startup.contact_email || startup.contact;

  return (
    <div className="page page-startups startup-detail">
      <div className="space">
        <Link href="/startups" className="caption muted">
          ← VGU Startups
        </Link>
        <span className="caption muted">Share</span>
      </div>
      {startup.approval_status !== "approved" ? (
        <div className="alert">
          This startup is {startup.approval_status.replace("_", " ")}.
          {startup.reviewer_note ? ` Reviewer note: ${startup.reviewer_note}` : ""}
        </div>
      ) : null}
      <section className="startup-banner">
        <div className="startup-card-main">
          <StartupLogo startup={startup} size={64} />
          <div>
            <div className="row">
              <h1 className="h1">{startup.name}</h1>
              {startup.hiring ? <span className="chip startup-hiring-chip">Hiring · {openRoles.length} open roles</span> : null}
            </div>
            <p className="secondary">{startup.one_liner}</p>
            <div className="caption muted">
              {startup.category} · {startup.stage}
              {startup.founded_year ? ` · Founded ${startup.founded_year}` : ""}
            </div>
          </div>
        </div>
        <div className="row">
          <FollowButton startupId={startup.id} following={Boolean(startup.following)} count={startup.followers_count} />
          {contact ? (
            <a className="btn btn-primary" href={StartupLinks.contactHref(contact)} data-testid="startup-contact">
              Contact founder
            </a>
          ) : null}
          {user && StartupApproval.canEdit(startup, user) ? (
            <Link href={`/startups/${startup.id}/edit`} className="btn btn-secondary">
              Edit
            </Link>
          ) : null}
        </div>
      </section>
      <div className="startup-detail-grid">
        <div className="startup-detail-main">
          <section>
            <div className="eyebrow">About {startup.name}</div>
            <p className="secondary" style={{ marginTop: 8 }}>
              {startup.description}
            </p>
          </section>
          {openRoles.length > 0 ? (
            <section data-testid="startup-open-roles">
              <div className="space">
                <div className="eyebrow">Open roles ({openRoles.length})</div>
                <span className="caption muted">Apply or reach out directly to the founders</span>
              </div>
              <div className="startup-roles">
                {openRoles.map((role) => (
                  <article key={role.id} className="card">
                    <strong>{role.title}</strong>
                    <div className="caption muted">
                      {[role.commitment, role.compensation].filter(Boolean).join(" · ")}
                    </div>
                    <a className="btn btn-secondary" href={StartupLinks.contactHref(role.applyUrlOrEmail)} target="_blank" rel="noreferrer">
                      Apply / Contact
                    </a>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
          {startup.updates.length > 0 ? (
            <section>
              <div className="eyebrow">Recent updates</div>
              <div className="startup-updates">
                {startup.updates.map((update) => (
                  <article key={update.id}>
                    <div className="caption muted">
                      {new Date(update.happenedOn).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                    </div>
                    <p>{update.body}</p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
        <aside className="startup-detail-side">
          <div className="eyebrow">Founders & Team</div>
          {startup.members.map((member) => {
            const href = StartupMembers.profileHref(member, user?.id);
            const body = (
              <>
                <strong>
                  {member.name} · {member.role}
                </strong>
                <div className="caption muted">{member.batch}</div>
              </>
            );
            return href ? (
              <Link key={member.id} href={href} className="card">
                {body}
              </Link>
            ) : (
              <div key={member.id} className="card">
                {body}
              </div>
            );
          })}
          <div className="eyebrow">Links</div>
          {startup.website ? (
            <a className="caption" href={startup.website} target="_blank" rel="noreferrer">
              {startup.website.replace(/^https?:\/\//, "")} ↗
            </a>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

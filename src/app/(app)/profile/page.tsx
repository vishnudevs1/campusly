import Link from "next/link";
import { FacultyBadge } from "@/components/FacultyBadge";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getSessionUser();
  if (!user) return null;
  const snippets = await sql<{ id: string; title: string; language: string; stars: number; forks: number }>(
    "select id, title, language, stars, forks from snippets order by created_at desc limit 4",
  );
  return (
    <div className="page page-profile" style={{ maxWidth: 800 }}>
      <PageHeader
        icon="profile"
        tone="plain"
        eyebrow="Your VGU batch identity"
        title="Profile"
        actionHref="/settings"
        actionLabel="Edit profile"
        tabs={
          <>
            <span className="on">Snippets (22)</span>
            <span>Notes (14)</span>
            <span>Saved (38)</span>
            <span>Events (11)</span>
          </>
        }
      />
      <div className="space">
        <div className="row">
          <span className="avatar" style={{ width: 56, height: 56, background: "var(--lilac)", color: "white" }}>
            {user.initials}
          </span>
          <div>
            <div className="row">
              <h1 className="h1">{user.name}</h1>
              <FacultyBadge role={user.role} />
              <span className="tag tag-code">@vishnuio</span>
            </div>
            <div className="muted">
              B.Tech CS · Sem {user.semester} · {user.college}
            </div>
            <p className="secondary">
              {user.bio ?? "Build Club VGU · Building agent commerce, x402 and VidhiScan AI."}
            </p>
            <div className="row caption" style={{ color: "var(--color-accent)" }}>
              <span>github.com/vishnuio ↗</span>
              <span>x.com/vishnuio ↗</span>
              <span>linkedin.com/in/vishnu ↗</span>
            </div>
          </div>
        </div>
      </div>
      <div className="grid-3">
        <div className="card stat-notes">
          <div className="h1">14</div>
          <div className="caption">NOTES & PYQS SHARED</div>
        </div>
        <div className="card stat-code">
          <div className="h1">22</div>
          <div className="caption">CODE SNIPPETS</div>
        </div>
        <div className="card stat-events">
          <div className="h1">11</div>
          <div className="caption">EVENTS ATTENDED</div>
        </div>
      </div>
      {snippets.map((snippet) => (
        <Link key={snippet.id} href={`/snippets/${snippet.id}`} className="card space">
          <div>
            <div className="caption" style={{ color: "var(--lime-ink)" }}>
              {snippet.language.toUpperCase()} · FORKED FROM ALOK
            </div>
            <strong>{snippet.title}</strong>
          </div>
          <span className="caption muted">
            ★ {snippet.stars} · ⑂ {snippet.forks}
          </span>
        </Link>
      ))}
    </div>
  );
}

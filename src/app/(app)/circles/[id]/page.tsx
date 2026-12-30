import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canViewCircle } from "@/lib/permissions";
import { resolveTheme } from "@/lib/theme";

export const dynamic = "force-dynamic";

export default async function CircleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await sql<{
    id: string;
    name: string;
    description: string | null;
    visibility: string;
    theme: string | null;
    member_count: number;
    lounge_id: string | null;
    snippet_count: number;
    event_count: number;
    note_count: number;
  }>("select * from circles where id = $1", [id]);
  const circle = rows[0];
  if (!circle) notFound();
  const user = await getSessionUser();
  if (!user) notFound();
  const member = await sql("select 1 from circle_members where circle_id = $1 and user_id = $2", [id, user.id]);
  if (circle.visibility !== "public" && member.length === 0) notFound();
  if (!canViewCircle({ visibility: circle.visibility, isMember: member.length > 0 })) notFound();
  return (
    <div className="page" data-theme={resolveTheme({ circleTheme: circle.theme })}>
      <div
        className="hero-event"
        style={{ background: "linear-gradient(135deg, var(--sky-soft), var(--lilac-soft))", minHeight: 120 }}
      />
      <div className="space">
        <div>
          <div className="row">
            <h1 className="h1">{circle.name}</h1>
            <span className="tag tag-code">{circle.visibility.toUpperCase()} · ADMIN</span>
          </div>
          <p className="muted">{circle.description}</p>
          <div className="caption muted">
            {circle.member_count} members · Led by Vishnu Kumar & Alok Kumar
          </div>
        </div>
        <div className="row">
          <Link href={circle.lounge_id ? `/chat/${circle.lounge_id}` : "/chat"} className="btn btn-primary">
            + Post in circle
          </Link>
          <button className="btn btn-secondary" aria-label="Circle settings">
            ⚙
          </button>
        </div>
      </div>
      <div className="tabs">
        <span className="on">Posts</span>
        <span>Notes ({circle.note_count})</span>
        <span>Snippets ({circle.snippet_count})</span>
        <span>Events ({circle.event_count})</span>
        <span>Members ({circle.member_count})</span>
      </div>
      <article className="card" style={{ background: "var(--lilac-soft)" }}>
        <div className="caption" style={{ color: "var(--coral)" }}>
          PINNED BY VISHNU KUMAR
        </div>
        <strong>Welcome to VGU Builders! Drop your GitHub + what you&apos;re shipping for Jan 10 Hackathon</strong>
        <p className="muted">Starter repo, Base Sepolia faucet links, and mentor office hours are all pinned in Notes.</p>
      </article>
      <article className="card">
        <div className="space caption muted">
          <span>ALOK KUMAR · 3H AGO</span>
          <span className="tag tag-code">SOLIDITY SNIPPET</span>
        </div>
        <Link href="/snippets/snip-x402">
          <h2 className="h3">Minimal x402 Payment Gate for Campus Event Tickets</h2>
        </Link>
        <pre className="code">contract EventPass {"{"} mapping(address =&gt; bool) public hasTicket; function rsvp() external payable ... {"}"}</pre>
        <div className="actions">
          <span>★ 28 stars</span>
          <span>⑂ 9 forks</span>
          <span>💬 5 comments</span>
        </div>
      </article>
    </div>
  );
}

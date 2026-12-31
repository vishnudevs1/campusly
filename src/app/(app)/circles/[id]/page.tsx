import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/BackLink";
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
  const notes = await sql<{ id: string; title: string; body: string; kind: string; author: string; created_at: string }>(
    `select n.id, n.title, n.body, n.kind, u.name as author, n.created_at
     from notes n join users u on u.id = n.author_id
     where n.circle_id = $1 and n.deleted_at is null and n.hidden = false
     order by n.created_at desc limit 5`,
    [id],
  );
  const snippets = await sql<{ id: string; title: string; language: string; code: string; author: string; created_at: string }>(
    `select s.id, s.title, s.language, s.code, u.name as author, s.created_at
     from snippets s join users u on u.id = s.author_id
     where s.circle_id = $1 and s.deleted_at is null and s.hidden = false
     order by s.created_at desc limit 5`,
    [id],
  );
  return (
    <div className="page" data-theme={resolveTheme({ circleTheme: circle.theme })}>
      <BackLink href="/circles" label="Back to Circles" />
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
            {circle.member_count} members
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
      {notes.length === 0 && snippets.length === 0 ? (
        <div className="empty card">
          <strong>No posts in this circle yet</strong>
          <p>Share a note or snippet from the circle lounge to start the feed.</p>
        </div>
      ) : null}
      {notes.map((note) => (
        <article key={note.id} className="card">
          <div className="space caption muted">
            <span>{note.author.toUpperCase()} · {note.kind.toUpperCase()}</span>
            <span className="tag tag-note">{note.kind.toUpperCase()}</span>
          </div>
          <Link href={`/notes/${note.id}`}>
            <h2 className="h3">{note.title}</h2>
          </Link>
          <p className="muted">{note.body.slice(0, 180)}</p>
        </article>
      ))}
      {snippets.map((snippet) => (
        <article key={snippet.id} className="card">
          <div className="space caption muted">
            <span>{snippet.author.toUpperCase()}</span>
            <span className="tag tag-code">{snippet.language.toUpperCase()}</span>
          </div>
          <Link href={`/snippets/${snippet.id}`}>
            <h2 className="h3">{snippet.title}</h2>
          </Link>
          <pre className="code">{snippet.code.split("\n").slice(0, 4).join("\n")}</pre>
        </article>
      ))}
    </div>
  );
}

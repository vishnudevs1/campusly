import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/BackLink";
import { SlowmodeSwitch } from "@/components/SlowmodeSwitch";
import { CircleAccess } from "@/lib/circle-access";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canViewCircle } from "@/lib/permissions";
import { resolveTheme } from "@/lib/theme";

export const dynamic = "force-dynamic";

type CircleTab = "posts" | "notes" | "snippets" | "events" | "members";

export default async function CircleDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  const tab: CircleTab =
    rawTab === "notes" || rawTab === "snippets" || rawTab === "events" || rawTab === "members" ? rawTab : "posts";
  const rows = await sql<{
    id: string;
    name: string;
    description: string | null;
    visibility: string;
    theme: string | null;
    member_count: number;
    lounge_id: string | null;
    slowmode_seconds: number;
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
  const canManage = await CircleAccess.canManage(user, id);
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
  const events =
    tab === "events"
      ? await sql<{ id: string; title: string; starts_at: string; place: string; going: number }>(
          `select id, title, starts_at, place, going from events
           where circle_id = $1 and approval_status = 'approved' and deleted_at is null and hidden = false
           order by starts_at asc limit 20`,
          [id],
        )
      : [];
  const members =
    tab === "members"
      ? await sql<{ id: string; name: string; branch: string; semester: string | null; role: string }>(
          `select u.id, u.name, u.branch, u.semester, u.role
           from circle_members m join users u on u.id = m.user_id
           where m.circle_id = $1 order by u.name limit 50`,
          [id],
        )
      : [];
  const visibleCount =
    tab === "posts"
      ? notes.length + snippets.length
      : tab === "notes"
        ? notes.length
        : tab === "snippets"
          ? snippets.length
          : tab === "events"
            ? events.length
            : members.length;
  const tabHref = (value: CircleTab) => `/circles/${id}${value === "posts" ? "" : `?tab=${value}`}`;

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
          {canManage ? <SlowmodeSwitch circleId={circle.id} initial={circle.slowmode_seconds ?? 0} /> : null}
        </div>
        <div className="row">
          <Link href={circle.lounge_id ? `/chat/${circle.lounge_id}` : "/chat"} className="btn btn-primary">
            + Post in circle
          </Link>
          <Link href={`/chat/announce-${circle.id}`} className="btn btn-secondary" data-testid="circle-announcements">
            Announcements
          </Link>
          <button className="btn btn-secondary" aria-label="Circle settings">
            ⚙
          </button>
        </div>
      </div>
      <div className="tabs">
        <Link href={tabHref("posts")} className={tab === "posts" ? "on" : ""}>
          Posts
        </Link>
        <Link href={tabHref("notes")} className={tab === "notes" ? "on" : ""}>
          Notes ({circle.note_count})
        </Link>
        <Link href={tabHref("snippets")} className={tab === "snippets" ? "on" : ""}>
          Snippets ({circle.snippet_count})
        </Link>
        <Link href={tabHref("events")} className={tab === "events" ? "on" : ""}>
          Events ({circle.event_count})
        </Link>
        <Link href={tabHref("members")} className={tab === "members" ? "on" : ""}>
          Members ({circle.member_count})
        </Link>
      </div>
      {visibleCount === 0 ? (
        <div className="empty card">
          <strong>{tab === "members" ? "No members yet" : "Nothing here yet"}</strong>
          <p>
            {tab === "members"
              ? "Circle members will appear here."
              : "Share a note or snippet from the circle lounge to start the feed."}
          </p>
        </div>
      ) : null}
      {tab === "posts" || tab === "notes" ? notes.map((note) => (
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
      )) : null}
      {tab === "posts" || tab === "snippets" ? snippets.map((snippet) => (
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
      )) : null}
      {tab === "events" ? events.map((event) => (
        <Link key={event.id} href={`/events/${event.id}`} className="card space">
          <div>
            <div className="caption muted">
              {new Date(event.starts_at).toLocaleDateString("en-IN")} · {event.place}
            </div>
            <strong>{event.title}</strong>
          </div>
          <span className="caption muted">{event.going} going</span>
        </Link>
      )) : null}
      {tab === "members" ? members.map((member) => (
        <div key={member.id} className="card space">
          <div>
            <strong>{member.name}</strong>
            <div className="caption muted">
              {member.branch}
              {member.semester ? ` · Sem ${member.semester}` : ""}
            </div>
          </div>
          <span className="tag tag-code">{member.role.replace(/_/g, " ").toUpperCase()}</span>
        </div>
      )) : null}
    </div>
  );
}

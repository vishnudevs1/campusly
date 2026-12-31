import Link from "next/link";
import { FacultyBadge } from "@/components/FacultyBadge";
import { PageHeader } from "@/components/PageHeader";
import { SignOutButton } from "@/components/SignOutButton";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type ProfileTab = "snippets" | "notes" | "saved" | "events";

type Snippet = { id: string; title: string; language: string; stars: number; forks: number };
type Note = { id: string; title: string; kind: string; unit: string | null; pages: number };
type Event = { id: string; title: string; starts_at: string; place: string };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await getSessionUser();
  if (!user) return null;
  const { tab: rawTab } = await searchParams;
  const tab: ProfileTab = rawTab === "notes" || rawTab === "saved" || rawTab === "events" ? rawTab : "snippets";
  const [counts] = await sql<{ notes: number; snippets: number; saved: number; events: number }>(
    `select
       (select count(*)::int from notes where author_id = $1 and deleted_at is null and hidden = false) as notes,
       (select count(*)::int from snippets where author_id = $1) as snippets,
       (select count(*)::int
        from note_saves s join notes n on n.id = s.note_id
        where s.user_id = $1 and n.deleted_at is null and n.hidden = false) as saved,
       (select count(*)::int from rsvps where user_id = $1 and status = 'going') as events`,
    [user.id],
  );
  const { notes: noteCount, snippets: snippetCount, saved: savedCount, events: eventCount } = counts ?? {
    notes: 0,
    snippets: 0,
    saved: 0,
    events: 0,
  };

  const snippets =
    tab === "snippets"
      ? await sql<Snippet>(
          "select id, title, language, stars, forks from snippets where author_id = $1 order by created_at desc limit 20",
          [user.id],
        )
      : [];
  const notes =
    tab === "notes"
      ? await sql<Note>(
          "select id, title, kind, unit, pages from notes where author_id = $1 and deleted_at is null and hidden = false order by created_at desc limit 20",
          [user.id],
        )
      : tab === "saved"
        ? await sql<Note>(
            `select n.id, n.title, n.kind, n.unit, n.pages
             from note_saves s join notes n on n.id = s.note_id
             where s.user_id = $1 and n.deleted_at is null and n.hidden = false
             order by n.created_at desc limit 20`,
            [user.id],
          )
        : [];
  const events =
    tab === "events"
      ? await sql<Event>(
          `select e.id, e.title, e.starts_at, e.place
           from rsvps r join events e on e.id = r.event_id
           where r.user_id = $1 and r.status = 'going' order by e.starts_at desc limit 20`,
          [user.id],
        )
      : [];

  const subtitle = [user.branch, user.semester ? `Sem ${user.semester}` : null, user.college].filter(Boolean).join(" · ");

  return (
    <div className="page page-profile" style={{ maxWidth: 800 }}>
      <PageHeader
        icon="profile"
        tone="plain"
        eyebrow="Your VGU batch identity"
        title="Profile"
        actionHref="/profile/edit"
        actionLabel="Edit profile"
        actionIcon="edit"
        tabs={
          <>
            <Link href="/profile?tab=snippets" className={tab === "snippets" ? "on" : ""}>
              Snippets ({snippetCount})
            </Link>
            <Link href="/profile?tab=notes" className={tab === "notes" ? "on" : ""}>
              Notes ({noteCount})
            </Link>
            <Link href="/profile?tab=saved" className={tab === "saved" ? "on" : ""}>
              Saved ({savedCount})
            </Link>
            <Link href="/profile?tab=events" className={tab === "events" ? "on" : ""}>
              Events ({eventCount})
            </Link>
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
              {user.handle ? <span className="tag tag-code">{user.handle}</span> : null}
            </div>
            {subtitle ? <div className="muted">{subtitle}</div> : null}
            {user.bio ? <p className="secondary">{user.bio}</p> : null}
          </div>
        </div>
      </div>
      <div className="grid-3">
        <div className="card stat-notes">
          <div className="h1">{noteCount}</div>
          <div className="caption">NOTES &amp; PYQS SHARED</div>
        </div>
        <div className="card stat-code">
          <div className="h1">{snippetCount}</div>
          <div className="caption">CODE SNIPPETS</div>
        </div>
        <div className="card stat-events">
          <div className="h1">{eventCount}</div>
          <div className="caption">EVENTS ATTENDED</div>
        </div>
      </div>
      {tab === "snippets" ? (
        snippets.length === 0 ? (
          <div className="card">
            <p className="muted">No snippets yet.</p>
          </div>
        ) : (
          snippets.map((snippet) => (
            <Link key={snippet.id} href={`/snippets/${snippet.id}`} className="card space">
              <div>
                <div className="caption" style={{ color: "var(--lime-ink)" }}>
                  {snippet.language.toUpperCase()}
                </div>
                <strong>{snippet.title}</strong>
              </div>
              <span className="caption muted">
                ★ {snippet.stars} · ⑂ {snippet.forks}
              </span>
            </Link>
          ))
        )
      ) : null}
      {tab === "notes" || tab === "saved" ? (
        notes.length === 0 ? (
          <div className="card">
            <p className="muted">{tab === "saved" ? "No saved notes yet." : "No notes or PYQs yet."}</p>
          </div>
        ) : (
          notes.map((note) => (
            <Link key={note.id} href={`/notes/${note.id}`} className="card space">
              <div>
                <div className="caption muted">
                  {note.kind.toUpperCase()}
                  {note.unit ? ` · ${note.unit}` : ""}
                </div>
                <strong>{note.title}</strong>
              </div>
              <span className="caption muted">
                {note.pages} {note.pages === 1 ? "page" : "pages"}
              </span>
            </Link>
          ))
        )
      ) : null}
      {tab === "events" ? (
        events.length === 0 ? (
          <div className="card">
            <p className="muted">No events attended yet.</p>
          </div>
        ) : (
          events.map((event) => (
            <Link key={event.id} href={`/events/${event.id}`} className="card space">
              <div>
                <div className="caption muted">{new Date(event.starts_at).toLocaleDateString("en-IN")}</div>
                <strong>{event.title}</strong>
              </div>
              <span className="caption muted">{event.place}</span>
            </Link>
          ))
        )
      ) : null}
      <div className="space profile-signout">
        <span className="caption muted">Signed in as {user.email}</span>
        <SignOutButton className="btn btn-secondary" />
      </div>
    </div>
  );
}

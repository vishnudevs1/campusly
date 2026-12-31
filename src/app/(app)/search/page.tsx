import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "DSA Sem 4" } = await searchParams;
  const query = `%${q}%`;
  const notes = await sql<{ id: string; title: string; kind: string; pages: number; saves: number; author: string }>(
    `select n.id, n.title, n.kind, n.pages, n.saves, u.name as author from notes n join users u on u.id = n.author_id
     where (n.title ilike $1 or n.body ilike $1) and n.visibility = 'everyone' and n.deleted_at is null and n.hidden = false limit 8`,
    [query],
  );
  const snippets = await sql<{ id: string; title: string; language: string; stars: number; forks: number }>(
    `select id, title, language, stars, forks from snippets where (title ilike $1 or code ilike $1) and visibility = 'everyone' and deleted_at is null and hidden = false limit 8`,
    [query],
  );
  const events = await sql<{ id: string; title: string; place: string; going: number; starts_at: string }>(
    `select id, title, place, going, starts_at from events
     where title ilike $1 and approval_status = 'approved' and deleted_at is null and hidden = false limit 8`,
    [query],
  );
  const total = notes.length + snippets.length + events.length;
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <PageHeader
        icon="search"
        tone="plain"
        eyebrow="Find notes, code and events"
        title="Search"
        tabs={
          <>
            <span className="on">All ({total})</span>
            <span>Notes ({notes.length})</span>
            <span>Snippets ({snippets.length})</span>
            <span>Events ({events.length})</span>
          </>
        }
      />
      <form className="card space">
        <input className="field" name="q" defaultValue={q} aria-label="Search campus" />
        <span className="caption muted">{total} results · ×</span>
      </form>
      <div className="row">
        <span className="caption muted">TRENDING:</span>
        {["OS PYQ 2026", "Solidity x402", "VGU Hackathon", "Flipkart GRID"].map((t) => (
          <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="chip">
            {t}
          </Link>
        ))}
      </div>
      {notes.map((note) => (
        <Link key={note.id} href={`/notes/${note.id}`} className="card space">
          <div>
            <div className="caption" style={{ color: "var(--lilac-ink)" }}>
              {note.kind.toUpperCase()} · PDF · {note.pages} PAGES
            </div>
            <strong>{note.title}</strong>
            <div className="caption muted">
              {note.author} · {note.saves} saves
            </div>
          </div>
          <span>Open →</span>
        </Link>
      ))}
      {snippets.map((snippet) => (
        <Link key={snippet.id} href={`/snippets/${snippet.id}`} className="card space">
          <div>
            <div className="caption" style={{ color: "var(--lime-ink)" }}>
              SNIPPET · {snippet.language.toUpperCase()}
            </div>
            <strong>{snippet.title}</strong>
            <div className="caption muted">
              ★ {snippet.stars} stars · ⑂ {snippet.forks} forks
            </div>
          </div>
          <span>Copy →</span>
        </Link>
      ))}
      {events.map((event) => (
        <div key={event.id} className="card space">
          <div>
            <div className="caption" style={{ color: "var(--coral)" }}>
              EVENT · {new Date(event.starts_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
            </div>
            <strong>{event.title}</strong>
            <div className="caption muted">
              {event.place} · {event.going} going
            </div>
          </div>
          <Link href={`/events/${event.id}`} className="btn btn-primary">
            RSVP
          </Link>
        </div>
      ))}
      {total === 0 ? (
        <div className="empty">
          <strong>No matches</strong>
          <p>Try a unit name, snippet, or campus event.</p>
        </div>
      ) : null}
    </div>
  );
}

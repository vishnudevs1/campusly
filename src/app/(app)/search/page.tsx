import Link from "next/link";
import { IntentLink } from "@/components/IntentLink";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type SearchTab = "all" | "notes" | "snippets" | "events";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tab?: string }>;
}) {
  const { q: rawQ = "", tab: rawTab } = await searchParams;
  const q = rawQ.trim();
  const tab: SearchTab = rawTab === "notes" || rawTab === "snippets" || rawTab === "events" ? rawTab : "all";
  const query = `%${q}%`;
  const [notes, snippets, events, recent] = await Promise.all([
    sql<{ id: string; title: string; kind: string; pages: number; saves: number; author: string }>(
      `select n.id, n.title, n.kind, n.pages, n.saves, u.name as author from notes n join users u on u.id = n.author_id
       where (n.title ilike $1 or n.body ilike $1) and n.visibility = 'everyone' and n.deleted_at is null and n.hidden = false limit 8`,
      [query],
    ),
    sql<{ id: string; title: string; language: string; stars: number; forks: number }>(
      `select id, title, language, stars, forks from snippets where (title ilike $1 or code ilike $1) and visibility = 'everyone' and deleted_at is null and hidden = false limit 8`,
      [query],
    ),
    sql<{ id: string; title: string; place: string; going: number; starts_at: string }>(
      `select id, title, place, going, starts_at from events
       where title ilike $1 and approval_status = 'approved' and deleted_at is null and hidden = false limit 8`,
      [query],
    ),
    q
      ? Promise.resolve([] as Array<{ id: string; title: string; kind: string }>)
      : sql<{ id: string; title: string; kind: string }>(
          `select id, title, kind from notes
           where visibility = 'everyone' and deleted_at is null and hidden = false
           order by created_at desc limit 5`,
        ),
  ]);
  const total = notes.length + snippets.length + events.length;
  const shownTotal =
    tab === "notes" ? notes.length : tab === "snippets" ? snippets.length : tab === "events" ? events.length : total;
  const tabHref = (value: SearchTab) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (value !== "all") params.set("tab", value);
    const search = params.toString();
    return `/search${search ? `?${search}` : ""}`;
  };
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <PageHeader
        icon="search"
        tone="plain"
        eyebrow="Find notes, code and events"
        title="Search"
        tabs={
          <>
            <Link href={tabHref("all")} className={tab === "all" ? "on" : ""}>
              All ({total})
            </Link>
            <Link href={tabHref("notes")} className={tab === "notes" ? "on" : ""}>
              Notes ({notes.length})
            </Link>
            <Link href={tabHref("snippets")} className={tab === "snippets" ? "on" : ""}>
              Snippets ({snippets.length})
            </Link>
            <Link href={tabHref("events")} className={tab === "events" ? "on" : ""}>
              Events ({events.length})
            </Link>
          </>
        }
      />
      <form className="card space">
        <input className="field" name="q" defaultValue={q} placeholder="Search campus" aria-label="Search campus" />
        {tab !== "all" ? <input type="hidden" name="tab" value={tab} /> : null}
        <button className="btn btn-primary" type="submit">
          Search
        </button>
      </form>
      {q ? (
      <div className="space">
        <span className="caption muted">
          {shownTotal} {shownTotal === 1 ? "result" : "results"}
          {` for “${q}”`}
        </span>
        {q ? (
          <Link className="caption" href={`/search${tab !== "all" ? `?tab=${tab}` : ""}`}>
            Clear
          </Link>
        ) : null}
      </div>
      ) : (
        <div className="search-recent">
          <div className="eyebrow">Recent notes and PYQs</div>
          {recent.length === 0 ? <p className="caption muted">No recent uploads yet. Try a trending search.</p> : null}
          {recent.map((note) => (
            <Link key={note.id} href={`/notes/${note.id}`} className="card space">
              <div>
                <div className="caption" style={{ color: "var(--lilac-ink)" }}>
                  {note.kind.toUpperCase()}
                </div>
                <strong>{note.title}</strong>
              </div>
              <span>Open →</span>
            </Link>
          ))}
        </div>
      )}
      <div className="row search-trending">
        <span className="caption muted">TRENDING:</span>
        {["OS PYQ 2026", "Solidity x402", "VGU Hackathon", "Flipkart GRID"].map((t) => (
          <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="chip">
            {t}
          </Link>
        ))}
      </div>
      {q && (tab === "all" || tab === "notes") ? notes.map((note) => (
        <IntentLink key={note.id} href={`/notes/${note.id}`} className="card space">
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
        </IntentLink>
      )) : null}
      {q && (tab === "all" || tab === "snippets") ? snippets.map((snippet) => (
        <IntentLink key={snippet.id} href={`/snippets/${snippet.id}`} className="card space">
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
        </IntentLink>
      )) : null}
      {q && (tab === "all" || tab === "events") ? events.map((event) => (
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
      )) : null}
      {q && shownTotal === 0 ? (
        <div className="empty card">
          <strong>No matches</strong>
          <p>Try a unit name, snippet, or campus event.</p>
        </div>
      ) : null}
    </div>
  );
}

import Link from "next/link";
import { CodeBlock } from "@/components/CodeBlock";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { TodayCircleCard } from "@/components/notes/TodayCircleCard";
import { StartupsSpotlight } from "@/components/StartupsSpotlight";
import { StartupCatalog } from "@/lib/startups";
import { batchLabel, resolveCircleId } from "@/lib/audience";
import { sql } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { lostFoundEnabled, plannerEnabled } from "@/lib/flags";
import { todayItems } from "@/lib/planner";
import { getSessionUser } from "@/lib/session";
import { lostFoundSamplesVisible } from "@/lib/lost-found-seed";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();
  const [notes, snippets, deadlines, events, circles, today, forms, booksDue, foundNear] = await Promise.all([
    sql<{
      id: string;
      title: string;
      body: string;
      pages: number;
      likes: number;
      saves: number;
      attached_snippet_id: string | null;
      created_at: string;
      author: string;
      section: string | null;
      semester: number | null;
    }>(
      `select n.id, n.title, n.body, n.pages, n.likes, n.saves, n.attached_snippet_id, n.created_at,
              u.name as author, u.section, u.semester
       from notes n join users u on u.id = n.author_id
       where n.visibility = 'everyone' and n.deleted_at is null and n.hidden = false
         and (n.created_at::date = current_date or n.created_at > now() - interval '2 days')
       order by n.created_at desc limit 4`,
    ),
    sql<{
      id: string;
      title: string;
      language: string;
      code: string;
      stars: number;
      forks: number;
      created_at: string;
      author: string;
    }>(
      `select s.id, s.title, s.language, s.code, s.stars, s.forks, s.created_at, u.name as author
       from snippets s join users u on u.id = s.author_id
       where s.visibility = 'everyone' and s.deleted_at is null and s.hidden = false
       order by s.created_at desc limit 2`,
    ),
    sql<{
      id: string;
      title: string;
      kind: string;
      due_at: string;
      confirm_count: number;
      pinned: boolean;
    }>(
      `select d.id, d.title, d.kind, d.due_at, d.confirm_count,
              exists(select 1 from deadline_pins p where p.deadline_id = d.id and p.user_id = $1) as pinned
       from deadlines d
       where d.college_id = 'col-vgu'
       order by pinned desc, d.due_at asc, d.id asc
       limit 8`,
      [user?.id ?? ""],
    ),
    sql<{
      id: string;
      title: string;
      place: string;
      going: number;
      starts_at: string;
      ends_at: string | null;
      official: boolean;
      category: string;
      host: string | null;
    }>(
      `select id, title, place, going, starts_at, ends_at, official, category, host from events
       where college_id = 'col-vgu' and approval_status = 'approved' and deleted_at is null and hidden = false
         and coalesce(ends_at, starts_at) >= now()
       order by starts_at asc limit 6`,
    ),
    sql<{ id: string; name: string; member_count: number; lounge_id: string }>(
      `select c.id, c.name, c.member_count, c.lounge_id
       from circles c
       where c.visibility = 'public'
          or exists (select 1 from circle_members m where m.circle_id = c.id and m.user_id = $1)
       order by exists (select 1 from circle_members m where m.circle_id = c.id and m.user_id = $1) desc,
                c.member_count desc`,
      [user?.id ?? ""],
    ),
    user && plannerEnabled() ? todayItems(user.id) : Promise.resolve([]),
    user
      ? sql<{ id: string; title: string; deadline: string }>(
          `select id, title, deadline from form_tasks where status = 'open' and (personal = false or author_id = $1)
           order by deadline asc limit 5`,
          [user.id],
        )
      : Promise.resolve([]),
    user
      ? sql<{ id: string; title: string; starts_at: string; status: string }>(
          `select id, title, starts_at, status from planner_items
           where user_id = $1 and kind = 'Library book' and status in ('active', 'overdue', 'renewed')
           order by starts_at asc limit 3`,
          [user.id],
        )
      : Promise.resolve([]),
    lostFoundEnabled()
      ? sql<{ id: string; item: string; place: string }>(
          `select id, item, place from lost_found_items
           where deleted_at is null and hidden = false and status = 'open' and kind = 'found'
             and ($1::boolean or sample = false)
           order by created_at desc limit 3`,
          [lostFoundSamplesVisible()],
        )
      : Promise.resolve([]),
  ]);
  const snippet = snippets[0];
  const startups = await StartupCatalog.list({}, user?.id);
  const featuredStartup = startups.find((item) => item.featured) ?? startups[0] ?? null;
  const hiringStartups = startups.filter((item) => item.hiring).length;
  const circleId = user ? await resolveCircleId(user) : "";
  const circle = circleId
    ? (await sql<{ id: string }>("select id from circles where id = $1", [circleId]))[0]
    : null;
  const label = user ? batchLabel(user) : "Your batch";

  const hasToday = forms.length > 0 || today.length > 0 || deadlines.length > 0 || booksDue.length > 0;

  return (
    <div className="home-grid">
      <div className="feed">
        <PageHeader
          icon="home"
          tone="plain"
          eyebrow={`VGU Jaipur · ${label}`}
          title="Today in your circle"
          trailing={
            <Link href="/search" className="field home-search" aria-label="Search notes, code, events">
              <Icon name="search" size={16} />
              <span>Search notes, code…</span>
            </Link>
          }
        />
        {hasToday ? (
          <section className="card today-card" aria-label="Your day">
            {forms.length > 0 ? (
              <div className="today-block" data-testid="action-needed">
                <div className="eyebrow">Action needed</div>
                {forms.map((form) => (
                  <Link key={form.id} href="/forms" className="today-row">
                    <span className="today-row-copy">
                      <strong>{form.title}</strong>
                      <span className="caption muted">
                        {new Date(form.deadline).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                      </span>
                    </span>
                    <Icon name="chevron" size={16} />
                  </Link>
                ))}
              </div>
            ) : null}
            {today.length > 0 ? (
              <div className="today-block" data-testid="three-today">
                <div className="eyebrow">3 things today</div>
                {today.map((item) => (
                  <Link key={item.id} href="/planner" className="today-row">
                    <span className="today-row-copy">
                      <strong>{item.title}</strong>
                      <span className="caption muted">{item.kind}</span>
                    </span>
                    <Icon name="chevron" size={16} />
                  </Link>
                ))}
              </div>
            ) : null}
            {deadlines.length > 0 ? (
              <div className="today-block" data-testid="due-soon">
                <div className="eyebrow">Due soon</div>
                {deadlines.slice(0, 3).map((item) => (
                  <Link key={item.id} href="/deadlines" className="today-row">
                    <span className="today-row-copy">
                      <strong>{item.title}</strong>
                      <span className="caption muted">
                        {new Date(item.due_at).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          timeZone: "Asia/Kolkata",
                        })}
                      </span>
                    </span>
                    <Icon name="chevron" size={16} />
                  </Link>
                ))}
              </div>
            ) : null}
            {booksDue.length > 0 ? (
              <div className="today-block" data-testid="books-due">
                <div className="eyebrow">Books due</div>
                {booksDue.map((book) => (
                  <Link key={book.id} href="/library" className="today-row">
                    <span className="today-row-copy">
                      <strong>{book.title}</strong>
                      <span className="caption muted">
                        {book.status === "overdue" ? "Overdue" : "Due"}{" "}
                        {new Date(book.starts_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          timeZone: "Asia/Kolkata",
                        })}
                      </span>
                    </span>
                    <Icon name="chevron" size={16} />
                  </Link>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}
        <section className="feed-section" aria-labelledby="shared-today-title">
          <div className="section-head-row">
            <h2 className="eyebrow" id="shared-today-title">
              Shared today
            </h2>
            <Link href="/notes" className="caption text-link">
              All notes →
            </Link>
          </div>
          {notes.length === 0 ? (
            <div className="empty card empty-compact">
              <strong>Nothing shared today yet</strong>
              <p className="caption muted">Be the first — upload a note or PYQ for your batch.</p>
              <Link href="/notes/new" className="btn btn-secondary">
                Upload a note
              </Link>
            </div>
          ) : (
            <div className="feed-list">
              {notes.map((item) => (
                <article key={item.id} className="card feed-card">
                  <div className="feed-byline">
                    <span className="avatar avatar-sm" aria-hidden>
                      {item.author.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="feed-author">{item.author}</span>
                    <span className="caption muted mono">
                      {label} · {timeAgo(item.created_at)}
                    </span>
                  </div>
                  <Link href={`/notes/${item.id}`} className="feed-card-title">
                    <h3 className="h3">{item.title}</h3>
                  </Link>
                  <p className="secondary feed-excerpt">{item.body.slice(0, 160)}</p>
                  <div className="feed-card-foot caption muted">
                    <span>{item.pages} pages</span>
                    <span aria-hidden>·</span>
                    <span>{item.likes} likes</span>
                    <span aria-hidden>·</span>
                    <span>{item.saves} saves</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        {deadlines.length > 0 ? (
          <section className="deadlines" data-testid="deadlines-strip" aria-labelledby="deadlines-title">
            <div className="section-head-row">
              <h2 className="eyebrow accent-text" id="deadlines-title">
                Deadlines · pin yours
              </h2>
              <Link href="/deadlines" className="caption text-link">
                Add or confirm →
              </Link>
            </div>
            <div className="deadline-row">
              {deadlines.map((item) => (
                <Link key={item.id} href="/deadlines" className="card deadline-card">
                  <span
                    className="caption deadline-kicker"
                    style={{ color: item.kind === "exam" ? "var(--color-danger)" : "var(--color-accent)" }}
                  >
                    {item.kind.toUpperCase()} · {item.confirm_count} confirmed{item.pinned ? " · PINNED" : ""}
                  </span>
                  <strong>{item.title}</strong>
                  <span className="caption muted">
                    {new Date(item.due_at).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "Asia/Kolkata",
                    })}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
        {snippet ? (
          <article className="card feed-card">
            <div className="feed-byline">
              <span className="avatar avatar-sm" aria-hidden>
                {snippet.author.slice(0, 2).toUpperCase()}
              </span>
              <span className="feed-author">{snippet.author}</span>
              <span className="caption muted">· {timeAgo(snippet.created_at)}</span>
              <span className="tag tag-code feed-tag">{snippet.language.toUpperCase()}</span>
            </div>
            <Link href={`/snippets/${snippet.id}`} className="feed-card-title">
              <h3 className="h3">{snippet.title}</h3>
            </Link>
            <CodeBlock code={snippet.code} maxLines={6} />
          </article>
        ) : null}
        <TodayCircleCard
          themeLabel="Chai sunset"
          batchLabel={label}
          circleHref={circle ? `/circles/${circle.id}` : "/circles"}
          shares={notes.slice(0, 3).map((item) => ({
            href: `/notes/${item.id}`,
            title: item.title,
            meta: `${item.author} · ${timeAgo(item.created_at)}`,
            kind: "NOTE",
            initials: item.author.slice(0, 2).toUpperCase(),
          }))}
          deadlines={deadlines.slice(0, 3).map((item) => ({
            title: item.title,
            when: new Date(item.due_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              timeZone: "Asia/Kolkata",
            }),
            left: item.kind,
            urgent: item.kind === "exam",
          }))}
          events={events.slice(0, 3).map((event) => ({
            title: event.title,
            when: new Date(event.starts_at).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              timeZone: "Asia/Kolkata",
            }),
          }))}
        />
        {lostFoundEnabled() && foundNear.length > 0 ? (
          <section className="card lost-found-identity" data-testid="lost-found-tile">
            <div className="section-head-row">
              <h2 className="eyebrow">Found near you</h2>
              <Link href="/lost-found" className="caption text-link">
                All items →
              </Link>
            </div>
            {foundNear.map((item) => (
              <Link key={item.id} href={`/lost-found/${item.id}`} className="today-row">
                <span className="today-row-copy">
                  <strong>{item.item}</strong>
                  <span className="caption muted">{item.place}</span>
                </span>
                <Icon name="chevron" size={16} />
              </Link>
            ))}
          </section>
        ) : null}
        <StartupsSpotlight featured={featuredStartup} hiringCount={hiringStartups} total={startups.length} />
      </div>
      <aside className="rail">
        <section className="home-events" aria-labelledby="rail-events-title">
          <div className="section-head-row">
            <h2 className="eyebrow" id="rail-events-title">
              This week at VGU
            </h2>
            <Link href="/events" className="caption rail-link">
              All events →
            </Link>
          </div>
          {events.length === 0 ? <p className="caption muted rail-empty">No upcoming campus events.</p> : null}
          {events.map((event, index) => (
            <Link key={event.id} href={`/events/${event.id}`} className="rail-event">
              <span className="rail-event-date" aria-hidden>
                <b>
                  {new Date(event.starts_at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    timeZone: "Asia/Kolkata",
                  })}
                </b>
                <i>
                  {new Date(event.starts_at)
                    .toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" })
                    .toUpperCase()}
                </i>
              </span>
              <span className="rail-event-body">
                <span className="rail-event-kicker">
                  {index === 0 ? "Next up" : event.official ? "Campus" : "Student"} · {event.category}
                </span>
                <strong className="rail-event-title">{event.title}</strong>
                <span className="caption muted">
                  {event.place} · {event.going} going
                </span>
              </span>
            </Link>
          ))}
        </section>
        <section aria-labelledby="rail-circles-title">
          <div className="section-head-row">
            <h2 className="eyebrow" id="rail-circles-title">
              Your circles
            </h2>
            <Link href="/circles" className="caption rail-link">
              All circles →
            </Link>
          </div>
          {circles.length === 0 ? (
            <p className="caption muted rail-empty">No circles yet. Discover one to join your batch.</p>
          ) : null}
          <div className="rail-list">
            {circles.map((item) => (
              <Link key={item.id} href={`/circles/${item.id}`} className="rail-list-link">
                <span>{item.name}</span>
                <span className="caption muted mono">{item.member_count}</span>
              </Link>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}

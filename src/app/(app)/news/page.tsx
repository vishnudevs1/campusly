import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { timeAgo } from "@/lib/format";

export const revalidate = 30;

export default async function NewsPage() {
  const items = await sql<{
    id: string;
    title: string;
    summary: string;
    url: string;
    source: string;
    category: string;
    featured: boolean;
    upvotes: number;
    created_at: string;
    author: string;
  }>(
    `select n.*, u.name as author from news n join users u on u.id = n.author_id order by n.featured desc, n.created_at desc`,
  );
  const featured = items.find((i) => i.featured) ?? items[0];
  return (
    <div className="page page-news" style={{ maxWidth: 800 }}>
      <PageHeader
        icon="news"
        tone="news"
        eyebrow="Campus wire · curated by students"
        title="News & Placements"
        actionHref="/notices"
        actionLabel="+ Share a notice"
        tabs={
          <>
            <span className="on">All</span>
            <span>Campus</span>
            <span>Tech</span>
            <span>Placements</span>
          </>
        }
      />
      {items.length === 0 ? (
        <div className="empty card">
          <strong>No news yet</strong>
          <p>Submit the first campus or placement link.</p>
        </div>
      ) : null}
      {featured ? (
        <article className="card news-featured">
          <div className="space caption muted">
            <span className="tag tag-news">FEATURED · {featured.category.toUpperCase()}</span>
            <span>
              {timeAgo(featured.created_at)} · {featured.source}
            </span>
          </div>
          <h2 className="h2" style={{ marginTop: 12 }}>
            {featured.title}
          </h2>
          <p className="secondary" style={{ marginTop: 8 }}>
            {featured.summary}
          </p>
          <div className="space" style={{ marginTop: 12 }}>
            <span className="caption muted">Shared by {featured.author}</span>
            <a href={featured.url} target="_blank" rel="noreferrer">
              Read summary →
            </a>
          </div>
        </article>
      ) : null}
      {items
        .filter((i) => i.id !== featured?.id)
        .map((item) => (
          <article key={item.id} className="card">
            <div className="caption muted">
              {item.category.toUpperCase()} · {timeAgo(item.created_at)}
            </div>
            <h2 className="h3" style={{ marginTop: 6 }}>
              {item.title}
            </h2>
            <div className="space caption muted" style={{ marginTop: 8 }}>
              <span>
                {item.source} · {item.upvotes} saves
              </span>
              <a href={item.url} target="_blank" rel="noreferrer">
                ↗
              </a>
            </div>
          </article>
        ))}
    </div>
  );
}

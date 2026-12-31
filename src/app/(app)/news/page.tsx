import Link from "next/link";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { PageHeader } from "@/components/PageHeader";
import { canApproveContent } from "@/lib/content-approval";
import { sql, sqlAs } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const NEWS_CATEGORIES = ["Campus", "Tech", "Placements"];

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category: rawCategory } = await searchParams;
  const category = rawCategory && NEWS_CATEGORIES.includes(rawCategory) ? rawCategory : "";
  const user = await getSessionUser();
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
    `select n.*, u.name as author from news n join users u on u.id = n.author_id
     where n.approval_status = 'approved' and n.deleted_at is null and n.hidden = false
       and ($1 = '' or n.category = $1)
     order by n.featured desc, n.created_at desc`,
    [category],
  );
  const canApprove = user ? await canApproveContent(user) : false;
  const pending = canApprove
    ? await sqlAs<{ id: string; title: string; source: string; author: string; created_at: string }>(
        { id: user!.id, role: "admin" },
        `select n.id, n.title, n.source, u.name as author, n.created_at
         from news n join users u on u.id = n.author_id
         where n.approval_status = 'pending' and n.deleted_at is null and n.hidden = false
         order by n.created_at desc limit 20`,
      )
    : [];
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
            <Link href="/news" className={!category ? "on" : ""}>
              All
            </Link>
            {NEWS_CATEGORIES.map((name) => (
              <Link key={name} href={`/news?category=${encodeURIComponent(name)}`} className={category === name ? "on" : ""}>
                {name}
              </Link>
            ))}
          </>
        }
      />
      <ApprovalQueue
        title="Pending news"
        description="Approved links are published to the campus news page."
        api="/api/news"
        items={pending.map((item) => ({
          id: item.id,
          title: item.title,
          meta: `${item.source} · ${item.author} · ${timeAgo(item.created_at)}`,
        }))}
      />
      {items.length === 0 ? (
        <div className="empty card">
          <strong>{category ? `No ${category} news yet` : "No news yet"}</strong>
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

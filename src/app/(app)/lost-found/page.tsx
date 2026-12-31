import Link from "next/link";
import { notFound } from "next/navigation";
import { FacultyBadge } from "@/components/FacultyBadge";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { lostFoundEnabled } from "@/lib/flags";
import { LOST_CATEGORIES } from "@/lib/lost-found";
import { lostFoundSamplesVisible } from "@/lib/lost-found-seed";

export const dynamic = "force-dynamic";

export default async function LostFoundPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; kind?: string }>;
}) {
  if (!lostFoundEnabled()) notFound();
  const { category = "", kind: rawKind = "" } = await searchParams;
  const kind = rawKind === "lost" || rawKind === "found" ? rawKind : "";
  const items = await sql<{
    id: string;
    item: string;
    kind: string;
    category: string;
    place: string;
    collect_at: string;
    status: string;
    photo_id: string | null;
    author: string;
    author_role: string;
    sample: boolean;
  }>(
    `select i.id, i.item, i.kind, i.category, i.place, i.collect_at, i.status, i.photo_id, i.sample, u.name as author, u.role as author_role
     from lost_found_items i join users u on u.id = i.author_id
     where i.deleted_at is null and i.hidden = false and i.status <> 'archived'
       and ($1 = '' or i.category = $1) and ($2 = '' or i.kind = $2)
       and ($3::boolean or i.sample = false)
     order by i.created_at desc`,
    [category, kind, lostFoundSamplesVisible()],
  );
  return (
    <div className="page lost-found-page">
      <PageHeader
        icon="search"
        tone="plain"
        eyebrow="Campus desk · in-app contact only"
        title="Lost & Found"
        actionHref="/lost-found/new"
        actionLabel="+ Post item"
      />
      <div className="tabs">
        <Link href={`/lost-found${category ? `?category=${encodeURIComponent(category)}` : ""}`} className={!kind ? "on" : ""}>
          All
        </Link>
        <Link
          href={`/lost-found?kind=lost${category ? `&category=${encodeURIComponent(category)}` : ""}`}
          className={kind === "lost" ? "on" : ""}
        >
          Lost
        </Link>
        <Link
          href={`/lost-found?kind=found${category ? `&category=${encodeURIComponent(category)}` : ""}`}
          className={kind === "found" ? "on" : ""}
        >
          Found
        </Link>
      </div>
      <div className="row" style={{ margin: "16px 0" }}>
        <Link href={`/lost-found${kind ? `?kind=${kind}` : ""}`} className={`chip ${!category ? "chip-on" : ""}`}>
          All items
        </Link>
        {LOST_CATEGORIES.map((value) => (
          <Link
            key={value}
            href={`/lost-found?category=${encodeURIComponent(value)}${kind ? `&kind=${kind}` : ""}`}
            className={`chip ${category === value ? "chip-on" : ""}`}
          >
            {value}
          </Link>
        ))}
      </div>
      {items.length === 0 ? (
        <div className="empty card">
          <strong>{kind ? `No ${kind} items yet` : "No items yet"}</strong>
          <p>Post something you lost or found so your campus can help.</p>
        </div>
      ) : null}
      {items.map((item) => (
        <Link key={item.id} href={`/lost-found/${item.id}`} className="card lost-found-identity" style={{ display: "block", marginTop: 12 }}>
          <div className="space">
            <strong>
              <span className="lost-found-dot" /> {item.item}
            </strong>
            <span className="row">
              {item.sample ? <span className="chip">Sample</span> : null}
              <span className="chip">{item.status}</span>
            </span>
          </div>
          <div className="caption muted">
            {item.kind} · {item.category} · {item.place} · collect at {item.collect_at}
          </div>
          <div className="row">
            <span className="caption">{item.author}</span>
            <FacultyBadge role={item.author_role} />
          </div>
        </Link>
      ))}
    </div>
  );
}

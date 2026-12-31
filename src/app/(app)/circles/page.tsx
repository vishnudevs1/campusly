import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function CirclesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "discover" ? "discover" : "mine";
  const user = await getSessionUser();
  const joined = user
    ? await sql<{
        id: string;
        name: string;
        member_count: number;
        description: string | null;
        visibility: string;
        mark: string | null;
        snippet_count: number;
        event_count: number;
        note_count: number;
      }>(
        `select c.* from circles c join circle_members m on m.circle_id = c.id where m.user_id = $1`,
        [user.id],
      )
    : [];
  const suggested = await sql<{
    id: string;
    name: string;
    member_count: number;
    description: string | null;
    visibility: string;
  }>(
    `select * from circles where id not in (select circle_id from circle_members where user_id = $1)`,
    [user?.id ?? ""],
  );
  return (
    <div className="page page-circles">
      <PageHeader
        icon="circles"
        tone="notes"
        eyebrow="Classes, clubs and friend groups"
        title="Circles"
        tabs={
          <>
            <Link href="/circles" className={tab === "mine" ? "on" : ""}>
              My Circles ({joined.length})
            </Link>
            <Link href="/circles?tab=discover" className={tab === "discover" ? "on" : ""}>
              Discover VGU ({suggested.length})
            </Link>
          </>
        }
      />
      {tab === "mine" ? (
        joined.length === 0 ? (
          <div className="empty card">
            <strong>You haven&apos;t joined a circle yet</strong>
            <p>Discover public circles to find your batch, clubs and friends.</p>
            <Link href="/circles?tab=discover" className="btn btn-primary">
              Discover circles
            </Link>
          </div>
        ) : (
          <>
            <div className="eyebrow">Joined circles</div>
            <div className="grid-3">
              {joined.map((circle) => (
                <Link key={circle.id} href={`/circles/${circle.id}`} className="card">
                  <div className="space">
                    <span className="mark">{circle.mark ?? circle.name.slice(0, 2)}</span>
                    <span className="caption muted">{circle.visibility.toUpperCase()}</span>
                  </div>
                  <h2 className="h3" style={{ marginTop: 10 }}>
                    {circle.name}
                  </h2>
                  <p className="muted">{circle.description}</p>
                  <div className="caption muted" style={{ marginTop: 10 }}>
                    {circle.member_count} members
                    {circle.snippet_count ? ` · ${circle.snippet_count} snippets` : ""}
                    {circle.event_count ? ` · ${circle.event_count} events` : ""}
                    {circle.note_count ? ` · ${circle.note_count} notes` : ""}
                  </div>
                </Link>
              ))}
            </div>
          </>
        )
      ) : suggested.length === 0 ? (
        <div className="empty card">
          <strong>No circles to discover yet</strong>
          <p>New circles at VGU will appear here.</p>
        </div>
      ) : (
        <>
          <div className="eyebrow">Suggested at VGU</div>
          <div className="grid-2">
            {suggested.map((circle) => (
              <div key={circle.id} className="card space">
                <div>
                  <strong>{circle.name}</strong>
                  <div className="caption muted">
                    {circle.member_count} members · {circle.description}
                  </div>
                </div>
                <Link href={`/circles/${circle.id}`} className={circle.visibility === "private" ? "btn btn-secondary" : "btn btn-primary"}>
                  {circle.visibility === "private" ? "Request" : "Join"}
                </Link>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

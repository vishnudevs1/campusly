import type { Metadata } from "next";
import Link from "next/link";
import { ApprovalQueue } from "@/components/ApprovalQueue";
import { PageHeader } from "@/components/PageHeader";
import { StartupCard } from "@/components/StartupCard";
import { APP_NAME } from "@/brand";
import { getSessionUser } from "@/lib/session";
import { STARTUP_CATEGORIES, STARTUP_STAGES } from "@/lib/startup-options";
import { StartupApproval, StartupCatalog } from "@/lib/startups";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `VGU Startups · ${APP_NAME}`,
  description: "Student and alumni startups from VGU Jaipur. Browse by stage and category, or submit yours for review.",
  openGraph: {
    title: "VGU Startups",
    description: "Student and alumni startups from VGU Jaipur.",
    type: "website",
  },
};

function filterHref(next: { q?: string; category?: string; stage?: string }) {
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.stage) params.set("stage", next.stage);
  const search = params.toString();
  return `/startups${search ? `?${search}` : ""}`;
}

export default async function StartupsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; stage?: string }>;
}) {
  const raw = await searchParams;
  const q = (raw.q ?? "").trim();
  const category = STARTUP_CATEGORIES.includes(raw.category as (typeof STARTUP_CATEGORIES)[number]) ? raw.category! : "";
  const stage = STARTUP_STAGES.includes(raw.stage as (typeof STARTUP_STAGES)[number]) ? raw.stage! : "";
  const user = await getSessionUser();
  const items = await StartupCatalog.list({ q, category, stage });
  const canApprove = user ? await StartupApproval.canDecide(user) : false;
  const pending = canApprove ? await StartupCatalog.pending() : [];
  const featured = !q && !category && !stage ? items.find((item) => item.featured) : undefined;
  const rest = featured ? items.filter((item) => item.id !== featured.id) : items;
  const submitHref = user ? "/startups/new" : "/sign-in";

  return (
    <div className="page page-startups">
      <PageHeader
        icon="startups"
        tone="plain"
        eyebrow="VGU Jaipur · student & alumni"
        title="Startups"
        actionHref={submitHref}
        actionLabel="+ Submit startup"
      />
      <ApprovalQueue
        title="Pending startups"
        description="Approved startups appear on the public VGU directory."
        api="/api/startups"
        items={pending.map((item) => ({
          id: item.id,
          title: item.name,
          meta: `${item.stage} · ${item.category} · ${item.submitter}`,
        }))}
      />
      <form className="startup-search" action="/startups" method="get" data-testid="startup-search">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        {stage ? <input type="hidden" name="stage" value={stage} /> : null}
        <input className="field" type="search" name="q" defaultValue={q} placeholder="Search startups" aria-label="Search startups" />
        <button className="btn btn-secondary" type="submit">
          Search
        </button>
      </form>
      <div className="tabs" data-testid="startup-stage-filters">
        <Link href={filterHref({ q, category })} className={!stage ? "on" : ""}>
          All stages
        </Link>
        {STARTUP_STAGES.map((value) => (
          <Link key={value} href={filterHref({ q, category, stage: value })} className={stage === value ? "on" : ""}>
            {value}
          </Link>
        ))}
      </div>
      <div className="filter-row" data-testid="startup-category-filters">
        <Link href={filterHref({ q, stage })} className={`chip ${!category ? "chip-on" : ""}`}>
          All categories
        </Link>
        {STARTUP_CATEGORIES.map((value) => (
          <Link
            key={value}
            href={filterHref({ q, stage, category: value })}
            className={`chip ${category === value ? "chip-on" : ""}`}
          >
            {value}
          </Link>
        ))}
      </div>
      {featured ? <StartupCard startup={featured} featured /> : null}
      {rest.length === 0 && !featured ? (
        <div className="empty card">
          <strong>{q || category || stage ? "No startups match those filters" : "No startups yet"}</strong>
          <p>Submit a VGU student or alumni startup. It appears here after approval.</p>
        </div>
      ) : (
        <div className="startup-grid">
          {rest.map((startup) => (
            <StartupCard key={startup.id} startup={startup} />
          ))}
        </div>
      )}
    </div>
  );
}

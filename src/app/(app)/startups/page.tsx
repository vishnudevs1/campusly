import type { Metadata } from "next";
import Link from "next/link";
import { StartupCard } from "@/components/StartupCard";
import { Icon } from "@/components/Icon";
import { APP_NAME } from "@/brand";
import { getSessionUser } from "@/lib/session";
import { STARTUP_CATEGORIES, STARTUP_STAGES } from "@/lib/startup-options";
import { StartupCatalog } from "@/lib/startups";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `VGU Startups · ${APP_NAME}`,
  description: "Student ventures across Vivekananda Global University, Jaipur.",
};

function filterHref(next: { q?: string; category?: string; stage?: string; hiring?: boolean }) {
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.stage) params.set("stage", next.stage);
  if (next.hiring) params.set("hiring", "1");
  const search = params.toString();
  return `/startups${search ? `?${search}` : ""}`;
}

export default async function StartupsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; stage?: string; hiring?: string }>;
}) {
  const raw = await searchParams;
  const q = (raw.q ?? "").trim();
  const category = STARTUP_CATEGORIES.includes(raw.category as (typeof STARTUP_CATEGORIES)[number]) ? raw.category! : "";
  const stage = STARTUP_STAGES.includes(raw.stage as (typeof STARTUP_STAGES)[number]) ? raw.stage! : "";
  const hiring = raw.hiring === "1";
  const user = await getSessionUser();
  const items = await StartupCatalog.list({ q, category, stage, hiring }, user?.id);
  const hiringCount = await StartupCatalog.hiringCount();
  const featured = !q && !category && !stage && !hiring ? items.find((item) => item.featured) : undefined;
  const rest = featured ? items.filter((item) => item.id !== featured.id) : items;
  const filtered = Boolean(q || category || stage || hiring);

  return (
    <div className="page page-startups">
      <header className="startup-hero-head">
        <div>
          <h1 className="h1 startup-title">
            <Icon name="startups" size={20} tone="startups" /> VGU Startups
          </h1>
          <p className="caption muted">{items.length} student ventures · Jaipur campus</p>
        </div>
        <Link href="/startups/new" className="btn btn-primary">
          + Submit
        </Link>
      </header>
      <form className="startup-search" action="/startups" method="get" data-testid="startup-search">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        {stage ? <input type="hidden" name="stage" value={stage} /> : null}
        {hiring ? <input type="hidden" name="hiring" value="1" /> : null}
        <input
          className="field"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search startups, founders, domains…"
          aria-label="Search startups, founders, domains"
        />
      </form>
      <div className="filter-row" data-testid="startup-stage-filters">
        <Link href={filterHref({ q, category, stage, hiring: !hiring })} className={`chip ${hiring ? "chip-on startup-hiring-chip" : ""}`}>
          Hiring ({hiringCount})
        </Link>
        <Link href={filterHref({ q, category, hiring })} className={`chip ${!stage ? "chip-on" : ""}`}>
          All stages
        </Link>
        {STARTUP_STAGES.map((value) => (
          <Link key={value} href={filterHref({ q, category, stage: value, hiring })} className={`chip ${stage === value ? "chip-on" : ""}`}>
            {value}
          </Link>
        ))}
      </div>
      <div className="filter-row" data-testid="startup-category-filters">
        {STARTUP_CATEGORIES.map((value) => (
          <Link
            key={value}
            href={filterHref({ q, stage, hiring, category: category === value ? "" : value })}
            className={`chip ${category === value ? "chip-on" : ""}`}
          >
            {value}
          </Link>
        ))}
      </div>
      {featured ? <StartupCard startup={featured} featured /> : null}
      {rest.length === 0 && !featured ? (
        <div className="empty card startup-empty" data-testid="startup-empty">
          <span className="startup-empty-icon">
            <Icon name="startups" size={24} tone="startups" />
          </span>
          <strong>{filtered ? `No startups match "${q || category || stage || "Hiring"}"` : "No startups yet"}</strong>
          <p>Try clearing your filters, or be the first VGU founder to list a venture.</p>
          <div className="row" style={{ justifyContent: "center" }}>
            <form action="/startups" method="get">
              <button className="btn btn-secondary" type="submit">
                Clear filters
              </button>
            </form>
            <Link href="/startups/new" className="btn btn-primary">
              Submit yours
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="eyebrow">All ventures</div>
          <div className="startup-grid">
            {rest.map((startup) => (
              <StartupCard key={startup.id} startup={startup} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

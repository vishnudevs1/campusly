import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLockup } from "@/components/BrandLockup";
import { StartupCard } from "@/components/StartupCard";
import { APP_NAME } from "@/brand";
import { sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { StartupCatalog } from "@/lib/startups";

export const dynamic = "force-dynamic";

type PublicPerson = {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  branch: string | null;
  semester: number | null;
  college: string | null;
};

async function loadPerson(id: string): Promise<PublicPerson | null> {
  const rows = await sqlAs<PublicPerson>(
    { id: "system", role: "admin" },
    "select id, name, handle, bio, branch, semester, college from users where id = $1",
    [id],
  );
  return rows[0] ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const person = await loadPerson(id);
  if (!person) return { title: APP_NAME };
  return {
    title: `${person.name} · ${APP_NAME}`,
    description: person.bio || `${person.name} on ${APP_NAME}`,
  };
}

export default async function PublicPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const person = await loadPerson(id);
  if (!person) notFound();
  const user = await getSessionUser();
  const startups = await StartupCatalog.forFounder(person.id);
  const subtitle = [person.branch, person.semester ? `Sem ${person.semester}` : null, person.college].filter(Boolean).join(" · ");

  return (
    <div className={user?.onboarded ? undefined : "startups-public"}>
      {user?.onboarded ? null : (
        <header className="startups-public-nav">
          <BrandLockup />
          <Link href="/startups" className="btn btn-secondary">
            Startups
          </Link>
        </header>
      )}
      <div className="page page-startups" style={{ maxWidth: 800 }}>
        <div className="row">
          <span className="avatar" style={{ width: 56, height: 56, background: "var(--lilac)", color: "white" }}>
            {person.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() ?? "")
              .join("")}
          </span>
          <div>
            <h1 className="h1">{person.name}</h1>
            {person.handle ? <span className="tag tag-code">{person.handle}</span> : null}
            {subtitle ? <div className="muted">{subtitle}</div> : null}
            {person.bio ? <p className="secondary">{person.bio}</p> : null}
          </div>
        </div>
        {startups.length > 0 ? (
          <>
            <div className="eyebrow">Startups</div>
            <div className="startup-grid">
              {startups.map((startup) => (
                <StartupCard key={startup.id} startup={startup} />
              ))}
            </div>
          </>
        ) : (
          <p className="muted">No public startups listed for this founder yet.</p>
        )}
      </div>
    </div>
  );
}

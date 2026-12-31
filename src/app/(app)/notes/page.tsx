import Link from "next/link";
import { AudienceBadge } from "@/components/AudienceBadge";
import { PageHeader } from "@/components/PageHeader";
import { PyqCard } from "@/components/notes/PyqCard";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const user = await getSessionUser();
  const shared = tab === "shared";
  const notes = await sql<{
    id: string;
    title: string;
    body: string;
    kind: string;
    unit: string | null;
    pages: number;
    rating: string;
    saves: number;
    author: string;
    section: string | null;
    visibility: string;
    audience_label: string | null;
  }>(
    shared
      ? `select n.*, u.name as author, u.section from notes n
         join users u on u.id = n.author_id
         join note_recipients r on r.note_id = n.id
         where r.user_id = $1 and n.deleted_at is null and n.hidden = false
         order by n.created_at desc, n.id desc
         limit 24`
      : `select n.*, u.name as author, u.section from notes n join users u on u.id = n.author_id
         where n.college_id = 'col-vgu' and n.deleted_at is null and n.hidden = false
         order by n.created_at desc, n.id desc
         limit 24`,
    shared ? [user?.id ?? ""] : [],
  );
  return (
    <div className="page page-notes">
      <PageHeader
        icon="notes"
        tone="notes"
        eyebrow="Shared library · VGU Jaipur"
        title="Notes & Previous-Year Papers"
        actionHref="/notes/new"
        actionLabel="+ Upload note / PYQ"
      />
      <div className="filter-row" data-testid="note-filters">
        <span className="chip">Branch: CS ▾</span>
        <span className="chip">Sem 4 ▾</span>
        <span className="chip">Section B ▾</span>
        <span className="chip">Unit: All (1–5) ▾</span>
        <Link href={shared ? "/notes" : "/notes?tab=shared"} className={shared ? "chip chip-on" : "chip"} data-testid="shared-with-me">
          Shared with me
        </Link>
        <span className="filter-spacer" />
        <span className="caption muted">Sort: Most saved ▾</span>
        <div className="view-switch">
          <span className="on">Grid</span>
          <span>List</span>
        </div>
      </div>
      {notes.length === 0 ? (
        <div className="empty card">
          <strong>{shared ? "Nothing shared with you yet" : "No notes for this unit yet"}</strong>
          <p>Be the first in B.Tech CS Sem 4 to share Unit 5 notes or a PYQ.</p>
          <Link href="/notes/new" className="btn btn-primary">
            Upload note
          </Link>
        </div>
      ) : null}
      <div className="grid-3">
        {notes.map((note) =>
          note.kind === "pyq" ? (
            <div key={note.id}>
              <AudienceBadge visibility={note.visibility} label={note.audience_label} />
              <PyqCard
                id={note.id}
                title={note.title}
                subject={note.unit || "PYQ"}
                year={/\d{4}/.test(note.unit || "") ? (note.unit || "").slice(0, 4) : "PYQ"}
                exam={(note.unit || "").toLowerCase().includes("mid") || note.title.toLowerCase().includes("mid") ? "MID SEM" : "END SEM"}
                pages={note.pages}
                sizeLabel={`${note.pages} pages`}
              />
            </div>
          ) : (
          <Link key={note.id} href={`/notes/${note.id}`} className="card">
            <div className="space">
              <span className={`tag ${note.kind === "pyq" ? "tag-note" : ""}`}>
                {note.kind === "pyq" ? "PYQ" : "NOTE"} · {note.unit}
              </span>
              <span className="caption muted">PDF · {note.pages}p</span>
            </div>
            <AudienceBadge visibility={note.visibility} label={note.audience_label} />
            <h2 className="h3" style={{ marginTop: 10 }}>
              {note.title}
            </h2>
            <p className="muted" style={{ marginTop: 8 }}>
              {note.body.slice(0, 110)}
            </p>
            <div className="space caption muted" style={{ marginTop: 12 }}>
              <span>
                {note.author} · Sec {note.section}
              </span>
              <span>
                ★ {note.rating} · {note.saves} saves
              </span>
            </div>
          </Link>
          ),
        )}
      </div>
    </div>
  );
}

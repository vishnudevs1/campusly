import Link from "next/link";
import { AudienceBadge } from "@/components/AudienceBadge";
import { IntentLink } from "@/components/IntentLink";
import { PageHeader } from "@/components/PageHeader";
import { PyqCard } from "@/components/notes/PyqCard";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type NotesTab = "pyq" | "notes" | "shared";

function notesHref(tab: NotesTab, filters: { subject?: string; semester?: string; unit?: string }) {
  const params = new URLSearchParams();
  if (tab !== "pyq") params.set("tab", tab);
  if (filters.subject) params.set("subject", filters.subject);
  if (filters.semester) params.set("semester", filters.semester);
  if (filters.unit) params.set("unit", filters.unit);
  const query = params.toString();
  return query ? `/notes?${query}` : "/notes";
}

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; subject?: string; semester?: string; unit?: string }>;
}) {
  const params = await searchParams;
  const tab: NotesTab = params.tab === "notes" || params.tab === "shared" ? params.tab : "pyq";
  const subject = (params.subject ?? "").trim();
  const semester = (params.semester ?? "").trim();
  const unit = (params.unit ?? "").trim();
  const user = await getSessionUser();
  const shared = tab === "shared";
  const kind = tab === "notes" ? "note" : tab === "pyq" ? "pyq" : null;
  const filters = { subject, semester, unit };

  const notes = await sql<{
    id: string;
    title: string;
    body: string;
    kind: string;
    unit: string | null;
    subject: string | null;
    semester: number | null;
    pages: number;
    rating: string;
    saves: number;
    author: string;
    section: string | null;
    visibility: string;
    audience_label: string | null;
  }>(
    shared
      ? `select n.id, n.title, n.body, n.kind, n.unit, n.pages, n.rating, n.saves, n.visibility, n.audience_label,
                u.name as author, u.section
         from notes n
         join users u on u.id = n.author_id
         join note_recipients r on r.note_id = n.id
         where r.user_id = $1 and n.deleted_at is null and n.hidden = false
           and ($2 = '' or coalesce(n.subject, n.unit, '') = $2)
           and ($3 = '' or n.semester::text = $3)
           and ($4 = '' or coalesce(n.unit, '') = $4)
         order by n.created_at desc, n.id desc
         limit 48`
      : `select n.*, u.name as author, u.section from notes n join users u on u.id = n.author_id
         where n.college_id = 'col-vgu' and n.deleted_at is null and n.hidden = false
           and n.kind = $1
           and ($2 = '' or coalesce(n.subject, n.unit, '') = $2)
           and ($3 = '' or n.semester::text = $3)
           and ($4 = '' or coalesce(n.unit, '') = $4)
         order by n.created_at desc, n.id desc
         limit 48`,
    shared ? [user?.id ?? "", subject, semester, unit] : [kind, subject, semester, unit],
  );

  const facets = await sql<{ subject: string | null; semester: number | null; unit: string | null }>(
    shared
      ? `select distinct n.subject, n.semester, n.unit from notes n
         join note_recipients r on r.note_id = n.id
         where r.user_id = $1 and n.deleted_at is null and n.hidden = false`
      : `select distinct subject, semester, unit from notes
         where college_id = 'col-vgu' and deleted_at is null and hidden = false and kind = $1`,
    shared ? [user?.id ?? ""] : [kind],
  );
  const subjects = [...new Set(facets.map((row) => row.subject).filter((value): value is string => Boolean(value)))].sort();
  const semesters = [...new Set(facets.map((row) => row.semester).filter((value): value is number => value != null))].sort(
    (a, b) => a - b,
  );
  const units = [...new Set(facets.map((row) => row.unit).filter((value): value is string => Boolean(value)))].sort();

  return (
    <div className="page page-notes">
      <PageHeader
        icon="notes"
        tone="notes"
        eyebrow="Shared library · VGU Jaipur"
        title="Notes & Previous-Year Papers"
        actionHref="/notes/new"
        actionLabel="+ Upload note / PYQ"
        tabs={
          <>
            <Link href={notesHref("pyq", filters)} className={tab === "pyq" ? "on" : ""}>
              PYQs
            </Link>
            <Link href={notesHref("notes", filters)} className={tab === "notes" ? "on" : ""}>
              Notes
            </Link>
            <Link href={notesHref("shared", filters)} className={shared ? "on" : ""} data-testid="shared-with-me">
              Shared with me
            </Link>
          </>
        }
      />
      <div className="notes-filters" data-testid="notes-filters">
        <div className="filter-scroll" aria-label="Subject filters">
          <Link href={notesHref(tab, { ...filters, subject: "" })} className={`chip ${subject ? "" : "chip-on"}`}>
            All subjects
          </Link>
          {subjects.map((value) => (
            <Link
              key={value}
              href={notesHref(tab, { ...filters, subject: value })}
              className={`chip ${subject === value ? "chip-on" : ""}`}
            >
              {value}
            </Link>
          ))}
        </div>
        <div className="filter-scroll" aria-label="Semester filters">
          <Link href={notesHref(tab, { ...filters, semester: "" })} className={`chip ${semester ? "" : "chip-on"}`}>
            All semesters
          </Link>
          {semesters.map((value) => (
            <Link
              key={value}
              href={notesHref(tab, { ...filters, semester: String(value) })}
              className={`chip ${semester === String(value) ? "chip-on" : ""}`}
            >
              Sem {value}
            </Link>
          ))}
        </div>
        {units.length > 0 ? (
          <div className="filter-scroll" aria-label="Unit filters">
            <Link href={notesHref(tab, { ...filters, unit: "" })} className={`chip ${unit ? "" : "chip-on"}`}>
              All units
            </Link>
            {units.map((value) => (
              <Link
                key={value}
                href={notesHref(tab, { ...filters, unit: value })}
                className={`chip ${unit === value ? "chip-on" : ""}`}
              >
                {value}
              </Link>
            ))}
          </div>
        ) : null}
      </div>
      {notes.length === 0 ? (
        <div className="empty card">
          <strong>
            {shared ? "Nothing shared with you yet" : tab === "pyq" ? "No PYQs match these filters" : "No notes match these filters"}
          </strong>
          <p>
            {tab === "pyq"
              ? "Upload a previous-year paper for your subject and semester so classmates can find it fast."
              : "Upload notes for this subject, or clear a filter to see more."}
          </p>
          <Link href="/notes/new" className="btn btn-primary">
            Upload note / PYQ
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
                subject={note.subject || note.unit || "PYQ"}
                year={/\d{4}/.test(note.unit || "") ? (note.unit || "").slice(0, 4) : "PYQ"}
                exam={(note.unit || "").toLowerCase().includes("mid") || note.title.toLowerCase().includes("mid") ? "MID SEM" : "END SEM"}
                pages={note.pages}
                sizeLabel={`${note.pages} pages`}
                semester={note.semester}
              />
            </div>
          ) : (
            <IntentLink key={note.id} href={`/notes/${note.id}`} className="card">
              <div className="space">
                <span className="tag">
                  NOTE · {note.subject || note.unit}
                  {note.semester ? ` · Sem ${note.semester}` : ""}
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
            </IntentLink>
          ),
        )}
      </div>
    </div>
  );
}

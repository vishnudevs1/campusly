import Link from "next/link";
import { CodeBlock } from "@/components/CodeBlock";
import { PageHeader } from "@/components/PageHeader";
import { AudienceBadge } from "@/components/AudienceBadge";
import { sql } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const LANGUAGES = ["Solidity", "C++", "Python", "TypeScript", "SQL"];

export default async function SnippetsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; lang?: string }>;
}) {
  const { tab, lang: rawLang } = await searchParams;
  const user = await getSessionUser();
  const shared = tab === "shared";
  const lang = !shared && rawLang && LANGUAGES.includes(rawLang) ? rawLang : "";
  const snippets = await sql<{
    id: string;
    title: string;
    language: string;
    code: string;
    stars: number;
    forks: number;
    created_at: string;
    author: string;
    linked_note_id: string | null;
    linked_event_id: string | null;
    visibility: string;
    audience_label: string | null;
  }>(
    shared
      ? `select s.*, u.name as author from snippets s
         join users u on u.id = s.author_id
         join snippet_recipients r on r.snippet_id = s.id
         where r.user_id = $1 and s.deleted_at is null
         order by s.created_at desc limit 24`
      : `select s.*, u.name as author from snippets s join users u on u.id = s.author_id
         where s.college_id = 'col-vgu' and s.deleted_at is null and s.hidden = false
           and ($1 = '' or lower(s.language) = lower($1))
         order by s.created_at desc, s.id desc limit 24`,
    shared ? [user?.id ?? ""] : [lang],
  );
  return (
    <div className="page page-snippets">
      <PageHeader
        icon="code"
        tone="code"
        eyebrow="Code library · star, fork and attach to notes"
        title="Code Snippets"
        actionHref="/snippets/new"
        actionLabel="+ New snippet"
        tabs={
          <>
            <Link href="/snippets" className={!shared && !lang ? "on" : ""}>
              All
            </Link>
            {LANGUAGES.map((language) => (
              <Link
                key={language}
                href={`/snippets?lang=${encodeURIComponent(language)}`}
                className={!shared && lang === language ? "on" : ""}
              >
                {language}
              </Link>
            ))}
            <Link href="/snippets?tab=shared" className={shared ? "on" : ""}>
              Shared with me
            </Link>
          </>
        }
      />
      {snippets.length === 0 ? (
        <div className="empty card">
          <strong>{shared ? "Nothing shared with you yet" : lang ? `No ${lang} snippets yet` : "No snippets yet"}</strong>
          <p>{shared ? "Snippets shared directly with you will appear here." : "Share the first lab solution or starter contract."}</p>
        </div>
      ) : null}
      <div className="grid-2">
        {snippets.map((snippet) => (
          <article key={snippet.id} className="card">
            <div className="space">
              <span className="tag tag-code">{snippet.language.toUpperCase()}</span>
              <AudienceBadge visibility={snippet.visibility} label={snippet.audience_label} />
              <span className="caption muted">
                {snippet.author} · {timeAgo(snippet.created_at)}
              </span>
            </div>
            <Link href={`/snippets/${snippet.id}`}>
              <h2 className="h3" style={{ margin: "10px 0" }}>
                {snippet.title}
              </h2>
            </Link>
            <CodeBlock code={snippet.code} maxLines={4} />
            <div className="actions">
              <span>★ {snippet.stars}</span>
              <span>⑂ {snippet.forks} forks</span>
              {snippet.linked_event_id ? <span>Linked to 1 event</span> : null}
              {snippet.linked_note_id ? <span>Linked to Unit 3 Note</span> : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { AudienceBadge } from "@/components/AudienceBadge";
import { ChatPanelLazy } from "@/components/ChatPanelLazy";
import { CodeBlock } from "@/components/CodeBlock";
import { OwnerActions } from "@/components/OwnerActions";
import { ReportButton } from "@/components/ReportButton";
import { StarSnippetButton } from "@/components/StarSnippetButton";
import { canViewSnippet, loadSnippetGate } from "@/lib/audience";
import { sql, sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function SnippetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const gate = await loadSnippetGate(id);
  if (!gate || gate.deleted_at) notFound();
  if (!(await canViewSnippet(user, gate))) {
    return (
      <div className="page">
        <h1 className="h1">Forbidden</h1>
        <p>You do not have access to this snippet.</p>
      </div>
    );
  }
  const rows = await sqlAs<{
    id: string;
    title: string;
    language: string;
    code: string;
    description: string;
    stars: number;
    forks: number;
    version: number;
    author: string;
    author_id: string;
    initials: string;
    created_at: string;
    visibility: string;
    audience_label: string | null;
    edited_at: string | null;
  }>(
    { id: "system", role: "admin" },
    `select s.*, u.name as author, u.initials from snippets s join users u on u.id = s.author_id where s.id = $1`,
    [id],
  );
  const snippet = rows[0];
  if (!snippet) notFound();
  const versions = await sql<{ version: number; label: string }>(
    "select version, label from snippet_versions where snippet_id = $1 order by version desc",
    [id],
  );
  const thread = (
    await sql<{ id: string }>("select id from conversations where item_kind = 'snippet' and item_id = $1", [id])
  )[0];
  return (
    <div className="page detail-grid">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="caption muted">Snippets / {snippet.language} / {snippet.id}</div>
        <span className="tag tag-code">
          {snippet.language.toUpperCase()} · v{snippet.version}
        </span>
        <h1 className="h1">{snippet.title}</h1>
        <AudienceBadge visibility={snippet.visibility} label={snippet.audience_label} />
        {snippet.edited_at ? <div className="caption muted">edited {new Date(snippet.edited_at).toLocaleString()}</div> : null}
        <div className="caption muted">
          <Link href="/snippets">← Snippets</Link>
        </div>
        <div className="row">
          <span className="avatar avatar-sm">{snippet.initials}</span>
          <span>
            {snippet.author} · Build Club VGU · v1.{snippet.version}
          </span>
          <StarSnippetButton snippetId={snippet.id} stars={snippet.stars} />
          <span className="chip">⑂ Fork · {snippet.forks}</span>
          <span className="btn btn-primary">Copy</span>
        </div>
        <OwnerActions
          kind="snippet"
          id={snippet.id}
          title={snippet.title}
          body={snippet.code}
          canEdit={Boolean(user && (user.id === snippet.author_id || user.role === "admin"))}
        />
        <CodeBlock code={snippet.code} />
        <p className="secondary">{snippet.description}</p>
        {thread ? (
          <ChatPanelLazy conversationId={thread.id} title="Comments" canPost={Boolean(user)} currentUserId={user?.id} />
        ) : null}
      </div>
      <aside>
        <div className="eyebrow">Version history</div>
        {versions.map((v) => (
          <div key={v.label} className="card" style={{ marginTop: 8 }}>
            v{v.version} · {v.label}
          </div>
        ))}
        {snippet.visibility === "everyone" ? (
          <Link href={`/share/snippets/${snippet.id}`} className="btn btn-secondary" style={{ marginTop: 16 }}>
            Share link
          </Link>
        ) : null}
        <div style={{ marginTop: 16 }}>
          <ReportButton targetKind="snippet" targetId={snippet.id} />
        </div>
      </aside>
    </div>
  );
}

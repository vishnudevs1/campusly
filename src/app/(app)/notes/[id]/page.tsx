import Link from "next/link";
import { notFound } from "next/navigation";
import { AudienceBadge } from "@/components/AudienceBadge";
import { BackLink } from "@/components/BackLink";
import { ChatPanel } from "@/components/ChatPanel";
import { CodeBlock } from "@/components/CodeBlock";
import { OwnerActions } from "@/components/OwnerActions";
import { RecipientEditor } from "@/components/RecipientEditor";
import { ReportButton } from "@/components/ReportButton";
import { RemindMeButton } from "@/components/RemindMeButton";
import { NoteTools } from "@/components/notes/NoteTools";
import { canViewNote, loadNoteGate, signFileUrl } from "@/lib/audience";
import { sql, sqlAs } from "@/lib/db";
import { formatBytes } from "@/lib/note-download";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const gate = await loadNoteGate(id);
  if (!gate || gate.deleted_at) notFound();
  if (!(await canViewNote(user, gate))) {
    return (
      <div className="page">
        <h1 className="h1">Forbidden</h1>
        <p>You do not have access to this note.</p>
      </div>
    );
  }
  const notes = await sqlAs<{
    id: string;
    title: string;
    body: string;
    pages: number;
    file_name: string | null;
    file_id: string | null;
    kind: string;
    likes: number;
    saves: number;
    attached_snippet_id: string | null;
    author: string;
    author_id: string;
    initials: string;
    rating: string;
    unit: string | null;
    subject: string | null;
    semester: number | null;
    file_size: number | null;
    visibility: string;
    audience_label: string | null;
    edited_at: string | null;
  }>(
    { id: "system", role: "admin" },
    `select n.*, u.name as author, u.initials, up.size as file_size
     from notes n
     join users u on u.id = n.author_id
     left join uploads up on up.id = n.file_id
     where n.id = $1`,
    [id],
  );
  const note = notes[0];
  if (!note) notFound();
  const snippet = note.attached_snippet_id
    ? (
        await sql<{ id: string; title: string; code: string; stars: number }>(
          "select id, title, code, stars from snippets where id = $1",
          [note.attached_snippet_id],
        )
      )[0]
    : null;
  const related = await sql<{ id: string; title: string; saves: number; unit: string | null }>(
    "select id, title, saves, unit from notes where id <> $1 and visibility = 'everyone' and deleted_at is null order by saves desc limit 2",
    [id],
  );
  const thread = (
    await sql<{ id: string }>(
      "select id from conversations where item_kind = 'note' and item_id = $1",
      [id],
    )
  )[0];
  const recipients =
    user?.id === note.author_id
      ? await sql<{ id: string; name: string }>(
          `select u.id, u.name from note_recipients r join users u on u.id = r.user_id where r.note_id = $1`,
          [id],
        )
      : [];
  const fileUrl = note.file_id
    ? note.visibility === "everyone" || !user
      ? `/api/files/${note.file_id}`
      : await signFileUrl(note.file_id, user.id)
    : "";

  return (
    <div className="page detail-grid">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <BackLink href="/notes" label="Back to Notes & PYQs" />
        <div className="caption muted">
          Notes / {note.subject || note.unit || "Campus"}
          {note.semester ? ` · Sem ${note.semester}` : ""}
          {note.unit ? ` / ${note.unit}` : ""}
        </div>
        <h1 className="h1">{note.title}</h1>
        <AudienceBadge visibility={note.visibility} label={note.audience_label} />
        {note.edited_at ? <div className="caption muted">edited {new Date(note.edited_at).toLocaleString()}</div> : null}
        <div className="row">
          <span className="avatar avatar-sm">{note.initials}</span>
          <div>
            <strong>{note.author}</strong>
            <div className="caption muted">★ {note.rating}</div>
          </div>
          <span className="chip">♡ {note.likes}</span>
          <span className="chip">☆ Save ({note.saves})</span>
          {note.visibility === "everyone" ? (
            <Link href={`/share/notes/${note.id}`} className="btn btn-secondary">
              Copy WhatsApp link
            </Link>
          ) : null}
        </div>
        <OwnerActions
          kind="note"
          id={note.id}
          title={note.title}
          body={note.body}
          canEdit={Boolean(user && (user.id === note.author_id || user.role === "admin"))}
        />
        {user?.id === note.author_id && note.visibility === "specific" ? (
          <RecipientEditor noteId={note.id} recipients={recipients} />
        ) : null}
        <NoteTools
          noteId={note.id}
          title={note.title}
          subject={note.unit || "Notes"}
          author={note.author}
          kind={note.kind}
          pages={note.pages}
          sizeLabel={note.file_size ? formatBytes(note.file_size) : "PDF"}
          fileUrl={fileUrl}
        />
        {user ? (
          <RemindMeButton
            title={`Revise ${note.title}`}
            startsAt={new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()}
            kind="Study"
            sourceKind="note"
            sourceId={note.id}
          />
        ) : null}
        <div className="note-page">{note.body}</div>
        {snippet ? (
          <div className="deadlines">
            <div className="space">
              <Link href={`/snippets/${snippet.id}`}>
                ATTACHED SNIPPET · C++ {snippet.title}
              </Link>
              <span className="caption">★ {snippet.stars}</span>
            </div>
            <CodeBlock code={snippet.code} maxLines={3} />
          </div>
        ) : null}
        {thread ? (
          <ChatPanel conversationId={thread.id} title="Discussion" canPost={Boolean(user)} currentUserId={user?.id} />
        ) : null}
      </div>
      <aside>
        <div className="eyebrow">Related notes</div>
        {related.map((item) => (
          <Link key={item.id} href={`/notes/${item.id}`} className="card" style={{ display: "block", marginTop: 12 }}>
            <div className="tag tag-note">{item.unit}</div>
            <strong>{item.title}</strong>
            <div className="caption muted">{item.saves} saves</div>
          </Link>
        ))}
        <div style={{ marginTop: 24 }}>
          <ReportButton targetKind="note" targetId={id} />
          <ReportButton targetKind="user" targetId={note.author_id} />
        </div>
      </aside>
    </div>
  );
}

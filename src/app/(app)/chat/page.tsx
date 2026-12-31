import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ChatIndexPage() {
  const user = await getSessionUser();
  const lounges = await sql<{ id: string; title: string }>(
    "select id, title from conversations where kind = 'lounge' order by title",
  );
  const dms = user
    ? await sql<{ id: string; title: string }>(
        `select c.id, c.title from conversations c
         join conversation_members m on m.conversation_id = c.id
         where c.kind = 'dm' and m.user_id = $1`,
        [user.id],
      )
    : [];
  return (
    <div className="page page-chat">
      <PageHeader
        icon="chat"
        tone="chat"
        eyebrow="Circle lounges and threads"
        title="Lounge and Chat"
        actionHref="/chat/lounge-build"
        actionLabel="+ Open lounge"
        tabs={
          <>
            <span className="on">Lounges</span>
            <span>Direct messages</span>
          </>
        }
      />
      {lounges.map((lounge) => (
        <Link key={lounge.id} href={`/chat/${lounge.id}`} className="card space">
          <strong>{lounge.title}</strong>
          <span className="caption muted">Open lounge</span>
        </Link>
      ))}
      {dms.map((dm) => (
        <Link key={dm.id} href={`/chat/${dm.id}`} className="card space">
          <strong>{dm.title}</strong>
          <span className="caption muted">Direct message</span>
        </Link>
      ))}
    </div>
  );
}

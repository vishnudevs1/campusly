import Link from "next/link";
import { IntentLink } from "@/components/IntentLink";
import { PageHeader } from "@/components/PageHeader";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ChatIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "dm" ? "dm" : "lounges";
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
            <Link href="/chat" className={tab === "lounges" ? "on" : ""}>
              Lounges ({lounges.length})
            </Link>
            <Link href="/chat?tab=dm" className={tab === "dm" ? "on" : ""}>
              Direct messages ({dms.length})
            </Link>
          </>
        }
      />
      {tab === "lounges" ? (
        lounges.length === 0 ? (
          <div className="empty card">
            <strong>No lounges yet</strong>
            <p>Open a lounge to start the conversation.</p>
          </div>
        ) : (
          lounges.map((lounge) => (
            <IntentLink key={lounge.id} href={`/chat/${lounge.id}`} className="card space">
              <strong>{lounge.title}</strong>
              <span className="caption muted">Open lounge →</span>
            </IntentLink>
          ))
        )
      ) : dms.length === 0 ? (
        <div className="empty card">
          <strong>No direct messages yet</strong>
          <p>Start a conversation from a profile or an item thread.</p>
        </div>
      ) : (
        dms.map((dm) => (
          <IntentLink key={dm.id} href={`/chat/${dm.id}`} className="card space">
            <strong>{dm.title}</strong>
            <span className="caption muted">Open message →</span>
          </IntentLink>
        ))
      )}
    </div>
  );
}

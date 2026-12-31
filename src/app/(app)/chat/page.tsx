import Link from "next/link";
import { IntentLink } from "@/components/IntentLink";
import { PageHeader } from "@/components/PageHeader";
import { timeAgo } from "@/lib/format";
import { getSessionUser } from "@/lib/session";
import { conversationPreviews, unreadCounts } from "@/lib/unread";

export const dynamic = "force-dynamic";

export default async function ChatIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "dm" ? "dm" : "lounges";
  const user = await getSessionUser();
  const lounges = user ? await conversationPreviews(user.id, "lounge") : [];
  const dms = user ? await conversationPreviews(user.id, "dm") : [];
  const unread = user ? (await unreadCounts(user.id)).chat : 0;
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
      {unread > 0 ? <p className="caption muted">{unread} unread</p> : null}
      {tab === "lounges" ? (
        lounges.length === 0 ? (
          <div className="empty card">
            <strong>No lounges yet</strong>
            <p>Open a lounge to start the conversation.</p>
          </div>
        ) : (
          lounges.map((lounge) => (
            <IntentLink key={lounge.id} href={`/chat/${lounge.id}`} className="card space lounge-row">
              <div>
                <strong>{lounge.title}</strong>
                <div className="caption muted">{lounge.last_body?.trim() || "No messages yet"}</div>
              </div>
              <div className="lounge-row-meta">
                {lounge.last_at ? <span className="caption muted">{timeAgo(lounge.last_at)}</span> : null}
                {lounge.unread > 0 ? <span className="badge">{lounge.unread}</span> : null}
              </div>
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
          <IntentLink key={dm.id} href={`/chat/${dm.id}`} className="card space lounge-row">
            <div>
              <strong>{dm.title}</strong>
              <div className="caption muted">{dm.last_body?.trim() || "No messages yet"}</div>
            </div>
            <div className="lounge-row-meta">
              {dm.last_at ? <span className="caption muted">{timeAgo(dm.last_at)}</span> : null}
              {dm.unread > 0 ? <span className="badge">{dm.unread}</span> : null}
            </div>
          </IntentLink>
        ))
      )}
    </div>
  );
}

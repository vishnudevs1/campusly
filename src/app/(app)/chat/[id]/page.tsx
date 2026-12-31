import Link from "next/link";
import { notFound } from "next/navigation";
import { ChatPanel } from "@/components/ChatPanel";
import { BackLink } from "@/components/BackLink";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { canReadConversation } from "@/lib/conversation-access";
import { CircleAccess } from "@/lib/circle-access";
import { canViewCircle } from "@/lib/permissions";
import { resolveTheme } from "@/lib/theme";
import { conversationPreviews, unreadCounts } from "@/lib/unread";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ChatRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  await CircleAccess.ensureAnnounce(id);
  const rows = await sql<{ id: string; title: string; kind: string; theme: string; circle_id: string | null }>(
    "select id, title, kind, theme, circle_id from conversations where id = $1",
    [id],
  );
  const room = rows[0];
  if (!room) notFound();
  if (!(await canReadConversation(id, user))) notFound();
  const circle = room.circle_id
    ? (await sql<{ name: string; theme: string; visibility: string }>("select name, theme, visibility from circles where id = $1", [room.circle_id]))[0]
    : null;
  if (circle && room.circle_id) {
    const member = user
      ? await sql("select 1 from circle_members where circle_id = $1 and user_id = $2", [room.circle_id, user.id])
      : [];
    if (!canViewCircle({ visibility: circle.visibility, isMember: member.length > 0 })) notFound();
  }
  const theme = resolveTheme({ circleTheme: circle?.theme, conversationTheme: room.theme });
  const lounges = user ? await conversationPreviews(user.id, "lounge") : [];
  const dms = user ? await conversationPreviews(user.id, "dm") : [];
  const unread = user ? (await unreadCounts(user.id)).chat : 0;
  return (
    <div className="lounge-shell" data-theme={theme}>
      <div className="back-bar">
        <BackLink href="/chat" label="Back to Chat" />
      </div>
      <aside className="lounge-side">
        <div className="space">
          <h2 className="h3">Lounges</h2>
          {unread > 0 ? <span className="tag tag-chat">{unread} unread</span> : null}
        </div>
        <input className="field" placeholder="Search lounges or friends..." />
        <div className="eyebrow">Circle lounges</div>
        {lounges.map((lounge) => (
          <Link key={lounge.id} href={`/chat/${lounge.id}`} className={`chat-item ${lounge.id === id ? "on" : ""}`}>
            <strong>{lounge.title}</strong>
            <div className="caption muted">{lounge.last_body?.trim() || "No messages yet"}</div>
            <div className="lounge-row-meta">
              {lounge.last_at ? <span className="caption muted">{timeAgo(lounge.last_at)}</span> : null}
              {lounge.unread > 0 ? <span className="badge">{lounge.unread}</span> : null}
            </div>
          </Link>
        ))}
        <div className="eyebrow">Direct messages</div>
        {dms.map((dm) => (
          <Link key={dm.id} href={`/chat/${dm.id}`} className="chat-item">
            <strong>{dm.title}</strong>
          </Link>
        ))}
      </aside>
      <ChatPanel
        conversationId={room.id}
        title={room.title}
        subtitle={
          room.kind === "lounge"
            ? circle
              ? `Linked to ${circle.name}`
              : "Campus-wide lounge"
            : room.kind === "dm"
              ? "Direct message"
              : room.kind === "announce"
                ? "Announcements · replies stay under each post"
                : "Item thread"
        }
        canPost={Boolean(user)}
        currentUserId={user?.id}
      />
    </div>
  );
}

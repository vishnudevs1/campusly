import { canViewNote, canViewSnippet, loadNoteGate, loadSnippetGate } from "./audience";
import { sqlAs } from "./db";
import { canViewCircle } from "./permissions";
import { Slowmode } from "./slowmode";
import type { CampusUser } from "./session";

const admin = { id: "system", role: "admin" };

const MANAGE_ROLES = new Set(["admin", "faculty", "class_rep", "moderator"]);

type RoomRow = {
  id: string;
  kind: string;
  item_kind: string | null;
  item_id: string | null;
  circle_id: string | null;
  circle_visibility: string | null;
  slowmode_seconds: number;
  member: boolean;
  circle_member: boolean;
  moderator: boolean;
  read_at: string | null;
  typing: string[];
};

export type ConversationRoom = {
  id: string;
  kind: string;
  circle_id: string | null;
  canRead: boolean;
  canManage: boolean;
  slowmodeSeconds: number;
  readAt: string | null;
  typing: string[];
};

const ROOM_SQL = `
select c.id, c.kind, c.item_kind, c.item_id, c.circle_id,
       circ.visibility as circle_visibility,
       coalesce(circ.slowmode_seconds, 0) as slowmode_seconds,
       exists(select 1 from conversation_members m where m.conversation_id = c.id and m.user_id = $2) as member,
       exists(select 1 from circle_members cm where cm.circle_id = c.circle_id and cm.user_id = $2) as circle_member,
       exists(select 1 from circle_moderators mo where mo.circle_id = c.circle_id and mo.user_id = $2) as moderator,
       (select max(last_read_at) from conversation_members where conversation_id = c.id and user_id <> $2) as read_at,
       (select coalesce(array_agg(u.name), '{}')
          from typing t join users u on u.id = t.user_id
         where t.conversation_id = c.id and t.until > now() and t.user_id <> $2) as typing
from conversations c
left join circles circ on circ.id = c.circle_id
where c.id = $1`;

function canReadRoom(row: RoomRow, user: CampusUser | null): boolean | null {
  if (user?.role === "admin") return true;
  if ((row.kind === "lounge" || row.kind === "announce") && !row.circle_id) return Boolean(user);
  if (row.kind === "dm") return Boolean(user) && row.member;
  if (row.circle_id) {
    return canViewCircle({
      visibility: row.circle_visibility || "private",
      isMember: row.circle_member,
    });
  }
  if (row.kind === "thread" && (row.item_kind === "event" || row.item_kind === "news")) return Boolean(user);
  if (row.kind === "thread" && (row.item_kind === "note" || row.item_kind === "snippet")) return null;
  return Boolean(user) && row.member;
}

// One query answers access, slowmode, moderator status, typing names and the
// read watermark for a conversation; the chat route renders the room from it.
export async function loadConversationRoom(
  conversationId: string,
  user: CampusUser | null,
): Promise<ConversationRoom | null> {
  const rows = await sqlAs<RoomRow>(admin, ROOM_SQL, [conversationId, user?.id ?? ""]);
  const row = rows[0];
  if (!row) return null;
  let canRead = canReadRoom(row, user);
  if (canRead === null) {
    if (row.kind === "thread" && row.item_kind === "note" && row.item_id) {
      const note = await loadNoteGate(row.item_id);
      canRead = Boolean(note && (await canViewNote(user, note)));
    } else if (row.kind === "thread" && row.item_kind === "snippet" && row.item_id) {
      const snippet = await loadSnippetGate(row.item_id);
      canRead = Boolean(snippet && (await canViewSnippet(user, snippet)));
    } else {
      canRead = Boolean(user);
    }
  }
  const canManage = Boolean(
    user && (MANAGE_ROLES.has(user.role || "") || (row.circle_id ? row.moderator : user.role === "admin")),
  );
  return {
    id: row.id,
    kind: row.kind,
    circle_id: row.circle_id,
    canRead,
    canManage,
    slowmodeSeconds: Slowmode.clamp(Number(row.slowmode_seconds ?? 0)),
    readAt: row.read_at,
    typing: Array.isArray(row.typing) ? row.typing : [],
  };
}

export async function canReadConversation(conversationId: string, user: CampusUser | null) {
  const rows = await sqlAs<{
    id: string;
    kind: string;
    item_kind: string | null;
    item_id: string | null;
    circle_id: string | null;
  }>(admin, "select id, kind, item_kind, item_id, circle_id from conversations where id = $1", [conversationId]);
  const room = rows[0];
  if (!room) return false;
  if (user?.role === "admin") return true;

  if ((room.kind === "lounge" || room.kind === "announce") && !room.circle_id) return Boolean(user);

  if (room.kind === "dm") {
    if (!user) return false;
    const member = await sqlAs(admin, "select 1 from conversation_members where conversation_id = $1 and user_id = $2", [
      conversationId,
      user.id,
    ]);
    return member.length > 0;
  }

  if (room.circle_id) {
    const circle = await sqlAs<{ visibility: string }>(admin, "select visibility from circles where id = $1", [room.circle_id]);
    const member = user
      ? await sqlAs(admin, "select 1 from circle_members where circle_id = $1 and user_id = $2", [room.circle_id, user.id])
      : [];
    return canViewCircle({ visibility: circle[0]?.visibility || "private", isMember: member.length > 0 });
  }

  if (room.kind === "thread" && room.item_kind === "note" && room.item_id) {
    const note = await loadNoteGate(room.item_id);
    return Boolean(note && (await canViewNote(user, note)));
  }
  if (room.kind === "thread" && room.item_kind === "snippet" && room.item_id) {
    const snippet = await loadSnippetGate(room.item_id);
    return Boolean(snippet && (await canViewSnippet(user, snippet)));
  }
  if (room.kind === "thread" && (room.item_kind === "event" || room.item_kind === "news")) {
    return Boolean(user);
  }

  if (!user) return false;
  const member = await sqlAs(admin, "select 1 from conversation_members where conversation_id = $1 and user_id = $2", [
    conversationId,
    user.id,
  ]);
  return member.length > 0;
}

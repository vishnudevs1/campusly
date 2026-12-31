import { canViewNote, canViewSnippet, loadNoteGate, loadSnippetGate } from "./audience";
import { sqlAs } from "./db";
import { canViewCircle } from "./permissions";
import type { CampusUser } from "./session";

const admin = { id: "system", role: "admin" };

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

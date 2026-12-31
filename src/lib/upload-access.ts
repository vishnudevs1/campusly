import { canViewNote, noteForUpload, verifyFileSig } from "./audience";
import { canReadConversation } from "./conversation-access";
import { sqlAs } from "./db";
import { getSessionUser } from "./session";

const admin = { id: "system", role: "admin" };

export async function canReadUpload(request: Request, id: string, kind: "file" | "media" = "file") {
  const user = await getSessionUser();
  if (user?.role === "admin") return true;

  const lost = await sqlAs<{ author_id: string; photo_id: string | null; photo_original_id: string | null }>(
    admin,
    "select author_id, photo_id, photo_original_id from lost_found_items where photo_id = $1 or photo_original_id = $1",
    [id],
  );
  if (lost[0]) {
    if (!user) return false;
    if (lost[0].photo_original_id === id && user.id !== lost[0].author_id) return false;
    return true;
  }

  const note = await noteForUpload(id);
  if (note) {
    if (note.visibility === "everyone" && !note.deleted_at && !note.hidden) return true;
    if (!(await canViewNote(user, note))) return false;
    if (kind === "media") return true;
    const url = new URL(request.url);
    const exp = Number(url.searchParams.get("exp") || 0);
    const uid = url.searchParams.get("uid") || "";
    const sig = url.searchParams.get("sig") || "";
    if (!user || uid !== user.id || !(await verifyFileSig(id, uid, exp, sig))) return false;
    return true;
  }

  const photo = await sqlAs<{ hidden: boolean; deleted_at: string | null; author_id: string }>(
    admin,
    `select e.hidden, e.deleted_at, e.author_id
     from event_photos p
     join events e on e.id = p.event_id
     where p.upload_id = $1
     limit 1`,
    [id],
  );
  if (photo[0]) {
    if (!photo[0].deleted_at && !photo[0].hidden) return true;
    return Boolean(user && (user.role === "admin" || user.id === photo[0].author_id));
  }

  const startupLogo = await sqlAs<{
    submitter_id: string;
    approval_status: string;
    hidden: boolean;
    deleted_at: string | null;
  }>(
    admin,
    `select submitter_id, approval_status, hidden, deleted_at
     from startups
     where logo_upload_id = $1
     limit 1`,
    [id],
  );
  if (startupLogo[0]) {
    if (startupLogo[0].approval_status === "approved" && !startupLogo[0].deleted_at && !startupLogo[0].hidden) {
      return Boolean(user);
    }
    return Boolean(user && (user.role === "admin" || user.id === startupLogo[0].submitter_id));
  }

  const messages = await sqlAs<{ conversation_id: string }>(
    admin,
    "select conversation_id from messages where upload_id = $1 and deleted_at is null and hidden = false",
    [id],
  );
  for (const message of messages) {
    if (await canReadConversation(message.conversation_id, user)) return true;
  }

  const upload = await sqlAs<{ owner_id: string }>(admin, "select owner_id from uploads where id = $1 and deleted_at is null", [id]);
  return Boolean(user && upload[0]?.owner_id === user.id);
}

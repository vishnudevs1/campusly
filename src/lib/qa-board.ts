import { canViewNote, loadNoteGate } from "./audience";
import { collegeIdOf } from "./college";
import { sqlAs } from "./db";
import { MessageFilter } from "./message-filter";
import { QaDuplicates, type DuplicateHit } from "./qa-duplicates";
import type { CampusUser } from "./session";

const admin = { id: "system", role: "admin" };

export type QaAuthor = {
  id: string;
  name: string;
  initials: string;
  role: string | null;
};

export type QaAnswer = {
  id: string;
  body: string;
  created_at: string;
  verified_at: string | null;
  verified_by: string | null;
  author: QaAuthor;
};

export type QaQuestion = {
  id: string;
  body: string;
  created_at: string;
  duplicate_of: string | null;
  author: QaAuthor;
  answers: QaAnswer[];
  verified: boolean;
};

export class QaBoard {
  static readonly VERIFY_ROLES = new Set(["admin", "faculty", "class_rep", "moderator"]);

  static canVerify(user: Pick<CampusUser, "role"> | null | undefined): boolean {
    return Boolean(user?.role && QaBoard.VERIFY_ROLES.has(user.role));
  }

  static async conversationForNote(noteId: string): Promise<string | null> {
    const existing = await sqlAs<{ id: string }>(
      admin,
      "select id from conversations where item_kind = 'note' and item_id = $1",
      [noteId],
    );
    if (existing[0]) return existing[0].id;
    const notes = await sqlAs<{ id: string; title: string; college_id: string | null }>(
      admin,
      "select id, title, college_id from notes where id = $1 and deleted_at is null",
      [noteId],
    );
    const note = notes[0];
    if (!note) return null;
    const id = `thread-${note.id}`;
    await sqlAs(
      admin,
      `insert into conversations (id, kind, item_kind, item_id, title, college_id)
       values ($1, 'thread', 'note', $2, $3, $4)
       on conflict (id) do nothing`,
      [id, note.id, note.title, note.college_id || "col-vgu"],
    );
    return id;
  }

  static async canRead(noteId: string, user: CampusUser | null): Promise<boolean> {
    const gate = await loadNoteGate(noteId);
    if (!gate || gate.deleted_at) return false;
    return canViewNote(user, gate);
  }

  static async list(noteId: string, user: CampusUser | null): Promise<{ conversationId: string; questions: QaQuestion[] } | null> {
    if (!(await QaBoard.canRead(noteId, user))) return null;
    const conversationId = await QaBoard.conversationForNote(noteId);
    if (!conversationId) return null;
    const rows = await sqlAs<{
      id: string;
      body: string;
      created_at: string;
      parent_id: string | null;
      duplicate_of: string | null;
      verified_at: string | null;
      verified_by: string | null;
      author_id: string;
      author_name: string;
      author_initials: string;
      author_role: string | null;
    }>(
      admin,
      `select m.id, m.body, m.created_at, m.parent_id, m.duplicate_of, m.verified_at, m.verified_by,
              u.id as author_id, u.name as author_name, u.initials as author_initials, u.role as author_role
       from messages m join users u on u.id = m.author_id
       where m.conversation_id = $1 and m.deleted_at is null and m.hidden = false
       order by m.created_at asc, m.id asc`,
      [conversationId],
    );
    const questions = new Map<string, QaQuestion>();
    for (const row of rows) {
      if (row.parent_id) continue;
      questions.set(row.id, {
        id: row.id,
        body: row.body,
        created_at: row.created_at,
        duplicate_of: row.duplicate_of,
        author: {
          id: row.author_id,
          name: row.author_name,
          initials: row.author_initials,
          role: row.author_role,
        },
        answers: [],
        verified: false,
      });
    }
    for (const row of rows) {
      if (!row.parent_id) continue;
      const parent = questions.get(row.parent_id);
      if (!parent) continue;
      parent.answers.push({
        id: row.id,
        body: row.body,
        created_at: row.created_at,
        verified_at: row.verified_at,
        verified_by: row.verified_by,
        author: {
          id: row.author_id,
          name: row.author_name,
          initials: row.author_initials,
          role: row.author_role,
        },
      });
      if (row.verified_at) parent.verified = true;
    }
    return { conversationId, questions: [...questions.values()].reverse() };
  }

  static async similar(noteId: string, query: string, user: CampusUser | null): Promise<DuplicateHit[]> {
    const listed = await QaBoard.list(noteId, user);
    if (!listed) return [];
    return QaDuplicates.find(
      query,
      listed.questions.map((question) => ({ id: question.id, body: question.body })),
    );
  }

  static async ask(noteId: string, user: CampusUser, body: string, duplicateOf?: string | null) {
    if (!(await QaBoard.canRead(noteId, user))) return { ok: false as const, status: 403 };
    const conversationId = await QaBoard.conversationForNote(noteId);
    if (!conversationId) return { ok: false as const, status: 404 };
    const text = body.trim();
    if (!text) return { ok: false as const, status: 400 };
    const filtered = await MessageFilter.inspect(text, null);
    if (!filtered.ok) return { ok: false as const, status: 400, reason: filtered.reason };
    const similar = await QaBoard.similar(noteId, text, user);
    const id = crypto.randomUUID();
    const college = collegeIdOf(user as { college_id?: string });
    await sqlAs(
      { id: user.id, role: user.role || "student" },
      `insert into messages (id, conversation_id, author_id, body, kind, parent_id, duplicate_of, college_id)
       values ($1, $2, $3, $4, 'question', null, $5, $6)`,
      [id, conversationId, user.id, text, duplicateOf || similar[0]?.id || null, college],
    );
    return { ok: true as const, id, conversationId, duplicates: similar };
  }

  static async answer(noteId: string, user: CampusUser, parentId: string, body: string) {
    if (!(await QaBoard.canRead(noteId, user))) return { ok: false as const, status: 403 };
    const conversationId = await QaBoard.conversationForNote(noteId);
    if (!conversationId) return { ok: false as const, status: 404 };
    const parent = await sqlAs<{ id: string; conversation_id: string; parent_id: string | null }>(
      admin,
      "select id, conversation_id, parent_id from messages where id = $1 and deleted_at is null",
      [parentId],
    );
    if (!parent[0] || parent[0].conversation_id !== conversationId || parent[0].parent_id) {
      return { ok: false as const, status: 404 };
    }
    const text = body.trim();
    if (!text) return { ok: false as const, status: 400 };
    const filtered = await MessageFilter.inspect(text, null);
    if (!filtered.ok) return { ok: false as const, status: 400, reason: filtered.reason };
    const id = crypto.randomUUID();
    const college = collegeIdOf(user as { college_id?: string });
    await sqlAs(
      { id: user.id, role: user.role || "student" },
      `insert into messages (id, conversation_id, author_id, body, kind, parent_id, college_id)
       values ($1, $2, $3, $4, 'answer', $5, $6)`,
      [id, conversationId, user.id, text, parentId, college],
    );
    return { ok: true as const, id, conversationId };
  }

  static async verify(user: CampusUser, messageId: string) {
    if (!QaBoard.canVerify(user)) return { ok: false as const, status: 403 };
    const rows = await sqlAs<{
      id: string;
      parent_id: string | null;
      conversation_id: string;
      item_kind: string | null;
      item_id: string | null;
    }>(
      admin,
      `select m.id, m.parent_id, m.conversation_id, c.item_kind, c.item_id
       from messages m join conversations c on c.id = m.conversation_id
       where m.id = $1 and m.deleted_at is null`,
      [messageId],
    );
    const row = rows[0];
    if (!row || !row.parent_id || row.item_kind !== "note" || !row.item_id) {
      return { ok: false as const, status: 404 };
    }
    if (!(await QaBoard.canRead(row.item_id, user))) return { ok: false as const, status: 403 };
    await sqlAs(
      admin,
      `update messages set verified_at = null, verified_by = null
       where parent_id = $1 and id <> $2`,
      [row.parent_id, messageId],
    );
    await sqlAs(
      admin,
      `update messages set verified_at = now(), verified_by = $2 where id = $1`,
      [messageId, user.id],
    );
    return { ok: true as const, conversationId: row.conversation_id, noteId: row.item_id };
  }
}

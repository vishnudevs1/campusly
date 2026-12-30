import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { DeadlineBoard } from "./DeadlineBoard";

export const dynamic = "force-dynamic";

export default async function DeadlinesPage() {
  const user = await getSessionUser();
  const items = await sql<{
    id: string;
    title: string;
    kind: string;
    subject: string | null;
    due_at: string;
    confirm_count: number;
    pinned: boolean;
  }>(
    `select d.id, d.title, d.kind, d.subject, d.due_at, d.confirm_count,
            exists(select 1 from deadline_pins p where p.deadline_id = d.id and p.user_id = $1) as pinned
     from deadlines d
     where d.college_id = 'col-vgu'
     order by d.due_at asc, d.id asc`,
    [user?.id ?? ""],
  );
  return (
    <div className="page">
      <div className="eyebrow">Community timetable</div>
      <h1 className="h1">Deadlines</h1>
      <p className="muted">Add exam, assignment, or timetable dates. Classmates confirm them when the official sheet is late.</p>
      <DeadlineBoard initial={items} />
    </div>
  );
}

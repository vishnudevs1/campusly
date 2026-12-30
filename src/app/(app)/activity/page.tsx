import { ActivityList } from "./ActivityList";
import { sql } from "@/lib/db";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const user = await getSessionUser();
  const items = user
    ? await sql<{
        id: string;
        text: string;
        href: string | null;
        created_at: string;
        unread: boolean;
        group_label: string | null;
        kind: string;
      }>(
        "select id, text, href, created_at, unread, group_label, kind from activity where user_id = $1 order by created_at desc",
        [user.id],
      )
    : [];
  const unread = items.filter((i) => i.unread).length;
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Activity · {unread} unread</div>
          <h1 className="h1">Notifications</h1>
        </div>
        <span className="caption" style={{ color: "var(--color-accent)" }}>
          Mark all as read
        </span>
      </div>
      <ActivityList items={items} />
    </div>
  );
}

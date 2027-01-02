import { PageHeader } from "@/components/PageHeader";
import { sqlAs } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { LibraryBoard } from "./LibraryBoard";

export const dynamic = "force-dynamic";

export default async function LibraryPage() {
  const user = await getSessionUser();
  const items = user
    ? await sqlAs<{
        id: string;
        title: string;
        starts_at: string | Date;
        status: string;
        library_name: string | null;
      }>(
        { id: user.id, role: user.role || "student" },
        `select id, title, starts_at, status, library_name
         from planner_items where user_id = $1 and kind = 'Library book' order by starts_at`,
        [user.id],
      )
    : [];
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <PageHeader icon="notes" tone="notes" eyebrow="VGU Central Library · confirm OCR dates" title="Library books" />
      <LibraryBoard initialItems={items} />
    </div>
  );
}

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { StartupApproval, StartupCatalog } from "@/lib/startups";
import { AdminStartupsQueue } from "./AdminStartupsQueue";

export const dynamic = "force-dynamic";

export default async function AdminStartupsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getSessionUser();
  if (!user || !StartupApproval.canReview(user)) redirect("/home");
  const { tab: rawTab } = await searchParams;
  const tab = rawTab === "approved" || rawTab === "changes_requested" ? rawTab : "pending";
  const items = await StartupCatalog.byStatus(tab);
  const pending = await StartupCatalog.byStatus("pending");
  const approved = await StartupCatalog.byStatus("approved");
  const changes = await StartupCatalog.byStatus("changes_requested");
  return (
    <AdminStartupsQueue
      tab={tab}
      items={items}
      counts={{ pending: pending.length, approved: approved.length, changes_requested: changes.length }}
    />
  );
}

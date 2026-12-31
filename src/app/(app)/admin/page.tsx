import { redirect } from "next/navigation";
import { canBulkImport } from "@/lib/admin";
import { isMainAdmin } from "@/lib/moderators";
import { getSessionUser } from "@/lib/session";
import { BulkUploadPanel } from "@/components/notes/BulkUploadPanel";
import { AdminImport } from "./AdminImport";
import { AdminDashboard } from "./AdminDashboard";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user || (!canBulkImport(user) && user.role !== "admin")) redirect("/home");
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <div className="eyebrow">VGU Jaipur · moderation</div>
      <h1 className="h1">Admin</h1>
      {user.role === "admin" ? (
        <>
          <p>
            <Link href="/admin/pilot">Pilot invites and January analytics</Link>
          </p>
          <p>
            <Link href="/admin/startups">Startups review queue</Link>
          </p>
          <AdminDashboard mainAdmin={isMainAdmin(user)} />
        </>
      ) : null}
      {canBulkImport(user) ? (
        <>
          <h2 className="h2">Bulk upload</h2>
          <p className="muted">Class reps can pre-fill notes, PYQs, and unofficial events before the batch arrives.</p>
          <BulkUploadPanel />
          <AdminImport />
        </>
      ) : null}
    </div>
  );
}

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { PilotAdmin } from "./PilotAdmin";

export const dynamic = "force-dynamic";

export default async function AdminPilotPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") redirect("/home");
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <div className="eyebrow">January friends-only pilot</div>
      <h1 className="h1">Pilot analytics</h1>
      <PilotAdmin />
    </div>
  );
}

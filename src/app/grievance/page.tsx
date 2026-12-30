import Link from "next/link";
import { GrievanceFooter } from "@/components/GrievanceFooter";
import { GrievanceForm } from "@/components/GrievanceForm";
import { grievanceOfficer } from "@/lib/grievance";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function GrievancePage() {
  const officer = grievanceOfficer();
  const user = await getSessionUser();
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <div className="eyebrow">Campusly</div>
      <h1 className="h1">Grievance</h1>
      {officer.appointed ? (
        <p>
          Grievance officer: {officer.name} · {officer.email}
        </p>
      ) : (
        <p data-testid="grievance-pending">{officer.label}</p>
      )}
      <p className="muted">Reports are acknowledged within 24 hours and resolved within 15 days.</p>
      {user ? <GrievanceForm /> : <Link href="/sign-in">Sign in to send a grievance</Link>}
      <GrievanceFooter />
    </div>
  );
}

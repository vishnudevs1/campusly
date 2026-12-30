import Link from "next/link";
import { APP_INDEPENDENCE } from "@/brand";
import { LegalLinks } from "@/components/LegalLinks";
import { grievanceOfficer } from "@/lib/grievance";

export function GrievanceFooter() {
  const officer = grievanceOfficer();
  return (
    <footer className="caption muted" data-testid="grievance-footer" style={{ padding: "12px 20px" }}>
      <div data-testid="independence-note">{APP_INDEPENDENCE}</div>
      <div>
        {officer.appointed ? (
          <>
            Grievance officer: {officer.name} · {officer.email}
          </>
        ) : (
          <span data-testid="grievance-pending">{officer.label}</span>
        )}{" "}
        · <Link href="/grievance">Grievance form</Link> · <LegalLinks />
      </div>
    </footer>
  );
}

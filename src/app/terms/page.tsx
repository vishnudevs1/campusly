import { GrievanceFooter } from "@/components/GrievanceFooter";
import { LegalLinks } from "@/components/LegalLinks";
import { grievanceOfficer } from "@/lib/grievance";

export default function TermsPage() {
  const officer = grievanceOfficer();
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="eyebrow">Campusly · VGU</div>
      <h1 className="h1">Terms</h1>
      <p data-testid="independence-note">Independent student-built app, not affiliated with VGU administration.</p>
      <p>
        Campusly is a college sharing space for VGU students. Use your college email, post only what you have the right to share,
        and keep Lost & Found contact inside in-app messages. Do not post phone numbers, ID numbers, or photos of card
        contents.
      </p>
      <p>
        You own the notes and posts you upload. You can edit or delete them. Admins may hide or remove content that
        breaks these terms or the law, and they record a reason in the audit log.
      </p>
      <p>
        Reminders, the .ics feed, and optional Google Calendar sync are personal tools. Disconnect Google Calendar
        whenever you want. The .ics link is private to you; revoke it if it leaks.
      </p>
      {officer.appointed ? (
        <p>
          Report harm or ask for a deletion through {officer.name} at {officer.email}. We acknowledge reports and follow
          the timelines on the grievance page in Settings.
        </p>
      ) : (
        <p data-testid="grievance-pending">
          {officer.label}. Send harm reports or deletion requests through the in-app grievance form. We acknowledge
          reports within 24 hours and resolve them within 15 days.
        </p>
      )}
      <LegalLinks />
      <GrievanceFooter />
    </div>
  );
}

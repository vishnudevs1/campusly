import { GrievanceFooter } from "@/components/GrievanceFooter";
import { LegalLinks } from "@/components/LegalLinks";
import { grievanceOfficer } from "@/lib/grievance";

export default function PrivacyPage() {
  const officer = grievanceOfficer();
  return (
    <div className="page" style={{ maxWidth: 760 }}>
      <div className="eyebrow">Campusly · VGU</div>
      <h1 className="h1">Privacy</h1>
      <p>
        Campusly stores the account details you give us (college email, name, batch), the notes, snippets, events, chat,
        reminders, and Lost & Found posts you create, and first-party usage events for the pilot. We do not sell this
        data and we do not use third-party ad trackers.
      </p>
      <h2 className="h3">What we collect</h2>
      <ul>
        <li>Sign-in email and profile fields needed to place you in a VGU circle.</li>
        <li>Content you post, including files you upload, and who you share private notes with.</li>
        <li>Planner reminders, RSVPs, pinned deadlines, and optional push subscription endpoints.</li>
        <li>Lost & Found posts. ID-card photos are blurred on the server; the original stays private to the poster and is deleted when the post archives.</li>
        <li>Moderation reports and the audit log of admin actions.</li>
      </ul>
      <h2 className="h3">Google Calendar</h2>
      <p>
        If you connect Google Calendar, Campusly asks only for the narrowest scope that works:
        <code> https://www.googleapis.com/auth/calendar.app.created</code>, so we can create a Campusly calendar in your
        account and write reminders, RSVP&apos;d events, and pinned deadlines to that calendar. We fall back to
        <code> calendar.events</code> only if that narrower scope cannot create the calendar. Refresh tokens are encrypted
        at rest. You can disconnect anytime; we revoke the token and stop sync.
      </p>
      <p>
        Campusly&apos;s use of information received from Google APIs adheres to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements. Calendar data is used only to keep your Campusly calendar in sync. It is
        not used for ads, not sold, and not read from your other calendars in v1.
      </p>
      <p>
        Until Google verification is approved, the private .ics subscribe feed and .ics download are the main way to put
        Campusly dates on your calendar.
      </p>
      <h2 className="h3">Deletion and questions</h2>
      {officer.appointed ? (
        <p>
          Ask us to delete your account or a post through the grievance officer: {officer.name}, {officer.email}. We will
          confirm the request and remove or anonymise the data we no longer need to keep for safety or legal reasons.
        </p>
      ) : (
        <p data-testid="grievance-pending">
          {officer.label}. Use the in-app grievance form. We acknowledge reports within 24 hours and resolve them within
          15 days, then remove or anonymise data we no longer need to keep for safety or legal reasons.
        </p>
      )}
      <p>
        <a href="/grievance">Open the grievance form</a>
      </p>
      <LegalLinks />
      <GrievanceFooter />
    </div>
  );
}

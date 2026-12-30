import Link from "next/link";
import {
  APP_BADGE_PRIMARY,
  APP_BADGE_SECONDARY,
  APP_EVENTS_CARD,
  APP_NAME,
  APP_HEADLINE,
  APP_SIGNIN_HINT,
  APP_SUBLINE,
} from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { DotMatrixArt } from "@/components/DotMatrixArt";
import { GrievanceFooter } from "@/components/GrievanceFooter";

export const dynamic = "force-static";

export default function LandingPage() {
  return (
    <div className="landing">
      <header className="landing-nav">
        <BrandLockup />
        <nav className="landing-links">
          <Link href="/share/notes/note-dp-trees">Notes</Link>
          <Link href="/share/snippets/snip-x402">Snippets</Link>
          <Link href="/e/evt-unifest">Events</Link>
          <span>VGU Jaipur</span>
          <Link href="/sign-in" className="btn btn-primary">
            Sign in
          </Link>
        </nav>
      </header>
      <main className="landing-hero">
        <DotMatrixArt motif="hawa-mahal" />
        <div className="row" style={{ justifyContent: "center", gap: 8 }}>
          <span className="chip">{APP_BADGE_PRIMARY}</span>
          <span className="chip">{APP_BADGE_SECONDARY}</span>
        </div>
        <h1 className="display" style={{ marginTop: 16 }}>
          {APP_HEADLINE}
        </h1>
        <p>{APP_SUBLINE}</p>
        <div className="landing-actions">
          <Link href="/sign-in" className="btn btn-primary">
            Continue with VGU email
          </Link>
          <Link href="/sign-in" className="btn btn-secondary">
            Sign in with Google
          </Link>
        </div>
        <p className="caption muted" style={{ marginTop: 16 }}>
          {APP_SIGNIN_HINT}
        </p>
      </main>
      <section className="how">
        <article className="card">
          <div className="eyebrow">01 · Notes</div>
          <h2 className="h3" style={{ marginTop: 8 }}>
            Sorted by unit & PYQ
          </h2>
          <p className="muted">
            Filter by branch, semester, section and unit. No more scrolling past 400 forwards.
          </p>
        </article>
        <article className="card">
          <div className="eyebrow">02 · Code</div>
          <h2 className="h3" style={{ marginTop: 8 }}>
            Copy, star & fork
          </h2>
          <p className="muted">
            Lab programs, DSA templates and Solidity contracts attached right to notes.
          </p>
        </article>
        <article className="card">
          <div className="eyebrow">03 · Events</div>
          <h2 className="h3" style={{ marginTop: 8 }}>
            Fests, clubs and hackathons
          </h2>
          <p className="muted">{APP_EVENTS_CARD}</p>
        </article>
      </section>
      <footer className="landing-foot">
        <span>Built for VGU Jaipur</span>
        <span>Read-only links work directly from WhatsApp →</span>
      </footer>
      <GrievanceFooter />
      <span className="caption muted" style={{ display: "none" }}>
        {APP_NAME}
      </span>
    </div>
  );
}

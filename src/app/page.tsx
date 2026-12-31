import Image from "next/image";
import Link from "next/link";
import {
  APP_BADGE_PRIMARY,
  APP_BADGE_SECONDARY,
  APP_HEADLINE,
  APP_SIGNIN_HINT,
  APP_SUBLINE,
} from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { Mascot } from "@/components/Mascot";

const FEATURES = [
  {
    tone: "lilac",
    icon: (
      <>
        <path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4" />
        <path d="M2 6h4" />
        <path d="M2 10h4" />
        <path d="M2 14h4" />
        <path d="M2 18h4" />
        <path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z" />
      </>
    ),
    eyebrow: "📚 NOTES & PYQS",
    title: "Sorted by unit",
    body: "Filter by branch, sem, section & PYQs in two taps.",
  },
  {
    tone: "lime",
    icon: (
      <>
        <path d="m16 18 6-6-6-6" />
        <path d="m8 6-6 6 6 6" />
      </>
    ),
    eyebrow: "⚡ CODE SNIPPETS",
    title: "Star, fork & copy",
    body: "Attach C++ & Solidity code right to notes and events.",
  },
  {
    tone: "coral",
    icon: (
      <>
        <path d="M8 2v3" />
        <path d="M16 2v3" />
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18" />
      </>
    ),
    eyebrow: "🎉 VGU EVENTS",
    title: "Every fest, club and hackathon at VGU.",
    body: "Day-by-day feed for fests, clubs and hackathons on campus.",
  },
  {
    tone: "sun",
    icon: (
      <path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />
    ),
    eyebrow: "💬 CIRCLE LOUNGES",
    title: "Memes, GIFs & chat",
    body: "Custom themes, meme maker & safe link guards built in.",
  },
] as const;

export const dynamic = "force-static";

export default function LandingPage() {
  return (
    <div className="landing pl-page">
      <header className="pl-nav">
        <BrandLockup />
        <nav className="pl-nav-links">
          <Link href="/notes" prefetch={false}>Notes</Link>
          <Link href="/snippets" prefetch={false}>Snippets</Link>
          <Link href="/events" prefetch={false}>Events</Link>
          <Link href="/startups" prefetch={false}>Startups</Link>
          <Link href="/chat" prefetch={false}>Lounges</Link>
          <Link href="/sign-in" className="pl-signin">
            Sign in
          </Link>
        </nav>
      </header>

      <main className="pl-hero">
        <div className="pl-hero-copy">
          <div className="pl-badges">
            <span className="pl-badge pl-badge-coral">✦ {APP_BADGE_PRIMARY}</span>
            <span className="pl-badge pl-badge-lime">{APP_BADGE_SECONDARY}</span>
          </div>
          <h1 className="pl-title">{APP_HEADLINE}</h1>
          <p className="pl-subline">{APP_SUBLINE}</p>
          <div className="pl-actions">
            <Link href="/sign-in" className="pl-btn pl-btn-primary" prefetch={false}>
              Continue with college email →
            </Link>
            <Link href="/sign-in" className="pl-btn pl-btn-ghost" prefetch={false}>
              Sign in with Google
            </Link>
          </div>
          <p className="pl-hint">{APP_SIGNIN_HINT}</p>
        </div>
        <Image
          className="pl-art"
          src="/art/hawa-mahal-hero.png"
          alt="Hawa Mahal dot-matrix illustration"
          width={280}
          height={280}
          sizes="(max-width: 680px) 220px, 280px"
          loading="lazy"
        />
      </main>

      <section className="pl-features" aria-label="What Campusly does">
        <div className="pl-feature-grid">
          {FEATURES.map((feature) => (
            <article key={feature.title} className={`pl-card pl-card-${feature.tone}`}>
              <div className="pl-card-icon">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  {feature.icon}
                </svg>
              </div>
              <div className="pl-card-eyebrow">{feature.eyebrow}</div>
              <h2 className="pl-card-title">{feature.title}</h2>
              <p className="pl-card-body">{feature.body}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="pl-footer">
        Campusly is an independent app built by students. Not run by VGU.
      </footer>

      <Mascot />
    </div>
  );
}

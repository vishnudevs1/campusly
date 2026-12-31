"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BrandLockup } from "./BrandLockup";
import { GlassTile, Icon } from "./Icon";
import { Mascot } from "./Mascot";
import { SignOutButton } from "./SignOutButton";
import type { CampusUser } from "@/lib/session";

const NAV = [
  { href: "/home", label: "Home", icon: "home" as const, tone: "plain" as const },
  { href: "/notes", label: "Notes & PYQs", icon: "notes" as const, tone: "notes" as const, dot: "dot-notes" },
  { href: "/snippets", label: "Snippets", icon: "code" as const, tone: "code" as const, dot: "dot-code" },
  { href: "/news", label: "News", icon: "news" as const, tone: "news" as const, dot: "dot-news" },
  { href: "/events", label: "Events", icon: "events" as const, tone: "events" as const, dot: "dot-events" },
  { href: "/startups", label: "Startups", icon: "startups" as const, tone: "startups" as const, badge: "NEW" },
  { href: "/planner", label: "My week", icon: "events" as const, tone: "plain" as const },
  { href: "/library", label: "Library books", icon: "notes" as const, tone: "notes" as const },
  { href: "/forms", label: "Forms to fill", icon: "notes" as const, tone: "plain" as const },
  { href: "/notices", label: "Notices", icon: "news" as const, tone: "news" as const },
  { href: "/lost-found", label: "Lost & Found", icon: "search" as const, tone: "plain" as const },
  { href: "/chat", label: "Lounge & Chat", icon: "chat" as const, tone: "chat" as const, dot: "dot-chat", badge: "5" },
  { href: "/circles", label: "Circles", icon: "circles" as const, tone: "plain" as const },
  { href: "/search", label: "Search", icon: "search" as const, tone: "plain" as const },
  { href: "/activity", label: "Activity", icon: "activity" as const, tone: "plain" as const, badge: "3" },
  { href: "/profile", label: "Profile", icon: "profile" as const, tone: "plain" as const },
  { href: "/settings", label: "Themes & Settings", icon: "settings" as const, tone: "plain" as const },
  { href: "/admin", label: "Admin", icon: "settings" as const, tone: "plain" as const },
];

export function AppShell({ user, children }: { user: CampusUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hub, setHub] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  return (
    <div className="shell">
      <aside className="sidebar">
        <BrandLockup />
        <button className="btn btn-primary btn-block" onClick={() => setHub(true)}>
          + Drop a post
        </button>
        <nav className="nav">
          {NAV.filter((item) => item.href !== "/admin" || user.role === "admin" || user.role === "class_rep").map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link key={item.href} href={item.href} className={active ? "active" : ""}>
                <Icon name={item.icon} size={20} tone={item.tone} />
                {item.label}
                {item.dot ? <span className={`unread-dot ${item.dot}`} /> : null}
                {item.badge ? <span className="badge">{item.badge}</span> : null}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          <Link href="/profile" className="user-card user-card-link">
            <span className="avatar" style={{ background: "var(--lilac)", color: "var(--lilac-on)" }}>
              {user.initials}
            </span>
            <div>
              <div className="label">{user.name}</div>
              <div className="caption muted mono">
                {user.college?.split(" ")[0] ?? "Campus"} · {user.branch} Sem {user.semester}
              </div>
            </div>
          </Link>
          <SignOutButton />
        </div>
      </aside>
      <div className="main">
        <div className="mobile-top">
          <div className="row" style={{ gap: 8 }}>
            <button className="mobile-menu-btn" type="button" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <Icon name="menu" size={18} />
            </button>
            <BrandLockup />
          </div>
          <div className="row">
            <Link href="/search" aria-label="Search">
              <Icon name="search" size={16} />
            </Link>
            <Link href="/activity" aria-label="Activity">
              <Icon name="activity" size={16} />
            </Link>
            <Link href="/profile" className="avatar avatar-sm">
              {user.initials}
            </Link>
          </div>
        </div>
        {children}
        <nav className="bottom-nav frosted">
          <Link href="/home" className={pathname.startsWith("/home") ? "on" : ""}>
            <Icon name="home" size={20} />
            Home
          </Link>
          <Link href="/notes" className={pathname.startsWith("/notes") ? "on" : ""}>
            <Icon name="notes" size={20} tone="notes" />
            Notes
          </Link>
          <Link href="/startups" className={pathname.startsWith("/startups") ? "on startup-nav-on" : ""}>
            <Icon name="startups" size={20} tone="startups" />
            Startups
          </Link>
          <Link href="/circles" className={pathname.startsWith("/circles") ? "on" : ""}>
            <Icon name="circles" size={20} />
            Circles
          </Link>
          <button type="button" className={moreOpen ? "on" : ""} aria-label="More" onClick={() => setMoreOpen(true)}>
            <Icon name="more" size={20} />
            More
          </button>
        </nav>
      </div>
      <Mascot />
      {moreOpen ? (
        <div className="mobile-drawer-back" onClick={() => setMoreOpen(false)}>
          <aside className="mobile-drawer startup-more-sheet" onClick={(event) => event.stopPropagation()}>
            <div className="space">
              <strong>More on Campusly</strong>
              <button className="btn btn-ghost" aria-label="Close more" onClick={() => setMoreOpen(false)}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <Link href="/startups" className="card startup-more-item" onClick={() => setMoreOpen(false)}>
              <Icon name="startups" size={18} tone="startups" />
              <span>
                <strong>VGU Startups</strong>
                <span className="caption muted">18 student ventures · 6 hiring</span>
              </span>
              <span className="badge">NEW</span>
            </Link>
            <Link href="/events" className="startup-more-link" onClick={() => setMoreOpen(false)}>
              Events & My week
            </Link>
            <Link href="/lost-found" className="startup-more-link" onClick={() => setMoreOpen(false)}>
              Lost & Found
            </Link>
            <Link href="/settings" className="startup-more-link" onClick={() => setMoreOpen(false)}>
              Profile & Settings
            </Link>
          </aside>
        </div>
      ) : null}
      {menuOpen ? (
        <div className="mobile-drawer-back" onClick={() => setMenuOpen(false)}>
          <aside className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="space">
              <BrandLockup />
              <button className="btn btn-ghost" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <Icon name="close" size={16} />
              </button>
            </div>
            <nav className="nav">
              {NAV.filter((item) => item.href !== "/admin" || user.role === "admin" || user.role === "class_rep").map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link key={item.href} href={item.href} className={active ? "active" : ""} onClick={() => setMenuOpen(false)}>
                    <Icon name={item.icon} size={18} tone={item.tone} />
                    {item.label}
                    {item.dot ? <span className={`unread-dot ${item.dot}`} /> : null}
                    {item.badge ? <span className="badge">{item.badge}</span> : null}
                  </Link>
                );
              })}
            </nav>
            <div className="sidebar-foot">
              <Link href="/profile" className="user-card user-card-link" onClick={() => setMenuOpen(false)}>
                <span className="avatar" style={{ background: "var(--lilac)", color: "var(--lilac-on)" }}>
                  {user.initials}
                </span>
                <div>
                  <div className="label">{user.name}</div>
                  <div className="caption muted mono">
                    {user.college?.split(" ")[0] ?? "Campus"} · {user.branch} Sem {user.semester}
                  </div>
                </div>
              </Link>
              <SignOutButton onDone={() => setMenuOpen(false)} />
            </div>
          </aside>
        </div>
      ) : null}
      {hub ? (
        <div className="modal-back" onClick={() => setHub(false)}>
          <div className="modal" style={{ width: "min(920px, 100%)" }} onClick={(e) => e.stopPropagation()}>
            <div className="space">
              <div>
                <div className="eyebrow">Create flows · quick hub & modals</div>
                <h2 className="h2">Create Hub, Upload Note & Create Event</h2>
              </div>
              <button className="btn btn-ghost" onClick={() => setHub(false)}>
                Close
              </button>
            </div>
            <div className="grid-2">
              <button className="card hub-tile" onClick={() => { setHub(false); router.push("/notes/new"); }}>
                <GlassTile name="notes" tone="notes" />
                Upload Note
              </button>
              <button className="card hub-tile" onClick={() => { setHub(false); router.push("/snippets/new"); }}>
                <GlassTile name="code" tone="code" />
                New Snippet
              </button>
              <button className="card hub-tile" onClick={() => { setHub(false); router.push("/news/new"); }}>
                <GlassTile name="news" tone="news" />
                Share News
              </button>
              <button className="card hub-tile" onClick={() => { setHub(false); router.push("/events/new"); }}>
                <GlassTile name="events" tone="events" />
                Create Event
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

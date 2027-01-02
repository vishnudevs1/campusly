"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BrandLockup } from "./BrandLockup";
import { GlassTile, Icon, type IconName, type IconTone } from "./Icon";
import { Mascot } from "./Mascot";
import { SignOutButton } from "./SignOutButton";
import type { CampusUser } from "@/lib/session";

const NAV: Array<{
  href: string;
  label: string;
  icon: IconName;
  tone: IconTone;
  dot?: string;
  badge?: "chat" | "activity" | "NEW";
}> = [
  { href: "/home", label: "Home", icon: "home", tone: "plain" },
  { href: "/notes", label: "Notes & PYQs", icon: "notes", tone: "notes", dot: "dot-notes" },
  { href: "/snippets", label: "Snippets", icon: "code", tone: "code", dot: "dot-code" },
  { href: "/news", label: "News", icon: "news", tone: "news", dot: "dot-news" },
  { href: "/events", label: "Events", icon: "events", tone: "events", dot: "dot-events" },
  { href: "/calendar", label: "Calendar", icon: "events", tone: "events" },
  { href: "/startups", label: "Startups", icon: "startups", tone: "startups", badge: "NEW" as const },
  { href: "/planner", label: "My week", icon: "events", tone: "plain" },
  { href: "/library", label: "Library books", icon: "library", tone: "notes" },
  { href: "/forms", label: "Forms to fill", icon: "forms", tone: "plain" },
  { href: "/notices", label: "Notices", icon: "notices", tone: "news" },
  { href: "/lost-found", label: "Lost & Found", icon: "lost", tone: "plain" },
  { href: "/chat", label: "Lounge & Chat", icon: "chat", tone: "chat", dot: "dot-chat", badge: "chat" },
  { href: "/circles", label: "Circles", icon: "circles", tone: "plain" },
  { href: "/search", label: "Search", icon: "search", tone: "plain" },
  { href: "/activity", label: "Activity", icon: "activity", tone: "plain", badge: "activity" },
  { href: "/profile", label: "Profile", icon: "profile", tone: "plain" },
  { href: "/settings", label: "Themes & Settings", icon: "settings", tone: "plain" },
  { href: "/admin", label: "Admin", icon: "admin", tone: "plain" },
];

function badgeLabel(count: number) {
  if (count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

export function AppShell({
  user,
  chatUnread = 0,
  activityUnread = 0,
  children,
}: {
  user: CampusUser;
  chatUnread?: number;
  activityUnread?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [hub, setHub] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const chatActive = pathname.startsWith("/chat");
  const notesActive = pathname.startsWith("/notes") || pathname.startsWith("/library");
  const moreActive =
    menuOpen ||
    (!pathname.startsWith("/home") && !notesActive && !chatActive);
  const counts = { chat: chatUnread, activity: activityUnread };

  const nav = NAV.filter((item) => item.href !== "/admin" || user.role === "admin" || user.role === "class_rep");

  return (
    <div className="shell">
      <aside className="sidebar">
        <BrandLockup />
        <button className="btn btn-primary btn-block" onClick={() => router.push("/drop")}>
          + Drop a post
        </button>
        <nav className="nav">
          {nav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const badge =
              item.badge === "NEW" ? "NEW" : item.badge ? badgeLabel(counts[item.badge]) : null;
            return (
              <Link key={item.href} href={item.href} className={active ? "active" : ""}>
                <Icon name={item.icon} size={20} tone={item.tone} />
                {item.label}
                {item.dot ? <span className={`unread-dot ${item.dot}`} /> : null}
                {badge ? <span className="badge">{badge}</span> : null}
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
              {activityUnread > 0 ? <span className="badge">{badgeLabel(activityUnread)}</span> : null}
            </Link>
            <Link href="/profile" className="avatar avatar-sm">
              {user.initials}
            </Link>
          </div>
        </div>
        {children}
        <nav className="bottom-nav frosted" aria-label="Primary">
          <Link href="/home" className={pathname.startsWith("/home") ? "on" : ""}>
            <Icon name="home" size={20} />
            Home
          </Link>
          <Link href="/notes" className={notesActive ? "on" : ""}>
            <Icon name="notes" size={20} />
            Notes
          </Link>
          <button className="plus" aria-label="Create" onClick={() => setHub(true)}>
            <Icon name="plus" size={20} />
          </button>
          <Link href="/chat" className={chatActive ? "on" : ""}>
            <span className="bottom-nav-icon">
              <Icon name="chat" size={20} />
              {chatUnread > 0 ? <span className="badge">{badgeLabel(chatUnread)}</span> : null}
            </span>
            Chat
          </Link>
          <button
            type="button"
            className={moreActive ? "on" : ""}
            aria-label="More"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <Icon name="more" size={20} />
            More
          </button>
        </nav>
      </div>
      <Mascot />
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
              {nav.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const badge =
              item.badge === "NEW" ? "NEW" : item.badge ? badgeLabel(counts[item.badge]) : null;
                return (
                  <Link key={item.href} href={item.href} className={active ? "active" : ""} onClick={() => setMenuOpen(false)}>
                    <Icon name={item.icon} size={18} tone={item.tone} />
                    {item.label}
                    {item.dot ? <span className={`unread-dot ${item.dot}`} /> : null}
                    {badge ? <span className="badge">{badge}</span> : null}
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
              <button className="card hub-tile" onClick={() => { setHub(false); router.push("/drop"); }}>
                <GlassTile name="notes" tone="plain" />
                Drop a post
              </button>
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

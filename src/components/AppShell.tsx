"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLockup } from "./BrandLockup";
import { GlassTile, Icon, type IconName, type IconTone } from "./Icon";
import { Mascot } from "./Mascot";
import { SignOutButton } from "./SignOutButton";
import type { CampusUser } from "@/lib/session";

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  tone: IconTone;
  dot?: string;
  badge?: "chat" | "activity" | "NEW";
};

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Campus",
    items: [
      { href: "/home", label: "Home", icon: "home", tone: "plain" },
      { href: "/notes", label: "Notes & PYQs", icon: "notes", tone: "notes", dot: "dot-notes" },
      { href: "/snippets", label: "Snippets", icon: "code", tone: "code", dot: "dot-code" },
      { href: "/news", label: "News", icon: "news", tone: "news", dot: "dot-news" },
      { href: "/events", label: "Events", icon: "events", tone: "events", dot: "dot-events" },
      { href: "/calendar", label: "Calendar", icon: "events", tone: "events" },
      { href: "/chat", label: "Lounge & Chat", icon: "chat", tone: "chat", dot: "dot-chat", badge: "chat" },
    ],
  },
  {
    label: "Plan",
    items: [
      { href: "/planner", label: "My week", icon: "events", tone: "plain" },
      { href: "/library", label: "Library books", icon: "library", tone: "notes" },
      { href: "/forms", label: "Forms to fill", icon: "forms", tone: "plain" },
      { href: "/search", label: "Search", icon: "search", tone: "plain" },
    ],
  },
  {
    label: "Explore",
    items: [
      { href: "/startups", label: "Startups", icon: "startups", tone: "startups", badge: "NEW" },
      { href: "/notices", label: "Notices", icon: "notices", tone: "news" },
      { href: "/lost-found", label: "Lost & Found", icon: "lost", tone: "plain" },
      { href: "/circles", label: "Circles", icon: "circles", tone: "plain" },
    ],
  },
  {
    label: "You",
    items: [
      { href: "/activity", label: "Activity", icon: "activity", tone: "plain", badge: "activity" },
      { href: "/profile", label: "Profile", icon: "profile", tone: "plain" },
      { href: "/settings", label: "Themes & Settings", icon: "settings", tone: "plain" },
      { href: "/admin", label: "Admin", icon: "admin", tone: "plain" },
    ],
  },
];

const CREATE_TILES: Array<{
  href: string;
  label: string;
  hint: string;
  icon: IconName;
  tone: IconTone;
}> = [
  { href: "/drop", label: "Drop anything", hint: "Paste a message, link or PDF", icon: "notes", tone: "plain" },
  { href: "/notes/new", label: "Upload Note", hint: "Notes, PYQs, PDFs", icon: "notes", tone: "notes" },
  { href: "/snippets/new", label: "New Snippet", hint: "Code worth reusing", icon: "code", tone: "code" },
  { href: "/news/new", label: "Share News", hint: "Campus updates", icon: "news", tone: "news" },
  { href: "/events/new", label: "Create Event", hint: "Host something", icon: "events", tone: "events" },
];

function badgeLabel(count: number) {
  if (count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function useOverlay<T extends HTMLElement>(
  open: boolean,
  onClose: () => void,
  priorityRef: React.RefObject<T | null>,
) {
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    priorityRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [open, onClose, priorityRef]);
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
  const [hub, setHub] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const hubRef = useRef<HTMLButtonElement>(null);
  const chatActive = pathname.startsWith("/chat");
  const notesActive = pathname.startsWith("/notes") || pathname.startsWith("/library");
  const homeActive = pathname.startsWith("/home");
  const moreActive = menuOpen || (!homeActive && !notesActive && !chatActive);
  const counts = { chat: chatUnread, activity: activityUnread };

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => item.href !== "/admin" || user.role === "admin" || user.role === "class_rep",
    ),
  })).filter((group) => group.items.length > 0);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeHub = useCallback(() => setHub(false), []);
  useOverlay(menuOpen, closeMenu, drawerRef);
  useOverlay(hub, closeHub, hubRef);

  useEffect(() => {
    const scope = menuOpen ? drawerRef.current : document;
    const active = scope?.querySelector<HTMLElement>(".nav a.active");
    active?.scrollIntoView({ block: "nearest" });
  }, [pathname, menuOpen]);

  const renderNav = (onNavigate?: () => void) => (
    <nav className="nav" aria-label="Primary">
      {groups.map((group) => (
        <div className="nav-group" key={group.label}>
          <div className="nav-label">{group.label}</div>
          {group.items.map((item) => {
            const active = isActivePath(pathname, item.href);
            const badge =
              item.badge === "NEW" ? "NEW" : item.badge ? badgeLabel(counts[item.badge]) : null;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                onClick={onNavigate}
              >
                <Icon name={item.icon} size={18} tone={item.tone} />
                <span className="nav-text">{item.label}</span>
                {item.dot ? <span className={`unread-dot ${item.dot}`} aria-hidden /> : null}
                {badge ? <span className={badge === "NEW" ? "badge badge-new" : "badge"}>{badge}</span> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  const userCard = (onNavigate?: () => void) => (
    <Link href="/profile" className="user-card user-card-link" onClick={onNavigate}>
      <span className="avatar" style={{ background: "var(--lilac)", color: "var(--lilac-on)" }}>
        {user.initials}
      </span>
      <span className="user-card-copy">
        <span className="label">{user.name}</span>
        <span className="caption muted mono">
          {user.college?.split(" ")[0] ?? "Campus"} · {user.branch} Sem {user.semester}
        </span>
      </span>
    </Link>
  );

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Sidebar">
        <Link href="/home" className="sidebar-brand" aria-label="Campusly home">
          <BrandLockup />
        </Link>
        <button className="btn btn-primary btn-block sidebar-create" onClick={() => setHub(true)}>
          <Icon name="plus" size={16} />
          Drop a post
        </button>
        {renderNav()}
        <div className="sidebar-foot">
          {userCard()}
          <SignOutButton />
        </div>
      </aside>
      <div className="main">
        <header className="mobile-top frosted">
          <div className="mobile-top-left">
            <button
              className="mobile-menu-btn"
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={() => setMenuOpen(true)}
            >
              <Icon name="menu" size={20} />
            </button>
            <Link href="/home" className="mobile-brand" aria-label="Campusly home">
              <BrandLockup />
            </Link>
          </div>
          <div className="mobile-top-actions">
            <Link href="/search" aria-label="Search">
              <Icon name="search" size={18} />
            </Link>
            <Link href="/activity" aria-label="Activity">
              <Icon name="activity" size={18} />
              {activityUnread > 0 ? (
                <span className="badge badge-dot">{badgeLabel(activityUnread)}</span>
              ) : null}
            </Link>
            <Link href="/profile" className="avatar avatar-sm" aria-label="Your profile">
              {user.initials}
            </Link>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <nav className="bottom-nav frosted" aria-label="Primary mobile">
          <Link href="/home" className={homeActive ? "on" : ""} aria-current={homeActive ? "page" : undefined}>
            <span className="bottom-nav-icon">
              <Icon name="home" size={20} />
            </span>
            <span className="bottom-nav-label">Home</span>
          </Link>
          <Link href="/notes" className={notesActive ? "on" : ""} aria-current={notesActive ? "page" : undefined}>
            <span className="bottom-nav-icon">
              <Icon name="notes" size={20} />
            </span>
            <span className="bottom-nav-label">Notes</span>
          </Link>
          <button
            className="plus"
            type="button"
            aria-label="Create"
            aria-haspopup="dialog"
            onClick={() => setHub(true)}
          >
            <Icon name="plus" size={22} />
          </button>
          <Link href="/chat" className={chatActive ? "on" : ""} aria-current={chatActive ? "page" : undefined}>
            <span className="bottom-nav-icon">
              <Icon name="chat" size={20} />
              {chatUnread > 0 ? <span className="badge">{badgeLabel(chatUnread)}</span> : null}
            </span>
            <span className="bottom-nav-label">Chat</span>
          </Link>
          <button
            type="button"
            className={moreActive ? "on" : ""}
            aria-label="More"
            aria-expanded={menuOpen}
            aria-haspopup="dialog"
            onClick={() => setMenuOpen(true)}
          >
            <span className="bottom-nav-icon">
              <Icon name="more" size={20} />
            </span>
            <span className="bottom-nav-label">More</span>
          </button>
        </nav>
      </div>
      <Mascot />
      {menuOpen ? (
        <div className="mobile-drawer-back" onClick={closeMenu}>
          <div
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            ref={drawerRef}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-head">
              <Link href="/home" className="sidebar-brand" aria-label="Campusly home" onClick={closeMenu}>
                <BrandLockup />
              </Link>
              <button className="icon-btn" type="button" aria-label="Close menu" onClick={closeMenu}>
                <Icon name="close" size={18} />
              </button>
            </div>
            {renderNav(closeMenu)}
            <div className="sidebar-foot">
              {userCard(closeMenu)}
              <SignOutButton onDone={closeMenu} />
            </div>
          </div>
        </div>
      ) : null}
      {hub ? (
        <div
          className="modal-back"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeHub();
          }}
        >
          <div className="modal create-hub" role="dialog" aria-modal="true" aria-labelledby="create-hub-title">
            <div className="create-hub-head">
              <div>
                <span className="eyebrow">Drop a post</span>
                <h2 className="h2" id="create-hub-title">
                  What are you sharing?
                </h2>
              </div>
              <button ref={hubRef} className="icon-btn" type="button" aria-label="Close" onClick={closeHub}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="hub-grid">
              {CREATE_TILES.map((tile) => (
                <Link key={tile.href} href={tile.href} className="card hub-tile" onClick={closeHub}>
                  <GlassTile name={tile.icon} tone={tile.tone} />
                  <span className="hub-tile-copy">
                    <span className="hub-tile-label">{tile.label}</span>
                    <span className="caption muted">{tile.hint}</span>
                  </span>
                  <Icon name="chevron" size={16} />
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

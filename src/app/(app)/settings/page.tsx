"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import { SettingsSwitch } from "@/components/SettingsSwitch";
import { GrievanceContact } from "@/components/GrievanceContact";
import { CalendarConnect } from "@/components/CalendarConnect";
import { LegalLinks } from "@/components/LegalLinks";

export default function SettingsPage() {
  const [theme, setTheme] = useState("light");
  const [lite, setLite] = useState("auto");
  const [email, setEmail] = useState("");
  const [college, setCollege] = useState("");

  useEffect(() => {
    setTheme(localStorage.getItem("campusly-theme") || "light");
    setLite(localStorage.getItem("campusly-lite") || "auto");
    void fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: { email?: string; college?: string } } | null) => {
        if (!data?.user) return;
        setEmail(data.user.email ?? "");
        setCollege(data.user.college ?? "");
      })
      .catch(() => undefined);
  }, []);

  function apply(next: string) {
    setTheme(next);
    localStorage.setItem("campusly-theme", next);
    if (next === "system") {
      document.documentElement.removeAttribute("data-theme");
      const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.setAttribute("data-mode", dark ? "dark" : "light");
      document.documentElement.classList.toggle("dark", dark);
    } else {
      document.documentElement.setAttribute("data-theme", next);
      document.documentElement.setAttribute("data-mode", next);
      document.documentElement.classList.toggle("dark", next === "dark");
    }
  }

  return (
    <div className="page page-settings" style={{ maxWidth: 640 }}>
      <PageHeader icon="settings" tone="plain" eyebrow="Preferences and account" title="Settings" />
      <section className="card settings-account" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="eyebrow">Account</div>
        <div className="space">
          <div>
            <strong>Verified college email</strong>
            <div className="caption muted">
              {email || "…"}
              {college ? ` · ${college}` : ""}
            </div>
          </div>
          <span className="tag tag-code">Verified</span>
        </div>
        <div className="space">
          <span>Default upload audience</span>
          <span className="chip">B.Tech CS Sem 4 ▾</span>
        </div>
      </section>
      <section className="card settings-appearance" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="eyebrow">Appearance</div>
        <div className="row">
          <button className={`btn ${theme === "light" ? "btn-secondary" : "btn-ghost"}`} onClick={() => apply("light")}>
            Light {theme === "light" ? "✓" : ""}
          </button>
          <button className={`btn ${theme === "dark" ? "btn-primary" : "btn-secondary"}`} onClick={() => apply("dark")}>
            Dark
          </button>
          <button className="btn btn-secondary" onClick={() => apply("system")}>
            System
          </button>
        </div>
        <Link href="/themes" className="btn btn-secondary">
          Themes & chat wallpapers
        </Link>
        <div className="row">
          {(["auto", "on", "off"] as const).map((mode) => (
            <button
              key={mode}
              className={`btn ${lite === mode ? "btn-secondary" : "btn-ghost"}`}
              onClick={() => {
                setLite(mode);
                localStorage.setItem("campusly-lite", mode);
                void import("@/components/LiteBoot").then((m) => m.applyLite(mode));
              }}
            >
              Lite {mode}
            </button>
          ))}
        </div>
      </section>
      <section className="card settings-privacy" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="eyebrow">Notifications & privacy</div>
        <SettingsSwitch label="New PYQs & notes in followed subjects" />
        <SettingsSwitch label="1-hour reminders for RSVP'd campus events" />
        <SettingsSwitch label="Allow WhatsApp read-only share links on my uploads" />
        <label className="space">
          <span>Weekly digest email</span>
          <input type="checkbox" defaultChecked data-testid="settings-checkbox" aria-label="Weekly digest email" />
        </label>
        <button className="btn btn-primary" type="button">
          Save preferences
        </button>
        <div className="space">
          Who can invite me to circles <span className="chip">Verified VGU students ▾</span>
        </div>
      </section>
      <CalendarConnect />
      <section className="card" data-testid="grievance-settings">
        <div className="eyebrow">Report / Contact grievance officer</div>
        <GrievanceContact />
      </section>
      <div className="space">
        <span className="caption muted">Help & report a bug · About Campusly</span>
        <LegalLinks />
        <div className="row">
          <button
            className="btn btn-secondary"
            onClick={() =>
              void fetch("/api/auth", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ action: "logout" }),
              }).then(() => {
                window.location.href = "/";
              })
            }
          >
            Sign out
          </button>
          <button className="btn btn-secondary" style={{ color: "var(--error)" }}>
            Delete account
          </button>
        </div>
      </div>
    </div>
  );
}

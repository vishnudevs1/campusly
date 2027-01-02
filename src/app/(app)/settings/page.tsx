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
  const [prefs, setPrefs] = useState({
    notifyNotes: true,
    eventReminders: true,
    whatsappShares: true,
    weeklyDigest: true,
  });
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    setTheme(localStorage.getItem("campusly-theme") || "light");
    setLite(localStorage.getItem("campusly-lite") || "auto");
    void fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (data: {
          user?: { email?: string; college?: string; preferences?: Partial<typeof prefs> };
        } | null) => {
          if (!data?.user) return;
          setEmail(data.user.email ?? "");
          setCollege(data.user.college ?? "");
          if (data.user.preferences) {
            setPrefs((current) => ({ ...current, ...data.user!.preferences }));
          }
        },
      )
      .catch(() => undefined);
  }, []);

  function setPref(key: keyof typeof prefs, value: boolean) {
    setPrefs((current) => ({ ...current, [key]: value }));
    setSaveState("idle");
  }

  async function savePreferences() {
    setSaveState("saving");
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferences: prefs }),
      });
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  }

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
        <div className="caption muted">Upload audience is chosen on each upload.</div>
      </section>
      <section className="card settings-appearance" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="eyebrow">Appearance</div>
        <div className="row">
          {(["light", "dark", "system"] as const).map((mode) => (
            <button
              key={mode}
              className={`btn ${theme === mode ? "btn-primary" : "btn-secondary"}`}
              onClick={() => apply(mode)}
            >
              {mode === "light" ? "Light" : mode === "dark" ? "Dark" : "System"} {theme === mode ? "✓" : ""}
            </button>
          ))}
        </div>
        <Link href="/themes" className="btn btn-secondary">
          Themes & chat wallpapers
        </Link>
        <div className="row">
          {(["auto", "on", "off"] as const).map((mode) => (
            <button
              key={mode}
              className={`btn ${lite === mode ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                setLite(mode);
                localStorage.setItem("campusly-lite", mode);
                void import("@/components/LiteBoot").then((m) => m.applyLite(mode));
              }}
            >
              Lite {mode} {lite === mode ? "✓" : ""}
            </button>
          ))}
        </div>
      </section>
      <section className="card settings-privacy" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="eyebrow">Notifications & privacy</div>
        <SettingsSwitch label="New PYQs & notes in followed subjects" checked={prefs.notifyNotes} onChange={(next) => setPref("notifyNotes", next)} />
        <SettingsSwitch label="1-hour reminders for RSVP'd campus events" checked={prefs.eventReminders} onChange={(next) => setPref("eventReminders", next)} />
        <SettingsSwitch label="Allow WhatsApp read-only share links on my uploads" checked={prefs.whatsappShares} onChange={(next) => setPref("whatsappShares", next)} />
        <label className="space">
          <span>Weekly digest email</span>
          <input
            type="checkbox"
            checked={prefs.weeklyDigest}
            onChange={(event) => setPref("weeklyDigest", event.target.checked)}
            data-testid="settings-checkbox"
            aria-label="Weekly digest email"
          />
        </label>
        <div className="row">
          <button className="btn btn-primary" type="button" disabled={saveState === "saving"} onClick={() => void savePreferences()}>
            {saveState === "saving" ? "Saving…" : "Save preferences"}
          </button>
          {saveState === "saved" ? (
            <span className="caption" role="status">
              Saved
            </span>
          ) : null}
          {saveState === "error" ? (
            <span className="caption" role="alert" style={{ color: "var(--error)" }}>
              Didn&apos;t save — give it another tap.
            </span>
          ) : null}
        </div>
        <div className="caption muted">Who can invite me to circles: verified VGU students.</div>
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
        </div>
      </div>
    </div>
  );
}

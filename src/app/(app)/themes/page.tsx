"use client";

import { useEffect, useState } from "react";
import { THEME_PRESETS } from "@/brand";

const SWATCHES = ["var(--coral)", "var(--lime)", "var(--lilac)", "var(--sky)", "var(--sun)"];

export default function ThemesPage() {
  const [preset, setPreset] = useState("chai-sunset");
  const [custom, setCustom] = useState("var(--coral)");
  const [scope, setScope] = useState<"app" | "chat">("app");

  useEffect(() => {
    setPreset(localStorage.getItem("campusly-preset") || "chai-sunset");
  }, []);

  function apply(id: string) {
    setPreset(id);
    localStorage.setItem("campusly-preset", id);
    document.documentElement.setAttribute("data-app-theme", id === "custom" ? "chai-sunset" : id);
    if (id === "custom") document.documentElement.style.setProperty("--chat-accent", custom);
    if (scope === "chat") {
      void fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ conversationId: "lounge-build", theme: id === "custom" ? "chai-sunset" : id }),
      });
    }
  }

  return (
    <div className="page" data-theme={preset === "custom" ? "chai-sunset" : preset}>
      <div className="page-head">
        <div>
          <div className="eyebrow">Personalization · global & per-chat lounge</div>
          <h1 className="h1">Themes & Chat Wallpapers</h1>
        </div>
        <div className="tabs">
          <button className={scope === "app" ? "on" : ""} onClick={() => setScope("app")}>
            Global App Theme
          </button>
          <button className={scope === "chat" ? "on" : ""} onClick={() => setScope("chat")}>
            # Build Club Lounge
          </button>
        </div>
      </div>
      <div className="eyebrow">Theme presets</div>
      <div className="grid-3">
        {THEME_PRESETS.map((item) => (
          <button key={item.id} className={`theme-card ${preset === item.id ? "on" : ""}`} onClick={() => apply(item.id)}>
            <div
              style={{
                height: 56,
                borderRadius: 12,
                marginBottom: 8,
                background: `linear-gradient(135deg, var(--theme-${item.id}-light-canvas), var(--theme-${item.id}-light-accent))`,
              }}
            />
            <strong>
              {item.label} {preset === item.id ? "✓" : ""}
            </strong>
            <div className="caption muted">{item.hint}</div>
          </button>
        ))}
        <button className={`theme-card ${preset === "custom" ? "on" : ""}`} onClick={() => apply("custom")}>
          <strong>Custom {preset === "custom" ? "✓" : ""}</strong>
          <div className="caption muted">Pick one accent</div>
        </button>
      </div>
      <div className="grid-2">
        <section className="card">
          <div className="eyebrow">Custom accent & wallpaper</div>
          <div className="row" style={{ margin: "12px 0" }}>
            {SWATCHES.map((color) => (
              <button
                key={color}
                className="swatch"
                style={{ background: color }}
                onClick={() => {
                  setCustom(color);
                  apply("custom");
                }}
              />
            ))}
          </div>
        </section>
        <section className="card" style={{ background: "var(--chat-surface, var(--sun-soft))" }}>
          <div className="caption">LIVE PREVIEW · CHAT BUBBLE</div>
          <div className="bubble" style={{ marginTop: 12, background: "var(--chat-bubble-other)", color: "var(--chat-bubble-other-text)" }}>
            Riya: chai break after OS lab?
          </div>
          <div className="chip chip-coral" style={{ marginTop: 16, float: "right" }}>
            100% onw to canteen!!
          </div>
        </section>
      </div>
    </div>
  );
}

"use client";

import { useEffect } from "react";

function lowPower(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  const saveData = Boolean(nav.connection?.saveData);
  const reducedTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
  const noBlur = typeof CSS !== "undefined" && !CSS.supports("backdrop-filter", "blur(8px)");
  return cores <= 4 || memory <= 4 || saveData || reducedTransparency || noBlur;
}

export function applyLite(mode: "auto" | "on" | "off") {
  const auto = lowPower();
  const lite = mode === "on" || (mode === "auto" && auto);
  const root = document.documentElement;
  if (lite) root.dataset.lite = "true";
  else delete root.dataset.lite;
  root.classList.toggle("low-power", lite);
  root.classList.toggle("lite", lite);
  root.dataset.liteMode = mode;
}

export function LiteBoot() {
  useEffect(() => {
    const stored = (localStorage.getItem("campusly-lite") as "auto" | "on" | "off" | null) ?? "auto";
    applyLite(stored);
  }, []);
  return null;
}

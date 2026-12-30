"use client";

import { useEffect } from "react";

export function ThemeBoot() {
  useEffect(() => {
    const theme = localStorage.getItem("campusly-theme") || "light";
    const preset = localStorage.getItem("campusly-preset") || "chai-sunset";
    if (theme === "system") {
      document.documentElement.removeAttribute("data-theme");
      document.documentElement.removeAttribute("data-mode");
    } else {
      document.documentElement.setAttribute("data-theme", theme);
      document.documentElement.setAttribute("data-mode", theme);
    }
    const dark =
      theme === "dark" ||
      (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    if (theme === "system") document.documentElement.setAttribute("data-mode", dark ? "dark" : "light");
    document.documentElement.setAttribute("data-app-theme", preset);
  }, []);
  return null;
}

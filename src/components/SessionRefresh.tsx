"use client";

import { useEffect } from "react";

export function SessionRefresh() {
  useEffect(() => {
    const tick = () => {
      void fetch("/api/auth/refresh", { method: "POST", credentials: "include" }).catch(() => undefined);
    };
    tick();
    const id = window.setInterval(tick, 30 * 60 * 1000);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return null;
}

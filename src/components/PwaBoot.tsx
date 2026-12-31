"use client";

import { useEffect, useState } from "react";
import { InstallPrompt } from "@/components/notes/InstallPrompt";

type PromptEvent = Event & { prompt: () => Promise<void> };

export function PwaBoot({ showInstall = true }: { showInstall?: boolean }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("campusly-install-dismissed") === "1";
  });

  useEffect(() => {
    const register = () => {
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      }
    };
    let idleId = 0;
    let delayId = 0;
    const arm = () => {
      delayId = window.setTimeout(() => {
        const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1));
        idleId = idle(register, { timeout: 4000 }) as number;
      }, 4000);
    };
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as PromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("load", arm);
      window.clearTimeout(delayId);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idleId as number);
      else window.clearTimeout(idleId as number);
    };
  }, []);

  if (!showInstall || !prompt || dismissed) return null;
  return (
    <InstallPrompt
      onInstall={() => {
        void prompt.prompt().then(() => setPrompt(null));
      }}
      onDismiss={() => {
        window.localStorage.setItem("campusly-install-dismissed", "1");
        setDismissed(true);
      }}
    />
  );
}

"use client";

import { useEffect, useState } from "react";
import { InstallPrompt } from "@/components/notes/InstallPrompt";

type PromptEvent = Event & { prompt: () => Promise<void> };

export function PwaBoot() {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as PromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!prompt || dismissed) return null;
  return (
    <InstallPrompt
      onInstall={() => {
        void prompt.prompt().then(() => setPrompt(null));
      }}
      onDismiss={() => setDismissed(true)}
    />
  );
}

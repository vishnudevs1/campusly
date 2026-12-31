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
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as PromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (!("serviceWorker" in navigator)) {
      return () => window.removeEventListener("beforeinstallprompt", onPrompt);
    }

    let idleId = 0;
    let delayId = 0;
    let intervalId = 0;
    let registration: ServiceWorkerRegistration | null = null;
    let refreshing = false;
    let activeVersion = process.env.NEXT_PUBLIC_BUILD_ID ?? "";
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const workerUrl = (version: string) => (version ? `/sw.js?v=${encodeURIComponent(version)}` : "/sw.js");
    const registerWorker = (version: string) =>
      navigator.serviceWorker.register(workerUrl(version), { updateViaCache: "none" });

    const checkForUpdate = async () => {
      if (!registration || document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        const latest = data.version ?? "";
        if (latest && latest !== activeVersion) {
          activeVersion = latest;
          registration = await registerWorker(latest);
          return;
        }
        await registration.update();
      } catch {
        // Ignore offline/update-check errors; the current worker stays active.
      }
    };
    const onVisibility = () => {
      void checkForUpdate();
    };
    const register = () => {
      void registerWorker(activeVersion)
        .then((registered) => {
          registration = registered;
          void checkForUpdate();
          intervalId = window.setInterval(() => void checkForUpdate(), 60_000);
          document.addEventListener("visibilitychange", onVisibility);
        })
        .catch(() => undefined);
    };
    const arm = () => {
      delayId = window.setTimeout(() => {
        const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1));
        idleId = idle(register, { timeout: 4000 }) as number;
      }, 4000);
    };
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("load", arm);
      document.removeEventListener("visibilitychange", onVisibility);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      window.clearTimeout(delayId);
      window.clearInterval(intervalId);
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

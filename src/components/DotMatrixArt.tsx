"use client";

import { useEffect, useRef } from "react";

function artEnv(root: HTMLElement) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  return {
    root,
    coarse: window.matchMedia("(pointer: coarse)").matches,
    isStatic: () =>
      reduce.matches || root.dataset.lite === "true" || root.classList.contains("low-power"),
  };
}

export function DotMatrixArt({
  motif = "hawa-mahal",
  className,
}: {
  motif?: string;
  src?: string;
  color?: string;
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const stageEl = stage.current;
    const canvasEl = canvas.current;
    if (!stageEl || !canvasEl) return;
    let cancelled = false;
    let idleId = 0;
    let artHandle: { refresh: () => void } | null = null;
    let animate = false;
    const start = () => {
      const io = new IntersectionObserver(
        async ([entry]) => {
          if (!entry?.isIntersecting || cancelled) return;
          io.disconnect();
          const { mountDotArt } = await import("@/art/modules/dot-art.mjs");
          if (cancelled) return;
          const env = artEnv(document.documentElement);
          const art = mountDotArt({
            ...env,
            canvas: canvasEl,
            stage: stageEl,
            motif,
            isStatic: () => env.coarse || !animate || env.isStatic(),
          });
          artHandle = art;
          const enable = () => {
            if (cancelled || env.coarse || env.isStatic()) return;
            animate = true;
            stageEl.dataset.artStatic = "false";
            art.refresh();
          };
          stageEl.addEventListener("pointerenter", enable, { once: true });
          await art.ready;
          if (cancelled) return;
          stageEl.dataset.artReady = "true";
          stageEl.dataset.artStatic = env.coarse || env.isStatic() ? "true" : "false";
        },
        { rootMargin: "200px" },
      );
      io.observe(stageEl);
      return io;
    };
    let io: IntersectionObserver | null = null;
    let delayId = 0;
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 400));
    const arm = () => {
      delayId = window.setTimeout(() => {
        idleId = idle(() => {
          if (!cancelled) io = start();
        }, { timeout: 4000 }) as number;
      }, 6000);
    };
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });
    return () => {
      cancelled = true;
      io?.disconnect();
      window.removeEventListener("load", arm);
      window.clearTimeout(delayId);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
      void artHandle;
    };
  }, [motif]);

  return (
    <div ref={stage} className={className ?? "dot-art-stage"} data-testid="dot-art">
      <canvas ref={canvas} className="dot-art" width={720} height={220} aria-hidden />
    </div>
  );
}

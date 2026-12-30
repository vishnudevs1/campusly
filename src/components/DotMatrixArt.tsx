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
    const io = new IntersectionObserver(
      async ([entry]) => {
        if (!entry?.isIntersecting || cancelled) return;
        io.disconnect();
        const { mountDotArt } = await import("@/art/modules/dot-art.mjs");
        if (cancelled) return;
        const art = mountDotArt({
          ...artEnv(document.documentElement),
          canvas: canvasEl,
          stage: stageEl,
          motif,
        });
        await art.ready;
        stageEl.dataset.artReady = "true";
        stageEl.dataset.artStatic = artEnv(document.documentElement).isStatic() ? "true" : "false";
      },
      { rootMargin: "200px" },
    );
    io.observe(stageEl);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [motif]);

  return (
    <div ref={stage} className={className ?? "dot-art-stage"} data-testid="dot-art">
      <canvas ref={canvas} className="dot-art" aria-hidden />
    </div>
  );
}

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function Mascot() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const hide = pathname.startsWith("/chat");

  useEffect(() => {
    const btn = button.current;
    const eyeGroup = eyes.current;
    if (!btn || !eyeGroup) return;
    let alive = true;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    void import("@/art/modules/mascot.mjs").then(({ mountMascot }) => {
      if (!alive) return;
      const root = document.documentElement;
      mountMascot({
        button: btn,
        eyes: eyeGroup,
        isStatic: () =>
          reduce.matches || root.dataset.lite === "true" || root.classList.contains("low-power"),
      });
      btn.dataset.mascotReady = "true";
    });
    return () => {
      alive = false;
    };
  }, []);

  if (hide && typeof window !== "undefined" && window.innerWidth < 980) return null;

  return (
    <div className="mascot-wrap">
      {open ? (
        <div className="card mascot-panel">
          <strong>Need a hand?</strong>
          <p className="caption muted">Ask about notes, lounges, or report a bug.</p>
          <a className="btn btn-secondary" href="/settings">
            Help & feedback
          </a>
        </div>
      ) : null}
      <button
        ref={button}
        id="mascotBtn"
        className="mascot frosted"
        aria-label="Help"
        data-testid="mascot"
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 256 256" width="56" height="56" aria-hidden>
          <path fill="#f2b35e" d="M44 16h168c16 0 28 12 28 28v124l-56 72H44c-16 0-28-12-28-28V44c0-16 12-28 28-28" />
          <path fill="#d9933f" d="m240 168-56 72v-56c0-9 7-16 16-16Z" />
          <g id="mascotEyes" ref={eyes} />
        </svg>
      </button>
    </div>
  );
}

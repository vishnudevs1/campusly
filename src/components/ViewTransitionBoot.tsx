"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function ViewTransitionBoot() {
  const router = useRouter();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onClick = (event: MouseEvent) => {
      if (reduce.matches) return;
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = (event.target as HTMLElement | null)?.closest("a[data-vt]") as HTMLAnchorElement | null;
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || href.startsWith("http") || href.startsWith("#")) return;
      const doc = document as Document & {
        startViewTransition?: (update: () => void | Promise<void>) => { finished: Promise<void> };
      };
      if (!doc.startViewTransition) return;
      event.preventDefault();
      doc.startViewTransition(() => {
        router.push(href);
      });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [router]);
  return null;
}

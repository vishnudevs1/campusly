"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ListMemory } from "@/lib/optimistic";

const LIST_PATHS = new Set(["/notes", "/search", "/chat", "/snippets", "/events"]);

export function ListMemoryBoot() {
  const pathname = usePathname();

  useEffect(() => {
    if (!LIST_PATHS.has(pathname) && !pathname.startsWith("/search")) return;
    const y = ListMemory.readScroll(pathname);
    if (y != null) window.scrollTo(0, y);
    const onScroll = () => ListMemory.saveScroll(pathname, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      ListMemory.saveScroll(pathname, window.scrollY);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  return null;
}

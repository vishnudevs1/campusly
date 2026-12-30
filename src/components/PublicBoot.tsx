"use client";

import { usePathname } from "next/navigation";
import { OfflineBanner } from "@/components/notes/OfflineControls";
import { PwaBoot } from "@/components/PwaBoot";
import { SessionRefresh } from "@/components/SessionRefresh";

export function PublicBoot() {
  const path = usePathname();
  if (path.startsWith("/share") || path.startsWith("/e/")) return null;
  return (
    <>
      <SessionRefresh />
      <PwaBoot />
      <OfflineBanner />
    </>
  );
}

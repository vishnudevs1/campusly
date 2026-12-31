"use client";

import { usePathname } from "next/navigation";
import { OfflineBanner } from "@/components/notes/OfflineControls";
import { PwaBoot } from "@/components/PwaBoot";
import { SessionRefresh } from "@/components/SessionRefresh";

export function PublicBoot() {
  const path = usePathname();
  if (path.startsWith("/share") || path.startsWith("/e/")) return null;
  const publicShell = path === "/" || path === "/sign-in" || path === "/waitlist";
  return (
    <>
      {publicShell ? null : <SessionRefresh />}
      <PwaBoot showInstall={path !== "/" && path !== "/sign-in"} />
      {publicShell ? null : <OfflineBanner />}
    </>
  );
}

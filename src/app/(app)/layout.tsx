import { redirect } from "next/navigation";
import localFont from "next/font/local";
import { DISPLAY_FONT_FAMILY } from "@/brand";
import { AppShell } from "@/components/AppShell";
import { GrievanceFooter } from "@/components/GrievanceFooter";
import { ListMemoryBoot } from "@/components/ListMemoryBoot";
import { ViewTransitionBoot } from "@/components/ViewTransitionBoot";
import { getSessionUser } from "@/lib/session";
import { unreadCounts } from "@/lib/unread";

const geistMono = localFont({
  src: "../../fonts/geist-mono-subset.woff2",
  variable: "--font-geist-mono",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
});

const bricolage = localFont({
  src: "../../fonts/bricolage-subset.woff2",
  variable: "--font-bricolage",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["Arial", "ui-sans-serif", "system-ui", "sans-serif"],
});

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const { isPilotInvited } = await import("@/lib/pilot");
  if (!(await isPilotInvited(user.email))) redirect(`/waitlist?email=${encodeURIComponent(user.email)}`);
  if (!user.onboarded) redirect("/onboarding");
  const unread = await unreadCounts(user.id);
  return (
    <div
      className={`${geistMono.variable} ${bricolage.variable}`}
      style={
        {
          "--font-mono": "var(--font-geist-mono), ui-monospace, monospace",
          "--font-display": DISPLAY_FONT_FAMILY,
        } as React.CSSProperties
      }
    >
      <ListMemoryBoot />
      <ViewTransitionBoot />
      <AppShell user={user} chatUnread={unread.chat} activityUnread={unread.activity}>
        {children}
        <GrievanceFooter />
      </AppShell>
    </div>
  );
}

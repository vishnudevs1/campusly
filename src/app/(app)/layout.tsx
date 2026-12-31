import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { GrievanceFooter } from "@/components/GrievanceFooter";
import { getSessionUser } from "@/lib/session";
import { unreadCounts } from "@/lib/unread";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const { isPilotInvited } = await import("@/lib/pilot");
  if (!(await isPilotInvited(user.email))) redirect(`/waitlist?email=${encodeURIComponent(user.email)}`);
  if (!user.onboarded) redirect("/onboarding");
  const unread = await unreadCounts(user.id);
  return (
    <AppShell user={user} chatUnread={unread.chat} activityUnread={unread.activity}>
      {children}
      <GrievanceFooter />
    </AppShell>
  );
}

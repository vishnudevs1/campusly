import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { GrievanceFooter } from "@/components/GrievanceFooter";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const { isPilotInvited } = await import("@/lib/pilot");
  if (!(await isPilotInvited(user.email))) redirect(`/waitlist?email=${encodeURIComponent(user.email)}`);
  if (!user.onboarded) redirect("/onboarding");
  return (
    <AppShell user={user}>
      {children}
      <GrievanceFooter />
    </AppShell>
  );
}

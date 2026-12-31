import { AppShell } from "@/components/AppShell";
import { GrievanceFooter } from "@/components/GrievanceFooter";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PeopleLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (user?.onboarded) {
    return (
      <AppShell user={user}>
        {children}
        <GrievanceFooter />
      </AppShell>
    );
  }
  return children;
}

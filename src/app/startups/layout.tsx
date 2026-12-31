import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { BrandLockup } from "@/components/BrandLockup";
import { GrievanceFooter } from "@/components/GrievanceFooter";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function StartupsLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (user?.onboarded) {
    return (
      <AppShell user={user}>
        {children}
        <GrievanceFooter />
      </AppShell>
    );
  }
  return (
    <div className="startups-public">
      <header className="startups-public-nav">
        <BrandLockup />
        <nav className="row">
          <Link href="/startups">Startups</Link>
          {user ? (
            <Link href="/home" className="btn btn-secondary">
              Open Campusly
            </Link>
          ) : (
            <Link href="/sign-in" className="btn btn-primary">
              Sign in
            </Link>
          )}
        </nav>
      </header>
      {children}
    </div>
  );
}

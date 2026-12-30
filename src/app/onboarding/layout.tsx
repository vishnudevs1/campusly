import { redirect } from "next/navigation";
import { isPilotInvited } from "@/lib/pilot";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  if (!(await isPilotInvited(user.email))) redirect(`/waitlist?email=${encodeURIComponent(user.email)}`);
  return children;
}

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { NewStartupForm } from "./NewStartupForm";

export const dynamic = "force-dynamic";

export default async function NewStartupPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return <NewStartupForm defaultFounder={user.name} defaultContact={user.email} />;
}

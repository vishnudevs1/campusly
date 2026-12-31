import { getSessionUser } from "@/lib/session";
import { StartupSubmitForm } from "./StartupSubmitForm";

export const dynamic = "force-dynamic";

export default async function NewStartupPage() {
  const user = await getSessionUser();
  const batch = [user?.branch, user?.semester ? `Sem ${user.semester}` : null].filter(Boolean).join(" ");
  return (
    <StartupSubmitForm
      defaultFounders={user ? `${user.name}${batch ? ` (${batch})` : ""}` : ""}
      defaultContact={user?.email ?? ""}
    />
  );
}

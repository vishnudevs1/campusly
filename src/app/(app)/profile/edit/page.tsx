import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { BackLink } from "@/components/BackLink";
import { getSessionUser } from "@/lib/session";
import { ProfileEditForm } from "./ProfileEditForm";

export const dynamic = "force-dynamic";

export default async function ProfileEditPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return (
    <div className="page" style={{ maxWidth: 640 }}>
      <BackLink href="/profile" label="Back to profile" />
      <PageHeader icon="profile" tone="plain" eyebrow="Your VGU batch identity" title="Edit profile" />
      <ProfileEditForm
        initial={{
          name: user.name,
          handle: user.handle ?? "",
          bio: user.bio ?? "",
          branch: user.branch ?? "",
          semester: user.semester ?? null,
          section: user.section ?? "",
        }}
      />
    </div>
  );
}

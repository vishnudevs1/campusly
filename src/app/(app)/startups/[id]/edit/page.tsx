import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { StartupApproval, StartupCatalog } from "@/lib/startups";
import { STARTUP_CATEGORIES, STARTUP_STAGES } from "@/lib/startup-options";
import { StartupSubmitForm } from "../../new/StartupSubmitForm";

export const dynamic = "force-dynamic";

export default async function EditStartupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const startup = await StartupCatalog.get(id, user.id);
  if (!startup || !StartupApproval.canEdit(startup, user)) notFound();
  const founders = startup.members.map((member) => (member.batch ? `${member.name} (${member.batch})` : member.name)).join(", ");
  const stage = STARTUP_STAGES.includes(startup.stage as (typeof STARTUP_STAGES)[number])
    ? (startup.stage as (typeof STARTUP_STAGES)[number])
    : "MVP";
  const category = STARTUP_CATEGORIES.includes(startup.category as (typeof STARTUP_CATEGORIES)[number])
    ? (startup.category as (typeof STARTUP_CATEGORIES)[number])
    : "Campus";
  const role = startup.roles[0];
  return (
    <StartupSubmitForm
      startupId={startup.id}
      heading="Edit startup"
      defaultFounders={founders}
      defaultContact={startup.contact}
      initial={{
        name: startup.name,
        oneLiner: startup.one_liner,
        description: startup.description,
        stage,
        category,
        founders,
        contact: startup.contact,
        hiring: startup.hiring,
        roleTitle: role?.title ?? "",
        roleApply: role?.applyUrlOrEmail ?? "",
      }}
    />
  );
}

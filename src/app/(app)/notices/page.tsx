import { notFound } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { noticeBotEnabled } from "@/lib/flags";
import { canReviewNotices } from "@/lib/notices";
import { getSessionUser } from "@/lib/session";
import { NoticeBoard } from "./NoticeBoard";

export const dynamic = "force-dynamic";

export default async function NoticesPage() {
  if (!noticeBotEnabled()) notFound();
  const user = await getSessionUser();
  if (!user) notFound();
  return (
    <div className="page" style={{ maxWidth: 800 }}>
      <PageHeader icon="news" tone="news" eyebrow="Snap, PDF, or link · drafts stay private" title="Notices" />
      <NoticeBoard canReview={await canReviewNotices(user)} canPublishOfficial={user.role === "faculty" || user.role === "admin"} />
    </div>
  );
}

import { notFound } from "next/navigation";
import { FacultyBadge } from "@/components/FacultyBadge";
import { ReportButton } from "@/components/ReportButton";
import { sql } from "@/lib/db";
import { lostFoundEnabled } from "@/lib/flags";
import { lostFoundSamplesVisible } from "@/lib/lost-found-seed";
import { getSessionUser } from "@/lib/session";
import { ClaimForm } from "./ClaimForm";

export const dynamic = "force-dynamic";

export default async function LostFoundDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!lostFoundEnabled()) notFound();
  const { id } = await params;
  const user = await getSessionUser();
  const rows = await sql<{
    id: string;
    item: string;
    kind: string;
    category: string;
    place: string;
    collect_at: string;
    status: string;
    photo_id: string | null;
    photo_original_id: string | null;
    photo_blurred: boolean;
    author: string;
    author_id: string;
    author_role: string;
    claimed_by: string | null;
    verification_question: string | null;
    sample: boolean;
  }>(
    `select i.*, u.name as author, u.role as author_role
     from lost_found_items i join users u on u.id = i.author_id
     where i.id = $1 and i.deleted_at is null`,
    [id],
  );
  const item = rows[0];
  if (!item || (item.sample && !lostFoundSamplesVisible())) notFound();
  return (
    <div className="page lost-found-page" style={{ maxWidth: 720 }}>
      <div className="caption muted">
        {item.kind} · {item.status}
      </div>
      <h1 className="h1">{item.item}</h1>
      {item.sample ? <span className="chip">Sample</span> : null}
      <div className="row">
        <span>{item.author}</span>
        <FacultyBadge role={item.author_role} />
      </div>
      <p>
        {item.category} · found or lost near {item.place}. Collect at {item.collect_at}. Contact stays in DM.
      </p>
      {item.photo_id ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/files/${item.photo_id}`} alt="" style={{ maxWidth: "100%", borderRadius: 16 }} />
      ) : null}
      {item.photo_blurred ? <p className="caption">ID-card photo is blurred. The original is private to the poster.</p> : null}
      {user?.id === item.author_id && item.photo_original_id ? (
        <p className="caption">
          Original photo (only you): <a href={`/api/files/${item.photo_original_id}`}>open</a>
        </p>
      ) : null}
      {item.verification_question ? <p className="caption">Verification: {item.verification_question}</p> : null}
      {user && user.id !== item.author_id && item.status === "open" ? <ClaimForm id={item.id} /> : null}
      {user && (user.id === item.author_id || user.id === item.claimed_by) && item.status !== "returned" ? (
        <ClaimForm id={item.id} closeOnly />
      ) : null}
      <ReportButton targetKind="lost-found" targetId={item.id} />
    </div>
  );
}

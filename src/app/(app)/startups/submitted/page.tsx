import Link from "next/link";

export default async function StartupSubmittedPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  return (
    <div className="page page-startups" style={{ maxWidth: 560 }}>
      <div className="card startup-pending" data-testid="startup-pending">
        <div className="eyebrow">Pending review</div>
        <h1 className="h2">Startup submitted</h1>
        <p className="secondary">Campusly admins verify VGU founder affiliation before the venture goes live on the directory.</p>
        <div className="row">
          {id ? (
            <Link href={`/startups/${id}`} className="btn btn-secondary">
              View submission
            </Link>
          ) : null}
          <Link href="/startups" className="btn btn-primary">
            Back to VGU Startups
          </Link>
        </div>
      </div>
    </div>
  );
}

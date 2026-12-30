import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page empty-state">
      <h1 className="h1">404</h1>
      <p className="muted">This page could not be found.</p>
      <Link href="/home" className="btn btn-secondary">
        Back home
      </Link>
    </div>
  );
}

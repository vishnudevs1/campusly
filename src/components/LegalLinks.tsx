import Link from "next/link";

export function LegalLinks() {
  return (
    <span className="row caption" data-testid="legal-links">
      <Link href="/privacy">Privacy</Link>
      <Link href="/terms">Terms</Link>
    </span>
  );
}

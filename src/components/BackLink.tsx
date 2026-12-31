import Link from "next/link";

export function BackLink({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="back-link">
      <span aria-hidden>←</span>
      {label}
    </Link>
  );
}

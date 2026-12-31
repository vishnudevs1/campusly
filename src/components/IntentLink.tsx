"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export function IntentLink({
  href,
  className,
  children,
  prefetch = true,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
  prefetch?: boolean;
}) {
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node || !prefetch) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          router.prefetch(href);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [href, prefetch, router]);

  return (
    <Link
      ref={ref}
      href={href}
      className={className}
      prefetch={prefetch}
      data-vt=""
      onPointerDown={() => router.prefetch(href)}
    >
      {children}
    </Link>
  );
}

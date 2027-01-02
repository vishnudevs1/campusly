import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandLockup } from "@/components/BrandLockup";
import { PublicEventView } from "@/components/PublicEventView";
import { APP_NAME } from "@/brand";
import { getPublicEvent, getPublicSnapshot, PUBLIC_REVALIDATE_SECONDS } from "@/lib/public-snapshot";

export const revalidate = 120;
export const dynamic = "force-static";

export async function generateStaticParams() {
  const snapshot = await getPublicSnapshot();
  return [...snapshot.events.keys()].map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const event = await getPublicEvent(id);
  if (!event) return { title: APP_NAME };
  const description = `${event.place} · ${event.description}`.slice(0, 180);
  return {
    title: `${event.title} · ${APP_NAME}`,
    description,
    openGraph: {
      title: event.title,
      description,
      type: "website",
      images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: event.title }],
    },
    twitter: {
      card: "summary",
      title: event.title,
      description,
      images: ["/brand/og.png"],
    },
  };
}

export default async function PublicEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getPublicEvent(id);
  if (!event) notFound();
  return (
    <div>
      <header className="landing-nav ev-public-nav">
        <BrandLockup />
        <span className="chip">Public fest page</span>
      </header>
      <PublicEventView event={event} />
      <p className="caption muted" style={{ textAlign: "center" }}>
        Updates about every {PUBLIC_REVALIDATE_SECONDS} seconds.
      </p>
    </div>
  );
}

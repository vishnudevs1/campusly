import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { APP_NAME } from "@/brand";
import { BrandLockup } from "@/components/BrandLockup";
import { CodeBlock } from "@/components/CodeBlock";
import { PublicEventView } from "@/components/PublicEventView";
import { SharedNoteHeader } from "@/components/notes/SharedNoteHeader";
import { getPublicEvent, getPublicNote, getPublicSnippet, getPublicSnapshot } from "@/lib/public-snapshot";

export const revalidate = 120;
export const dynamic = "force-static";

export async function generateStaticParams() {
  const snapshot = await getPublicSnapshot();
  return [
    ...[...snapshot.notes.keys()].map((id) => ({ kind: "notes", id })),
    ...[...snapshot.snippets.keys()].map((id) => ({ kind: "snippets", id })),
    ...[...snapshot.events.keys()].map((id) => ({ kind: "events", id })),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}): Promise<Metadata> {
  const { kind, id } = await params;
  const title =
    kind === "notes"
      ? (await getPublicNote(id))?.title
      : kind === "snippets"
        ? (await getPublicSnippet(id))?.title
        : (await getPublicEvent(id))?.title;
  if (!title) return { title: APP_NAME };
  const description = `Shared from VGU on ${APP_NAME}. Opens without an app install.`;
  return {
    title: `${title} · ${APP_NAME}`,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/brand/og.png"] },
  };
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ kind: string; id: string }>;
}) {
  const { kind, id } = await params;
  if (kind === "notes") {
    const note = await getPublicNote(id);
    if (!note) notFound();
    return (
      <div>
        <header className="landing-nav">
          <div className="row">
            <BrandLockup />
            <span className="chip">READ-ONLY SHARED LINK</span>
          </div>
          <Link href="/sign-in" className="btn btn-primary">
            Join to post
          </Link>
        </header>
        <div className="share">
          <SharedNoteHeader author={note.author} title={note.title} pages={note.pages} noteId={id} />
          <h1 className="h1">{note.title}</h1>
          <p className="muted">
            Uploaded by {note.author} · VGU Jaipur · ★ {note.rating} · {note.saves} saves
          </p>
          {note.file_id ? (
            <a className="btn btn-primary" href={`/api/files/${note.file_id}`}>
              Download PDF
            </a>
          ) : null}
          <div className="note-page">{note.body}</div>
        </div>
      </div>
    );
  }
  if (kind === "snippets") {
    const snippet = await getPublicSnippet(id);
    if (!snippet) notFound();
    return (
      <div className="share">
        <BrandLockup />
        <div className="eyebrow">Shared snippet · read only</div>
        <h1 className="h1">{snippet.title}</h1>
        <p className="muted">
          {snippet.language} · {snippet.author}
        </p>
        <CodeBlock code={snippet.code} />
        <Link href="/sign-in" className="btn btn-primary">
          Join to post
        </Link>
      </div>
    );
  }
  if (kind === "events") {
    const event = await getPublicEvent(id);
    if (!event) notFound();
    return (
      <div>
        <header className="landing-nav">
          <BrandLockup />
          <span className="chip">READ-ONLY SHARED LINK</span>
        </header>
        <PublicEventView event={event} />
      </div>
    );
  }
  notFound();
}

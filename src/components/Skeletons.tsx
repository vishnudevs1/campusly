export function Bone({ className = "" }: { className?: string }) {
  return <div className={`skel ${className}`} />;
}

export function PageHeaderSkeleton({ tabs = 2 }: { tabs?: number }) {
  return (
    <header className="section-header" data-testid="page-header">
      <div className="section-header-main">
        <div className="section-header-left">
          <Bone className="skel-tile" />
          <div className="section-header-copy">
            <Bone className="skel-eyebrow" />
            <Bone className="skel-h1" />
          </div>
        </div>
        <Bone className="skel-action" />
      </div>
      {tabs > 0 ? (
        <div className="tabs section-header-tabs">
          {Array.from({ length: tabs }, (_, i) => (
            <Bone key={i} className="skel-tab" />
          ))}
        </div>
      ) : null}
    </header>
  );
}

export function NotesListSkeleton() {
  return (
    <div className="page page-notes" data-testid="notes-loading" aria-busy="true">
      <PageHeaderSkeleton />
      <div className="grid-3">
        {Array.from({ length: 6 }, (_, i) => (
          <article key={i} className="card skel-card">
            <div className="space">
              <Bone className="skel-tag" />
              <Bone className="skel-caption" />
            </div>
            <Bone className="skel-h3" />
            <Bone className="skel-line" />
            <Bone className="skel-line short" />
            <div className="space" style={{ marginTop: 12 }}>
              <Bone className="skel-caption" />
              <Bone className="skel-caption" />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function SearchListSkeleton() {
  return (
    <div className="page" style={{ maxWidth: 800 }} data-testid="search-loading" aria-busy="true">
      <PageHeaderSkeleton tabs={4} />
      <div className="card space">
        <Bone className="skel-field" />
        <Bone className="skel-action" />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="card space">
          <div>
            <Bone className="skel-caption" />
            <Bone className="skel-h3" />
            <Bone className="skel-line short" />
          </div>
          <Bone className="skel-caption" />
        </div>
      ))}
    </div>
  );
}

export function ChatListSkeleton() {
  return (
    <div className="page page-chat" data-testid="chat-list-loading" aria-busy="true">
      <PageHeaderSkeleton />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="card space">
          <Bone className="skel-h3" />
          <Bone className="skel-caption" />
        </div>
      ))}
    </div>
  );
}

export function NoteDetailSkeleton() {
  return (
    <div className="page detail-grid" data-testid="note-detail-loading" aria-busy="true">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Bone className="skel-caption" />
        <Bone className="skel-h1" />
        <div className="row">
          <Bone className="skel-avatar" />
          <Bone className="skel-line" />
        </div>
        <div className="nr nr-card nr-sheet nr-preview">
          <Bone className="skel-thumb" />
        </div>
        <Bone className="skel-line" />
        <Bone className="skel-line" />
        <Bone className="skel-line short" />
      </div>
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="home-grid" data-testid="home-loading" aria-busy="true">
      <div className="feed">
        <Bone className="skel-h1" />
        <article className="card skel-card">
          <Bone className="skel-h3" />
          <Bone className="skel-line" />
        </article>
        <article className="card skel-card">
          <Bone className="skel-h3" />
          <Bone className="skel-line" />
        </article>
      </div>
    </div>
  );
}

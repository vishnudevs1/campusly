export default function ChatRoomLoading() {
  return (
    <div className="lounge-shell" data-testid="chat-loading" aria-busy="true">
      <div className="back-bar">
        <div className="skel skel-caption" />
      </div>
      <section className="lounge-main">
        <header className="lounge-head">
          <div>
            <div className="skel skel-title" />
            <div className="skel skel-line" />
          </div>
        </header>
        <div className="lounge-body">
          <div className="skel skel-msg" />
          <div className="skel skel-msg" />
          <div className="skel skel-msg short" />
        </div>
      </section>
    </div>
  );
}

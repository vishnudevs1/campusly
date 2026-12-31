"use client";

import dynamic from "next/dynamic";

const ChatPanel = dynamic(() => import("@/components/ChatPanel").then((mod) => mod.ChatPanel), {
  loading: () => (
    <section className="lounge-main" aria-busy="true" data-testid="chat-loading">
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
  ),
});

export function ChatPanelLazy(props: {
  conversationId: string;
  title: string;
  subtitle?: string;
  canPost: boolean;
  currentUserId?: string;
}) {
  return <ChatPanel {...props} />;
}

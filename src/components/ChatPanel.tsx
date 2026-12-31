"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChatSendRecovery, OptimisticAction } from "@/lib/optimistic";

type Message = {
  id: string;
  author_id: string;
  author_name: string;
  author_initials: string;
  body: string;
  kind: string;
  media_url: string | null;
  upload_id: string | null;
  link_url: string | null;
  link_original: string | null;
  link_state: string | null;
  link_title: string | null;
  link_description: string | null;
  link_image: string | null;
  created_at: string;
  reactions: Array<{ emoji: string; count: number; mine?: boolean }>;
  edited_at?: string | null;
  failed?: boolean;
  pendingPayload?: Record<string, unknown>;
};

type KlipyItem = { id: string; title: string; previewUrl: string; url: string };

const STICKERS = [
  { label: "PYQ SAVED ME", tone: "chip-lilac" },
  { label: "CHAI BREAK?", tone: "chip-sun" },
  { label: "SHIP IT", tone: "chip-lime" },
  { label: "FEST MODE", tone: "chip-coral" },
  { label: "LGTM", tone: "" },
  { label: "VIBE CODED", tone: "" },
];
const CAMPUS_MEMES = [
  { title: "IT COMPILES!!", tone: "coral-soft" },
  { title: "2 AM ALL-NIGHTER", tone: "lilac-soft" },
  { title: "DEPLOYED ON PROD", tone: "lime-soft" },
  { title: "74.9% ATTENDANCE", tone: "sky-soft" },
];

export function ChatPanel({
  conversationId,
  title,
  subtitle,
  canPost,
  currentUserId,
}: {
  conversationId: string;
  title: string;
  subtitle?: string;
  canPost: boolean;
  currentUserId?: string;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [ready, setReady] = useState(false);
  const [body, setBody] = useState("");
  const [typing, setTyping] = useState<string[]>([]);
  const [picker, setPicker] = useState<"gif" | "sticker" | "meme" | null>(null);
  const [klipyOn, setKlipyOn] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<KlipyItem[]>([]);
  const [topText, setTopText] = useState("READING 400 WHATSAPP FORWARDS");
  const [bottomText, setBottomText] = useState("UNIT 3 PYQ IN 2 TAPS ON CAMPUSLY");
  const [confirmUrl, setConfirmUrl] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const lastTyping = useRef(0);
  const bodyRef = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  async function load() {
    const res = await fetch(`/api/chat/${conversationId}?limit=40`);
    if (!res.ok) {
      setReady(true);
      return;
    }
    const data = (await res.json()) as { messages: Message[]; typing: string[]; next: string | null };
    setMessages((prev) => {
      const failed = prev.filter((message) => message.failed);
      return failed.length ? [...data.messages, ...failed] : data.messages;
    });
    setTyping(data.typing);
    setCursor(data.next);
    setReady(true);
    if (data.messages.some((m) => m.link_state === "checking")) {
      void fetch("/api/jobs/drain", { method: "POST" });
    }
  }

  async function loadOlder() {
    if (!cursor) return;
    const res = await fetch(`/api/chat/${conversationId}?limit=40&cursor=${encodeURIComponent(cursor)}`);
    if (!res.ok) return;
    const data = (await res.json()) as { messages: Message[]; next: string | null };
    setMessages((prev) => [...data.messages, ...prev]);
    setCursor(data.next);
  }

  useEffect(() => {
    void load();
    let source: EventSource | null = null;
    let stopped = false;
    const connect = () => {
      source = new EventSource(`/api/live?channel=${encodeURIComponent(conversationId)}`);
      source.onmessage = () => void load();
      source.onerror = () => {
        source?.close();
        if (!stopped) window.setTimeout(connect, 1500);
      };
    };
    connect();
    const poll = window.setInterval(() => {
      if (source?.readyState === EventSource.OPEN) return;
      void load();
    }, 8000);
    return () => {
      stopped = true;
      source?.close();
      window.clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    void fetch("/api/klipy?kind=gifs")
      .then((r) => r.json())
      .then((d: { enabled: boolean }) => setKlipyOn(d.enabled));
  }, []);

  useEffect(() => {
    if (!picker || picker === "meme" || picker === "sticker" || (picker === "gif" && !klipyOn)) return;
    const t = setTimeout(() => {
      void fetch(`/api/klipy?kind=gifs&q=${encodeURIComponent(query)}`)
        .then((r) => r.json())
        .then((d: { items: KlipyItem[] }) => setItems(d.items ?? []));
    }, 200);
    return () => clearTimeout(t);
  }, [picker, query, klipyOn]);

  async function send(payload: Record<string, unknown>, options?: { keepComposer?: boolean }) {
    const optimistic: Message = {
      id: `tmp-${Date.now()}`,
      author_id: "me",
      author_name: "You",
      author_initials: "YO",
      body: String(payload.body ?? ""),
      kind: String(payload.kind ?? "text"),
      media_url: null,
      upload_id: null,
      link_url: null,
      link_original: null,
      link_state: String(payload.body ?? "").includes("http") ? "checking" : null,
      link_title: null,
      link_description: null,
      link_image: null,
      created_at: new Date().toISOString(),
      reactions: [],
    };
    const previousBody = bodyRef.current;
    const clearedComposer = !options?.keepComposer;
    const textSend = String(payload.kind ?? "text") === "text";
    setMessages((prev) => [...prev, optimistic]);
    if (clearedComposer) {
      setBody("");
      bodyRef.current = "";
    }
    setPicker(null);
    const result = await OptimisticAction.run({
      apply: () => undefined,
      rollback: () => {
        const recovery = ChatSendRecovery.afterFailure({
          composer: bodyRef.current,
          previousBody,
          clearedComposer,
          textSend,
        });
        if (recovery.composer !== bodyRef.current) {
          setBody(recovery.composer);
          bodyRef.current = recovery.composer;
        }
        if (!recovery.keepFailedBubble) {
          setMessages((prev) => prev.filter((message) => message.id !== optimistic.id));
          return;
        }
        setMessages((prev) =>
          prev.map((message) =>
            message.id === optimistic.id ? { ...message, failed: true, pendingPayload: payload } : message,
          ),
        );
      },
      request: () =>
        fetch(`/api/chat/${conversationId}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }),
      failMessage: "Message failed to send. Try again.",
    });
    if (result.ok) await load();
  }

  async function upload(file: File, kind: string) {
    const signed = await fetch("/api/uploads/sign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, mime: file.type, name: file.name, size: file.size }),
    });
    const ticket = (await signed.json()) as { id?: string; uploadUrl?: string; error?: string };
    if (!signed.ok || !ticket.id || !ticket.uploadUrl) {
      alert(ticket.error ?? "Upload failed");
      return;
    }
    const put = await fetch(ticket.uploadUrl, { method: "PUT", body: file, headers: { "content-type": file.type } });
    if (!put.ok) {
      alert("Upload failed");
      return;
    }
    await send({ kind, uploadId: ticket.id, body: "" });
  }

  function drawMeme() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = 640;
    canvas.height = 360;
    ctx.fillStyle = "#161514";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (imageRef.current) ctx.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "white";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(topText, canvas.width / 2, 48);
    ctx.fillStyle = "#C6F432";
    ctx.fillText(bottomText, canvas.width / 2, canvas.height - 32);
  }

  useEffect(() => {
    if (picker === "meme") drawMeme();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picker, topText, bottomText]);

  const typingLabel = useMemo(() => typing.join(", "), [typing]);

  return (
    <section className="lounge-main">
      <header className="lounge-head">
        <div>
          <h1 className="h2">{title}</h1>
          <div className="caption muted">{subtitle ?? "Live thread"}</div>
        </div>
      </header>
      <div className="lounge-body">
        {cursor ? (
          <button className="btn btn-ghost" onClick={() => void loadOlder()}>
            Load earlier messages
          </button>
        ) : null}
        {!ready ? (
          <>
            <div className="skel skel-msg" />
            <div className="skel skel-msg" />
            <div className="skel skel-msg short" />
          </>
        ) : null}
        {ready && messages.length === 0 ? (
          <div className="empty">
            <strong>No messages yet</strong>
            <p>Drop the first note, snippet link, or sticker.</p>
          </div>
        ) : null}
        {messages.map((message) => (
          <article key={message.id}>
            <div className="row">
              <span className="avatar avatar-sm">{message.author_initials}</span>
              <strong>{message.author_name}</strong>
              <span className="caption muted">
                {new Date(message.created_at).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            {message.link_state === "checking" ? (
              <div className="preview preview-checking" style={{ marginTop: 8 }}>
                <div className="caption">CHECKING LINK</div>
                <strong>Safe Browsing is checking this link.</strong>
              </div>
            ) : message.link_state === "blocked" ? (
              <div className="blocked-card" style={{ marginTop: 8 }}>
                <div className="caption">BLOCKED · SAFE BROWSING</div>
                <strong>This link looks unsafe and was blocked.</strong>
              </div>
            ) : (
              <>
                {message.body ? <div className="bubble" style={{ marginTop: 8 }}>{message.body}</div> : null}
                {message.failed ? (
                  <div className="row" style={{ marginTop: 8 }}>
                    <span className="caption">Not sent</span>
                    <button
                      className="btn btn-ghost"
                      onClick={() => {
                        const payload = message.pendingPayload;
                        if (!payload) return;
                        setMessages((prev) => prev.filter((item) => item.id !== message.id));
                        void send(payload, { keepComposer: true });
                      }}
                    >
                      Retry
                    </button>
                  </div>
                ) : null}
                {message.media_url ? (
                  <div style={{ marginTop: 8 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={message.media_url} alt="" style={{ maxHeight: 220, borderRadius: 12 }} />
                    {message.upload_id ? (
                      <button
                        className="btn btn-ghost"
                        onClick={() =>
                          void fetch("/api/reports", {
                            method: "POST",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({
                              targetKind: "upload",
                              targetId: message.upload_id,
                              reason: "inappropriate",
                            }),
                          })
                        }
                      >
                        Report
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {message.link_state === "safe" && message.link_url ? (
                  <a className="preview preview-safe" href={message.link_url} target="_blank" rel="noreferrer">
                    <div className="safe-kicker">SAFE LINK · {new URL(message.link_url).hostname}</div>
                    <strong>{message.link_title || message.link_url}</strong>
                    <div className="caption muted">{message.link_description}</div>
                    <div className="caption" style={{ color: "var(--color-accent)", marginTop: 6 }}>
                      Open ↗
                    </div>
                    {message.link_original && message.link_original !== message.link_url ? (
                      <div className="caption muted" style={{ marginTop: 6 }}>
                        Short link {message.link_original} opens {message.link_url}
                      </div>
                    ) : null}
                  </a>
                ) : null}
                {message.link_state === "suspicious" && message.link_url ? (
                  <div className="warn" style={{ marginTop: 8 }}>
                    <div className="caption">SUSPICIOUS · UNVERIFIED SHORTLINK</div>
                    <div>{message.link_url} — domain not verified for campus. Open with caution.</div>
                    <button className="btn btn-secondary" onClick={() => setConfirmUrl(message.link_url)}>
                      Inspect
                    </button>
                  </div>
                ) : null}
              </>
            )}
            {message.edited_at ? <div className="caption muted">edited {new Date(message.edited_at).toLocaleString()}</div> : null}
            {currentUserId && message.author_id === currentUserId ? (
              <div className="row" style={{ marginTop: 8 }}>
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => {
                    const next = window.prompt("Edit comment", message.body);
                    if (next == null) return;
                    void fetch(`/api/content/comment/${message.id}`, {
                      method: "PATCH",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ body: next }),
                    }).then(() => load());
                  }}
                >
                  Edit
                </button>
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() =>
                    void fetch(`/api/content/comment/${message.id}`, {
                      method: "DELETE",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ reason: "owner delete" }),
                    }).then(() => load())
                  }
                >
                  Delete
                </button>
              </div>
            ) : null}
            <div className="reactions" style={{ marginTop: 8 }}>
              {message.reactions.map((r) => (
                <span key={r.emoji} className={`chip reaction ${r.mine ? "chip-on on" : ""}`}>
                  {r.emoji} {r.count}
                </span>
              ))}
              {["🔥", "🚀", "👍"].map((emoji) => (
                <button
                  key={emoji}
                  className={`chip reaction ${message.reactions.some((r) => r.emoji === emoji && r.mine) ? "chip-on on" : ""}`}
                  onClick={() => {
                    const previous = message.reactions;
                    void OptimisticAction.run({
                      apply: () => {
                        setMessages((prev) =>
                          prev.map((item) => {
                            if (item.id !== message.id) return item;
                            const existing = item.reactions.find((r) => r.emoji === emoji);
                            if (existing?.mine) return item;
                            if (existing) {
                              return {
                                ...item,
                                reactions: item.reactions.map((r) =>
                                  r.emoji === emoji ? { ...r, count: r.count + 1, mine: true } : r,
                                ),
                              };
                            }
                            return { ...item, reactions: [...item.reactions, { emoji, count: 1, mine: true }] };
                          }),
                        );
                      },
                      rollback: () => {
                        setMessages((prev) =>
                          prev.map((item) => (item.id === message.id ? { ...item, reactions: previous } : item)),
                        );
                      },
                      request: () =>
                        fetch("/api/reactions", {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({ messageId: message.id, emoji }),
                        }),
                      failMessage: "Could not add that reaction. Try again.",
                    }).then((result) => {
                      if (result.ok) void load();
                    });
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </article>
        ))}
        {typingLabel ? <div className="caption muted">● ● ● {typingLabel} is typing...</div> : null}
      </div>
      {canPost ? (
        <div className="composer-dock">
          {picker === "gif" && klipyOn ? (
            <div className="card" style={{ marginBottom: 8 }}>
              <div className="space">
                <strong>GIF Picker</strong>
                <span className="caption muted">TRENDING ON CAMPUS</span>
              </div>
              <input
                className="field"
                placeholder="Search KLIPY"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="picker" style={{ marginTop: 8 }}>
                {items.map((item) => (
                  <button key={item.id} onClick={() => void send({ kind: "gif", mediaUrl: item.url, body: item.title })}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.previewUrl} alt={item.title} />
                  </button>
                ))}
              </div>
              <div className="caption muted">Powered by KLIPY</div>
            </div>
          ) : null}
          {picker === "gif" && !klipyOn ? (
            <div className="card" style={{ marginBottom: 8 }}>
              <strong>Campus GIF board</strong>
              <div className="grid-2" style={{ marginTop: 8 }}>
                {CAMPUS_MEMES.map((meme) => (
                  <button
                    key={meme.title}
                    className="card"
                    style={{ background: `var(--${meme.tone})` }}
                    onClick={() => void send({ kind: "meme", body: meme.title })}
                  >
                    {meme.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {picker === "meme" ? (
            <div className="card" style={{ marginBottom: 8 }}>
              <div className="space">
                <strong>Meme Maker</strong>
                <span className="tag tag-note">TEMPLATE: DRAKE</span>
              </div>
              <canvas ref={canvasRef} className="meme-canvas" />
              <input className="field" value={topText} onChange={(e) => setTopText(e.target.value)} />
              <input className="field" value={bottomText} onChange={(e) => setBottomText(e.target.value)} />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const img = new Image();
                  img.onload = () => {
                    imageRef.current = img;
                    drawMeme();
                  };
                  img.src = URL.createObjectURL(file);
                }}
              />
              <button
                className="btn btn-primary btn-block"
                onClick={() => {
                  canvasRef.current?.toBlob((blob) => {
                    if (!blob) return;
                    void upload(new File([blob], "meme.png", { type: "image/png" }), "meme");
                  });
                }}
              >
                Drop meme in Lounge →
              </button>
            </div>
          ) : null}
          {picker === "sticker" ? (
            <div className="card" style={{ marginBottom: 8 }}>
              <div className="space">
                <strong>Campus Stickers</strong>
                <span className="caption" style={{ color: "var(--coral)" }}>
                  JAIPUR PACK
                </span>
              </div>
              <div className="row">
                {STICKERS.map((sticker) => (
                  <button
                    key={sticker.label}
                    className={`chip ${sticker.tone}`}
                    onClick={() => void send({ kind: "sticker", body: sticker.label })}
                  >
                    {sticker.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <div className="composer-row">
            {klipyOn ? (
              <button className={`chip ${picker === "gif" ? "chip-on" : ""}`} onClick={() => setPicker(picker === "gif" ? null : "gif")}>
                GIF
              </button>
            ) : null}
            <button className={`chip ${picker === "meme" ? "chip-on" : ""}`} onClick={() => setPicker(picker === "meme" ? null : "meme")}>
              Meme
            </button>
            <button className={`chip ${picker === "sticker" ? "chip-on" : ""}`} onClick={() => setPicker(picker === "sticker" ? null : "sticker")}>
              + Stickers
            </button>
            <input
              className="field"
              value={body}
              placeholder="Message lounge or paste a snippet link..."
              onChange={(e) => {
                bodyRef.current = e.target.value;
                setBody(e.target.value);
                const now = Date.now();
                if (now - lastTyping.current > 2000) {
                  lastTyping.current = now;
                  void fetch(`/api/chat/${conversationId}/typing`, { method: "POST" });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void send({ body, kind: "text" });
              }}
            />
            <button className="btn btn-primary btn-send" onClick={() => void send({ body, kind: "text" })}>
              Send
            </button>
            <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
              Upload
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/gif,image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file, file.type === "image/gif" ? "gif" : "meme");
              }}
            />
          </div>
        </div>
      ) : (
        <p className="muted" style={{ padding: 16 }}>
          Sign in to join the thread.
        </p>
      )}
      {confirmUrl ? (
        <div className="modal-back" onClick={() => setConfirmUrl(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3 className="h3">Open suspicious link?</h3>
            <p className="muted">{confirmUrl}</p>
            <a className="btn btn-primary" href={confirmUrl} target="_blank" rel="noreferrer">
              Continue
            </a>
            <button className="btn btn-ghost" onClick={() => setConfirmUrl(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { NotifyAnswers } from "@/components/NotifyAnswers";

type Author = { id: string; name: string; initials: string; role: string | null };
type Answer = {
  id: string;
  body: string;
  created_at: string;
  verified_at: string | null;
  author: Author;
};
type Question = {
  id: string;
  body: string;
  created_at: string;
  duplicate_of: string | null;
  author: Author;
  answers: Answer[];
  verified: boolean;
};
type Duplicate = { id: string; body: string; score: number };

export function QaPanel({
  noteId,
  canPost,
  currentUserId,
}: {
  noteId: string;
  canPost: boolean;
  currentUserId?: string;
}) {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [canVerify, setCanVerify] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [ask, setAsk] = useState("");
  const [answer, setAnswer] = useState("");
  const [duplicates, setDuplicates] = useState<Duplicate[]>([]);
  const [notify, setNotify] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  async function load() {
    const res = await fetch(`/api/qa?noteId=${encodeURIComponent(noteId)}`);
    if (!res.ok) {
      setLoading(false);
      return;
    }
    const data = (await res.json()) as {
      questions: Question[];
      canVerify: boolean;
      conversationId: string;
    };
    setQuestions(data.questions);
    setCanVerify(data.canVerify);
    setConversationId(data.conversationId);
    setLoading(false);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId]);

  useEffect(() => {
    if (!conversationId) return;
    const source = new EventSource(`/api/live?channel=${encodeURIComponent(conversationId)}`);
    source.onmessage = () => void load();
    return () => source.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    const q = ask.trim();
    if (q.length < 8) {
      setDuplicates([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void fetch(`/api/qa?noteId=${encodeURIComponent(noteId)}&similar=${encodeURIComponent(q)}`)
        .then((res) => res.json())
        .then((data: { duplicates?: Duplicate[] }) => setDuplicates(data.duplicates ?? []));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [ask, noteId]);

  const open = useMemo(() => questions.find((question) => question.id === openId) ?? null, [questions, openId]);

  async function postAsk() {
    const body = ask.trim();
    if (!body) return;
    const res = await fetch("/api/qa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "ask", noteId, body, duplicateOf: duplicates[0]?.id ?? null }),
    });
    if (!res.ok) return;
    setAsk("");
    setDuplicates([]);
    setNotify(true);
    await load();
  }

  async function postAnswer() {
    if (!open) return;
    const body = answer.trim();
    if (!body) return;
    const res = await fetch("/api/qa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "answer", noteId, parentId: open.id, body }),
    });
    if (!res.ok) return;
    setAnswer("");
    await load();
  }

  async function verify(messageId: string) {
    await fetch("/api/qa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "verify", messageId }),
    });
    await load();
  }

  return (
    <section className="qa-board" data-testid="qa-board">
      <header className="space">
        <div>
          <div className="eyebrow">Questions</div>
          <h2 className="h3">Q&A on this note</h2>
        </div>
        <span className="caption muted">
          {questions.length} {questions.length === 1 ? "thread" : "threads"}
        </span>
      </header>

      {canPost && !open ? (
        <div className="qa-composer card">
          {duplicates.length > 0 ? (
            <div className="warn" data-testid="qa-duplicate">
              <div className="caption">LIKELY DUPLICATE</div>
              <strong>This looks like an existing question.</strong>
              {duplicates.map((hit) => (
                <button
                  key={hit.id}
                  className="btn btn-ghost qa-tap"
                  type="button"
                  onClick={() => setOpenId(hit.id)}
                >
                  {hit.body}
                </button>
              ))}
            </div>
          ) : null}
          <input
            className="field qa-tap"
            value={ask}
            placeholder="Ask a question about this note"
            aria-label="Ask a question about this note"
            onChange={(event) => setAsk(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void postAsk();
            }}
          />
          <button className="btn btn-primary qa-tap" type="button" onClick={() => void postAsk()}>
            Ask
          </button>
        </div>
      ) : null}

      {notify ? <NotifyAnswers onDone={() => setNotify(false)} /> : null}

      {loading ? (
        <div className="qa-skel-list" data-testid="qa-skeleton" aria-hidden>
          <div className="qa-skel" />
          <div className="qa-skel" />
          <div className="qa-skel short" />
        </div>
      ) : null}

      {!loading && questions.length === 0 ? (
        <div className="empty card">
          <strong>No questions yet</strong>
          <p>Ask the first doubt on this note or PYQ. Each question stays in its own thread.</p>
        </div>
      ) : null}

      {!loading && !open
        ? questions.map((question) => (
            <button
              key={question.id}
              className="card qa-thread qa-tap"
              type="button"
              onClick={() => setOpenId(question.id)}
            >
              <div className="space">
                <span className="row">
                  <span className="avatar avatar-sm">{question.author.initials}</span>
                  <strong>{question.author.name}</strong>
                </span>
                {question.verified ? (
                  <span className="qa-verified" data-testid="qa-verified">
                    <Icon name="verified" size={16} /> Verified
                  </span>
                ) : null}
              </div>
              <p>{question.body}</p>
              <div className="caption muted">
                {question.answers.length} {question.answers.length === 1 ? "answer" : "answers"}
                {question.duplicate_of ? " · similar to an earlier question" : ""}
              </div>
            </button>
          ))
        : null}

      {open ? (
        <article className="card qa-open" data-testid="qa-thread">
          <button className="btn btn-ghost qa-tap" type="button" onClick={() => setOpenId(null)}>
            All questions
          </button>
          <div className="row">
            <span className="avatar avatar-sm">{open.author.initials}</span>
            <strong>{open.author.name}</strong>
          </div>
          <p className="qa-question">{open.body}</p>
          {open.answers.map((item) => (
            <div key={item.id} className={`qa-answer ${item.verified_at ? "is-verified" : ""}`}>
              <div className="space">
                <span className="row">
                  <span className="avatar avatar-sm">{item.author.initials}</span>
                  <strong>{item.author.name}</strong>
                </span>
                {item.verified_at ? (
                  <span className="qa-verified" data-testid="qa-verified">
                    <Icon name="verified" size={16} /> Verified
                  </span>
                ) : canVerify ? (
                  <button className="btn btn-secondary qa-tap" type="button" onClick={() => void verify(item.id)}>
                    Mark verified
                  </button>
                ) : null}
              </div>
              <p>{item.body}</p>
            </div>
          ))}
          {canPost ? (
            <div className="qa-composer">
              <input
                className="field qa-tap"
                value={answer}
                placeholder="Write an answer"
                onChange={(event) => setAnswer(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void postAnswer();
                }}
              />
              <button className="btn btn-primary qa-tap" type="button" onClick={() => void postAnswer()}>
                Answer
              </button>
            </div>
          ) : null}
        </article>
      ) : null}

      {currentUserId ? null : <p className="caption muted">Sign in to ask or answer.</p>}
    </section>
  );
}

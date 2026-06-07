import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

function ConfidenceBar({ value }) {
  const level = value >= 60 ? 'high' : value >= 35 ? 'mid' : 'low';
  return (
    <div className="confidence" title={`Confidence ${value}/100`}>
      <span className="confidence-label">Confidence</span>
      <div className="confidence-track">
        <div className={`confidence-fill ${level}`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className={`confidence-value ${level}`}>{value}</span>
    </div>
  );
}

function Sources({ citations }) {
  const [open, setOpen] = useState(false);
  if (!citations || citations.length === 0) return null;
  return (
    <div className="sources">
      <button className="sources-toggle" onClick={() => setOpen(!open)}>
        {open ? '▾' : '▸'} Sources ({citations.length})
      </button>
      {open && (
        <ul className="sources-list">
          {citations.map((c, i) => (
            <li key={c.chunkId || i} className="source-item">
              <div className="source-head">
                <span className="source-title">{c.conversationTitle}</span>
                <span className="source-similarity">{Math.round(c.similarity * 100)}% match</span>
              </div>
              <blockquote className="source-snippet">{c.snippet}</blockquote>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ChatScreen() {
  const [question, setQuestion] = useState('');
  const [thread, setThread] = useState([]); // { question, answer?, confidence?, mode?, citations?, pending?, error? }
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread]);

  async function handleSubmit(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q || busy) return;

    setQuestion('');
    setBusy(true);
    setThread((t) => [...t, { question: q, pending: true }]);

    try {
      const res = await api.query(q);
      setThread((t) =>
        t.map((turn, i) => (i === t.length - 1 ? { question: q, ...res } : turn))
      );
    } catch (err) {
      setThread((t) =>
        t.map((turn, i) =>
          i === t.length - 1 ? { question: q, error: err.message } : turn
        )
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="chat">
      <div className="thread">
        {thread.length === 0 && (
          <div className="chat-welcome">
            <p className="chat-welcome-lead">Ask anything about how this team works.</p>
            <p className="chat-welcome-sub">
              Answers come only from ingested team knowledge — with sources and a confidence
              score. Try “How do deployments work?”
            </p>
          </div>
        )}

        {thread.map((turn, i) => (
          <article key={i} className="turn">
            <div className="bubble question">
              <span className="bubble-tag">You</span>
              <p>{turn.question}</p>
            </div>

            {turn.pending ? (
              <div className="bubble answer pending">
                <span className="spinner" aria-hidden="true" /> Searching the knowledge base…
              </div>
            ) : turn.error ? (
              <div className="bubble answer error-bubble">Something went wrong: {turn.error}</div>
            ) : (
              <div className="bubble answer">
                <div className="bubble-meta">
                  <span className="bubble-tag">Assistant</span>
                  {turn.mode === 'offline' && (
                    <span className="offline-tag" title="Served from the offline rehearsal cache">
                      offline demo mode
                    </span>
                  )}
                </div>
                <p className="answer-text">{turn.answer}</p>
                <ConfidenceBar value={turn.confidence ?? 0} />
                <Sources citations={turn.citations} />
              </div>
            )}
          </article>
        ))}
        <div ref={endRef} />
      </div>

      <form className="ask-bar" onSubmit={handleSubmit}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question…"
          aria-label="Question"
          disabled={busy}
        />
        <button type="submit" className="button-primary" disabled={busy || !question.trim()}>
          {busy ? '…' : 'Ask'}
        </button>
      </form>
    </div>
  );
}

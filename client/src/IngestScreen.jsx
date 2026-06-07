import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const POLL_INTERVAL_MS = 1500;

export default function IngestScreen() {
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | submitting | processing | done | error
  const [result, setResult] = useState(null); // { chunkCount } on done
  const [error, setError] = useState('');
  const [conversations, setConversations] = useState([]);
  const pollRef = useRef(null);

  const refreshList = useCallback(async () => {
    try {
      setConversations(await api.listConversations());
    } catch {
      /* list refresh is best-effort */
    }
  }, []);

  useEffect(() => {
    refreshList();
    return () => clearInterval(pollRef.current);
  }, [refreshList]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    setPhase('submitting');

    let id;
    try {
      ({ id } = await api.createConversation(title.trim(), rawText));
    } catch (err) {
      setPhase('error');
      setError(err.message);
      return;
    }

    setPhase('processing');
    refreshList();

    pollRef.current = setInterval(async () => {
      try {
        const conv = await api.getConversation(id);
        if (conv.status === 'ready') {
          clearInterval(pollRef.current);
          setPhase('done');
          setResult({ chunkCount: conv.chunkCount, title: conv.title });
          setTitle('');
          setRawText('');
          refreshList();
        } else if (conv.status === 'failed') {
          clearInterval(pollRef.current);
          setPhase('error');
          setError('Processing failed — check the server logs and try again.');
          refreshList();
        }
      } catch {
        /* transient poll errors are fine; keep polling */
      }
    }, POLL_INTERVAL_MS);
  }

  const busy = phase === 'submitting' || phase === 'processing';

  return (
    <div className="ingest">
      <section className="panel">
        <h2 className="panel-title">Add a conversation</h2>
        <p className="panel-hint">
          Paste a Slack thread or meeting transcript. It will be chunked, embedded and made
          searchable for everyone.
        </p>

        <form onSubmit={handleSubmit} className="ingest-form">
          <label className="field">
            <span className="field-label">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. How deployments work"
              required
              disabled={busy}
            />
          </label>

          <label className="field">
            <span className="field-label">Transcript</span>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={'Maya: Everything starts with a PR into main…\nTom: What does the pipeline do?'}
              rows={12}
              required
              disabled={busy}
            />
          </label>

          <button type="submit" className="button-primary" disabled={busy || !title.trim() || !rawText.trim()}>
            {busy ? 'Working…' : 'Ingest transcript'}
          </button>
        </form>

        {phase === 'processing' && (
          <div className="status-banner processing" role="status">
            <span className="spinner" aria-hidden="true" />
            Processing — chunking and embedding the transcript…
          </div>
        )}
        {phase === 'done' && result && (
          <div className="status-banner done" role="status">
            ✓ Ready — stored as <strong>{result.chunkCount}</strong> searchable chunk
            {result.chunkCount === 1 ? '' : 's'}.
          </div>
        )}
        {phase === 'error' && (
          <div className="status-banner error" role="alert">
            ✕ {error}
          </div>
        )}
      </section>

      <section className="panel">
        <h2 className="panel-title">Knowledge base</h2>
        {conversations.length === 0 ? (
          <p className="empty-note">Nothing ingested yet.</p>
        ) : (
          <ul className="conversation-list">
            {conversations.map((c) => (
              <li key={c.id} className="conversation-row">
                <span className="conversation-title">{c.title}</span>
                <span className={`pill pill-${c.status}`}>{c.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import { Router } from 'express';
import { pool } from './db.js';
import { ingestConversation } from './ingest.js';
import { retrieve } from './retrieve.js';
import { answer } from './answer.js';
import { getCachedAnswer } from './cache.js';

export const router = Router();

// Express 4 doesn't forward async rejections to the error middleware on its own.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// POST /api/conversations  { title, rawText } -> { id, status: "processing" }
router.post('/conversations', wrap(async (req, res) => {
  const { title, rawText } = req.body || {};
  if (!title?.trim() || !rawText?.trim()) {
    return res.status(400).json({ error: 'title and rawText are required' });
  }

  // Insert the conversation row synchronously so we can return its id,
  // then run chunk/embed/store in the background (client polls for status).
  const {
    rows: [conversation],
  } = await pool.query(
    `INSERT INTO conversations (title, raw_text, status)
     VALUES ($1, $2, 'processing') RETURNING id`,
    [title.trim(), rawText]
  );

  processConversation(conversation.id, rawText).catch((err) =>
    console.error(`[ingest] background processing failed for ${conversation.id}:`, err.message)
  );

  res.json({ id: conversation.id, status: 'processing' });
}));

// Background half of ingestion for an already-inserted conversation row.
async function processConversation(conversationId, rawText) {
  const { chunkTranscript } = await import('./chunker.js');
  const { embed, toVectorLiteral } = await import('./embeddings.js');

  try {
    const chunks = chunkTranscript(rawText);
    if (chunks.length === 0) throw new Error('Transcript produced no chunks');

    const embeddings = await embed(chunks.map((c) => c.content), 'document');

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (let i = 0; i < chunks.length; i++) {
        await client.query(
          `INSERT INTO chunks (conversation_id, content, embedding, speaker)
           VALUES ($1, $2, $3::vector, $4)`,
          [conversationId, chunks[i].content, toVectorLiteral(embeddings[i]), chunks[i].speaker]
        );
      }
      await client.query(`UPDATE conversations SET status = 'ready' WHERE id = $1`, [conversationId]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    await pool
      .query(`UPDATE conversations SET status = 'failed' WHERE id = $1`, [conversationId])
      .catch(() => {});
    throw err;
  }
}

// GET /api/conversations -> [{ id, title, status, ingestedAt }]
router.get('/conversations', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, title, status, ingested_at FROM conversations ORDER BY ingested_at DESC`
  );
  res.json(
    rows.map((r) => ({ id: r.id, title: r.title, status: r.status, ingestedAt: r.ingested_at }))
  );
}));

// GET /api/conversations/:id -> { id, title, status, chunkCount }
router.get('/conversations/:id', wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.id, c.title, c.status, count(ch.id)::int AS chunk_count
     FROM conversations c LEFT JOIN chunks ch ON ch.conversation_id = c.id
     WHERE c.id = $1
     GROUP BY c.id`,
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'conversation not found' });
  const r = rows[0];
  res.json({ id: r.id, title: r.title, status: r.status, chunkCount: r.chunk_count });
}));

// POST /api/query  { question } -> { answer, confidence, mode, citations }
// NEVER 500s: any embed/Claude failure falls back to the offline cache.
router.post('/query', async (req, res) => {
  const { question } = req.body || {};
  if (!question?.trim()) {
    return res.status(400).json({ error: 'question is required' });
  }
  const q = question.trim();

  try {
    const sources = await retrieve(q);
    const answerText = await answer(q, sources);

    const topSimilarity = sources.length > 0 ? sources[0].similarity : 0;
    const confidence = Math.round(Math.max(0, topSimilarity) * 100);

    const citations = sources.map((s) => ({
      chunkId: s.chunkId,
      conversationTitle: s.conversationTitle,
      snippet: s.content.length > 240 ? s.content.slice(0, 240) + '…' : s.content,
      similarity: Math.round(s.similarity * 100) / 100,
    }));

    persistQuery(q, answerText, topSimilarity, sources).catch((err) =>
      console.error('[query] failed to persist query:', err.message)
    );

    res.json({ answer: answerText, confidence, mode: 'live', citations });
  } catch (err) {
    console.error('[query] live path failed, using offline fallback:', err.message);
    const cached = getCachedAnswer(q);
    res.json({
      answer: cached.answer,
      confidence: cached.confidence,
      mode: 'offline',
      citations: cached.citations,
    });
  }
});

// Persist one queries row + one messages row per cited chunk.
async function persistQuery(question, answerText, topSimilarity, sources) {
  const {
    rows: [queryRow],
  } = await pool.query(
    `INSERT INTO queries (question, answer, top_similarity) VALUES ($1, $2, $3) RETURNING id`,
    [question, answerText, topSimilarity]
  );
  for (let rank = 0; rank < sources.length; rank++) {
    await pool.query(
      `INSERT INTO messages (query_id, chunk_id, similarity, rank) VALUES ($1, $2, $3, $4)`,
      [queryRow.id, sources[rank].chunkId, sources[rank].similarity, rank + 1]
    );
  }
}

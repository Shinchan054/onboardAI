import { pool } from './db.js';
import { chunkTranscript } from './chunker.js';
import { embed, toVectorLiteral } from './embeddings.js';

/**
 * Ingest a conversation transcript:
 * insert conversation (processing) → chunk → embed → insert chunks → status ready.
 * Returns { id, chunkCount }.
 * On failure, marks the conversation status 'failed' and rethrows (loudly).
 */
export async function ingestConversation(title, rawText) {
  const {
    rows: [conversation],
  } = await pool.query(
    `INSERT INTO conversations (title, raw_text, status)
     VALUES ($1, $2, 'processing') RETURNING id`,
    [title, rawText]
  );
  const conversationId = conversation.id;

  try {
    const chunks = chunkTranscript(rawText);
    if (chunks.length === 0) {
      throw new Error('Transcript produced no chunks (empty input?)');
    }

    const embeddings = await embed(
      chunks.map((c) => c.content),
      'document'
    );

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
      await client.query(
        `UPDATE conversations SET status = 'ready' WHERE id = $1`,
        [conversationId]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { id: conversationId, chunkCount: chunks.length };
  } catch (err) {
    await pool
      .query(`UPDATE conversations SET status = 'failed' WHERE id = $1`, [conversationId])
      .catch(() => {});
    console.error(`[ingest] failed for conversation ${conversationId}:`, err.message);
    throw err;
  }
}

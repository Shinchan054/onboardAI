import { pool } from './db.js';
import { embed, toVectorLiteral } from './embeddings.js';

const TOP_K = 4;

/**
 * Embed the question and run a pgvector cosine search over chunks.
 * Returns [{ chunkId, content, conversationId, conversationTitle, similarity }]
 * ordered by similarity desc. Throws EmbeddingError on embedding failure.
 */
export async function retrieve(question) {
  const [queryVector] = await embed([question], 'query');

  const { rows } = await pool.query(
    `SELECT c.id, c.content, c.conversation_id, conv.title,
            1 - (c.embedding <=> $1::vector) AS similarity
     FROM chunks c JOIN conversations conv ON conv.id = c.conversation_id
     ORDER BY c.embedding <=> $1::vector
     LIMIT $2`,
    [toVectorLiteral(queryVector), TOP_K]
  );

  return rows.map((row) => ({
    chunkId: row.id,
    content: row.content,
    conversationId: row.conversation_id,
    conversationTitle: row.title,
    similarity: row.similarity,
  }));
}

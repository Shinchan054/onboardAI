import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';
import { pool } from '../src/db.js';
import { ingestConversation } from '../src/ingest.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SEED_DIR = join(__dirname, '..', 'seed');

const TITLES = {
  'deployments.txt': 'How deployments work (Maya & Tom)',
  'new-api-endpoint.txt': 'Adding a new API endpoint (Priya & Sam)',
  'new-joiner-setup.txt': 'New joiner access & setup (Dana & Alex)',
  'incident-process.txt': 'Incident response process (Ravi & Jess)',
};

async function seed() {
  console.log('[seed] resetting tables…');
  // conversations cascade-deletes chunks; queries cascade-deletes messages.
  await pool.query('DELETE FROM queries');
  await pool.query('DELETE FROM conversations');

  const files = readdirSync(SEED_DIR).filter((f) => f.endsWith('.txt'));
  for (const file of files) {
    const rawText = readFileSync(join(SEED_DIR, file), 'utf8');
    const title = TITLES[file] || basename(file, '.txt');
    const { id, chunkCount } = await ingestConversation(title, rawText);
    console.log(`[seed] ${title} → ${chunkCount} chunk(s) (${id})`);
  }

  console.log('[seed] creating vector index…');
  await pool.query(
    `CREATE INDEX IF NOT EXISTS chunks_embedding_idx
     ON chunks USING hnsw (embedding vector_cosine_ops)`
  );
  console.log('[seed] done');
}

seed()
  .catch((err) => {
    console.error('[seed] FAILED:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

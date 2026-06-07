import { pool } from '../src/db.js';
import { ingestConversation } from '../src/ingest.js';

const SAMPLE_TITLE = 'Deploy pipeline walkthrough (sample)';
const SAMPLE_TRANSCRIPT = `
Alice: Hey, welcome aboard! Quick rundown of how we deploy. Everything goes through GitHub Actions.
Bob: Thanks! So no manual deploys at all?
Alice: Right. You merge to main, the CI pipeline runs tests and builds a Docker image, then it pushes to our registry.
Bob: And how does it get to production?
Alice: ArgoCD watches the registry. Staging deploys automatically on every merge. Production needs a manual approval in the #deploys Slack channel — just click the approve button on the bot message.
Bob: Who can approve production deploys?
Alice: Anyone on the platform team, plus the on-call engineer. The rotation is in PagerDuty.
Bob: What if a deploy goes bad?
Alice: Rollbacks are one click in ArgoCD — select the previous revision and sync. If it's a database migration that broke, ping #platform immediately, don't try to roll that back yourself.
Bob: Got it. How long does the whole pipeline take?
Alice: About eight minutes from merge to staging. Production is instant once approved.
`;

async function main() {
  console.log('[ingest:test] ingesting sample transcript…');
  const { id, chunkCount } = await ingestConversation(SAMPLE_TITLE, SAMPLE_TRANSCRIPT);
  console.log(`[ingest:test] conversation ${id} → ${chunkCount} chunk(s)`);

  const { rows } = await pool.query(
    `SELECT content, speaker, (embedding IS NOT NULL) AS has_embedding,
            vector_dims(embedding) AS dims
     FROM chunks WHERE conversation_id = $1 ORDER BY created_at LIMIT 1`,
    [id]
  );
  const first = rows[0];
  console.log(`[ingest:test] first chunk speaker=${first.speaker ?? 'mixed'} embedding=${first.has_embedding} dims=${first.dims}`);
  console.log('[ingest:test] first chunk text:\n---\n' + first.content + '\n---');

  const { rows: [conv] } = await pool.query(
    `SELECT status FROM conversations WHERE id = $1`, [id]
  );
  console.log(`[ingest:test] conversation status: ${conv.status}`);
}

main()
  .catch((err) => {
    console.error('[ingest:test] FAILED:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

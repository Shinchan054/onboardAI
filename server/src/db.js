import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgres://postgres:postgres@localhost:5434/onboarding_copilot',
});

pool.on('error', (err) => {
  console.error('[db] idle client error:', err.message);
});

export async function query(text, params) {
  return pool.query(text, params);
}

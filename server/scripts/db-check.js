import { pool } from '../src/db.js';

const TABLES = ['conversations', 'chunks', 'queries', 'messages'];

async function check() {
  for (const table of TABLES) {
    const { rows } = await pool.query(`SELECT count(*)::int AS n FROM ${table}`);
    console.log(`${table.padEnd(15)} ${rows[0].n} rows`);
  }
}

check()
  .catch((err) => {
    console.error('[db:check] failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

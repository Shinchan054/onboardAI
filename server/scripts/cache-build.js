// Runs the canonical demo questions through the live query pipeline and
// stores the answers in data/cached-answers.json for the offline fallback.

import { retrieve } from '../src/retrieve.js';
import { answer } from '../src/answer.js';
import { normalizeQuestion, saveCache } from '../src/cache.js';
import { pool } from '../src/db.js';

export const DEMO_QUESTIONS = [
  'How do deployments work?',
  'How do I add a new API endpoint?',
  'What access do I need to request as a new joiner?',
  'What should I do when a deploy breaks production?',
  'How does the incident process work?',
];

async function build() {
  const map = {};
  for (const question of DEMO_QUESTIONS) {
    console.log(`[cache:build] "${question}"`);
    const sources = await retrieve(question);
    const answerText = await answer(question, sources);
    const topSimilarity = sources.length > 0 ? sources[0].similarity : 0;
    map[normalizeQuestion(question)] = {
      question,
      answer: answerText,
      confidence: Math.round(Math.max(0, topSimilarity) * 100),
      citations: sources.map((s) => ({
        chunkId: s.chunkId,
        conversationTitle: s.conversationTitle,
        snippet: s.content.length > 240 ? s.content.slice(0, 240) + '…' : s.content,
        similarity: Math.round(s.similarity * 100) / 100,
      })),
    };
  }
  saveCache(map);
  console.log(`[cache:build] wrote ${Object.keys(map).length} cached answers`);
}

build()
  .catch((err) => {
    console.error('[cache:build] FAILED:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

// Offline fallback cache: normalized question -> previously generated answer.
// Populated by `npm run cache:build` (section 4) into data/cached-answers.json.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const CACHE_FILE = join(__dirname, '..', 'data', 'cached-answers.json');

let cachedAnswers = {};
try {
  cachedAnswers = JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
  console.log(`[cache] loaded ${Object.keys(cachedAnswers).length} cached answer(s)`);
} catch {
  console.log('[cache] no cached answers file yet (run npm run cache:build)');
}

export function normalizeQuestion(question) {
  return question.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
}

const PLACEHOLDER_ANSWER =
  "I can't reach the knowledge base right now, and this question isn't in my offline cache. " +
  'In the live system, your question would be routed to a team expert who can help. Please try again shortly.';

/**
 * Look up an offline answer for a question.
 * Returns { answer, confidence, citations } — never null, so the query
 * endpoint can always respond with status 200.
 */
export function getCachedAnswer(question) {
  const cached = cachedAnswers[normalizeQuestion(question)];
  if (cached) {
    return { answer: cached.answer, confidence: cached.confidence, citations: cached.citations || [] };
  }
  return { answer: PLACEHOLDER_ANSWER, confidence: 0, citations: [] };
}

/** Persist a full cache map (used by cache:build). */
export function saveCache(map) {
  mkdirSync(dirname(CACHE_FILE), { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(map, null, 2));
  cachedAnswers = map;
}

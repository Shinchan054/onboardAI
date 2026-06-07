// Voyage AI embeddings (the provider recommended by Anthropic's official docs —
// Anthropic does not offer a native embedding API).
// Endpoint + model confirmed from platform.claude.com/docs/en/build-with-claude/embeddings.

const VOYAGE_URL = 'https://api.voyageai.com/v1/embeddings';
export const EMBED_MODEL = 'voyage-4-lite';
export const EMBED_DIM = 1024;

/** Typed error so callers can detect embedding failures and trigger fallbacks. */
export class EmbeddingError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'EmbeddingError';
    this.code = 'EMBEDDINGS_FAILED';
    this.cause = cause;
  }
}

/**
 * Embed an array of texts. `inputType` should be "document" for ingested
 * chunks and "query" for questions (improves retrieval quality per Voyage docs).
 * Returns number[][] (one 1024-dim vector per input text).
 * Throws EmbeddingError on any failure.
 */
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 529]);
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 22_000; // free-tier Voyage limit is 3 requests/minute

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function embed(texts, inputType = 'document') {
  const apiKey = process.env.VOYAGE_API_KEY;
  if (!apiKey) {
    throw new EmbeddingError('VOYAGE_API_KEY is not set');
  }

  try {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(VOYAGE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          input: texts,
          model: EMBED_MODEL,
          input_type: inputType,
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (res.ok) {
        const json = await res.json();
        // Order is guaranteed by index, but sort defensively.
        return json.data
          .sort((a, b) => a.index - b.index)
          .map((d) => d.embedding);
      }

      if (RETRYABLE_STATUS.has(res.status) && attempt < MAX_RETRIES) {
        const retryAfter = Number(res.headers.get('retry-after')) * 1000 || RETRY_DELAY_MS;
        console.warn(
          `[embeddings] Voyage API ${res.status}, retrying in ${Math.round(retryAfter / 1000)}s (attempt ${attempt + 1}/${MAX_RETRIES})`
        );
        await sleep(retryAfter);
        continue;
      }

      const body = await res.text().catch(() => '');
      throw new Error(`Voyage API ${res.status}: ${body.slice(0, 300)}`);
    }
  } catch (err) {
    throw new EmbeddingError(`Embedding call failed: ${err.message}`, err);
  }
}

/** Format a JS number[] as a pgvector literal, e.g. "[0.1,0.2,...]". */
export function toVectorLiteral(vec) {
  return `[${vec.join(',')}]`;
}

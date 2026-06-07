import Anthropic from '@anthropic-ai/sdk';

// Model ID confirmed from platform.claude.com/docs/en/about-claude/models/overview.
// Override with ANSWER_MODEL (e.g. claude-sonnet-4-6 for lower latency).
const ANSWER_MODEL = process.env.ANSWER_MODEL || 'claude-opus-4-8';

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

/** Typed error so the query route can detect answer failures and fall back. */
export class AnswerError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'AnswerError';
    this.code = 'ANSWER_FAILED';
    this.cause = cause;
  }
}

const SYSTEM_PROMPT = `You are an onboarding assistant for new engineers at this company.
Answer questions using ONLY the information in the provided sources — never your general knowledge.

Rules:
- If the sources contain the answer, give a clear, concise answer (2-5 sentences) and cite which source(s) you used, e.g. "(Source 1)".
- If the sources do NOT contain the answer, say exactly that the information isn't available in the knowledge base yet and that the question would be routed to a team expert. Do not guess or invent details.
- Be direct and practical — the reader is a new engineer trying to get something done.`;

/**
 * Build a grounded prompt from retrieved chunks + the question, call Claude,
 * and return the answer text. Throws AnswerError on any failure.
 */
export async function answer(question, sources) {
  const sourceBlocks = sources
    .map(
      (s, i) =>
        `<source index="${i + 1}" conversation="${s.conversationTitle}">\n${s.content}\n</source>`
    )
    .join('\n\n');

  const userMessage = `Sources from the company knowledge base:

${sourceBlocks}

Question: ${question}`;

  try {
    const response = await client.messages.create(
      {
        model: ANSWER_MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userMessage }],
      },
      { timeout: 60_000 }
    );

    const text = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();

    if (!text) throw new Error('Claude returned an empty answer');
    return text;
  } catch (err) {
    throw new AnswerError(`Answer call failed: ${err.message}`, err);
  }
}

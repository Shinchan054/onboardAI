// Transcript chunker: splits on speaker turns / blank lines, then packs turns
// into chunks of ~300–500 tokens with a one-turn overlap between chunks.

const TARGET_TOKENS = 400;
const MAX_TOKENS = 500;

// Rough heuristic: ~4 characters per token for English text.
function estimateTokens(text) {
  return Math.ceil(text.length / 4);
}

// Matches lines like "Alice: hey there" or "[10:32] Priya Sharma: deploy is done".
const SPEAKER_RE = /^\s*(?:\[[^\]]*\]\s*)?([A-Z][\w.'-]*(?:\s[A-Z][\w.'-]*){0,3})\s*:\s+(.*)$/;

/**
 * Split a raw transcript into speaker turns.
 * A turn is { speaker: string|null, text: string }.
 */
export function splitIntoTurns(rawText) {
  const turns = [];
  let current = null;

  for (const line of rawText.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) {
      // Blank line ends the current turn.
      if (current) turns.push(current);
      current = null;
      continue;
    }
    const match = trimmed.match(SPEAKER_RE);
    if (match) {
      if (current) turns.push(current);
      current = { speaker: match[1], text: trimmed };
    } else if (current) {
      current.text += '\n' + trimmed;
    } else {
      current = { speaker: null, text: trimmed };
    }
  }
  if (current) turns.push(current);
  return turns;
}

/**
 * Pack turns into chunks of roughly TARGET_TOKENS, hard-capped near MAX_TOKENS,
 * with a one-turn overlap so context isn't lost at boundaries.
 * Returns [{ content, speaker }].
 */
export function chunkTranscript(rawText) {
  const turns = splitIntoTurns(rawText);
  if (turns.length === 0) return [];

  const chunks = [];
  let buffer = [];
  let bufferTokens = 0;

  const flush = () => {
    if (buffer.length === 0) return;
    const speakers = new Set(buffer.map((t) => t.speaker).filter(Boolean));
    chunks.push({
      content: buffer.map((t) => t.text).join('\n'),
      speaker: speakers.size === 1 ? [...speakers][0] : null,
    });
  };

  for (const turn of turns) {
    const turnTokens = estimateTokens(turn.text);

    // A single oversized turn gets split on sentence-ish boundaries.
    if (turnTokens > MAX_TOKENS) {
      flush();
      buffer = [];
      bufferTokens = 0;
      for (const piece of splitLongText(turn.text)) {
        chunks.push({ content: piece, speaker: turn.speaker });
      }
      continue;
    }

    if (bufferTokens + turnTokens > TARGET_TOKENS && buffer.length > 0) {
      flush();
      // One-turn overlap: start next chunk with the last turn of the previous one.
      const overlap = buffer[buffer.length - 1];
      buffer = [overlap, turn];
      bufferTokens = estimateTokens(overlap.text) + turnTokens;
    } else {
      buffer.push(turn);
      bufferTokens += turnTokens;
    }
  }
  flush();
  return chunks;
}

function splitLongText(text) {
  const maxChars = MAX_TOKENS * 4;
  const sentences = text.split(/(?<=[.!?])\s+/);
  const pieces = [];
  let buf = '';
  for (const sentence of sentences) {
    if (buf.length + sentence.length > maxChars && buf) {
      pieces.push(buf.trim());
      buf = '';
    }
    buf += sentence + ' ';
  }
  if (buf.trim()) pieces.push(buf.trim());
  return pieces;
}

-- Onboarding Copilot schema
-- Embedding dimension: 1024 (voyage-4-lite default — see README / build notes)

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS conversations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL,
  raw_text    TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'processing',
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chunks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  content         TEXT NOT NULL,
  embedding       vector(1024),
  speaker         TEXT,
  confidence      REAL NOT NULL DEFAULT 1.0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS queries (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question       TEXT NOT NULL,
  answer         TEXT,
  top_similarity REAL,
  asked_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id   UUID NOT NULL REFERENCES queries(id) ON DELETE CASCADE,
  chunk_id   UUID NOT NULL REFERENCES chunks(id) ON DELETE CASCADE,
  similarity REAL NOT NULL,
  rank       INT  NOT NULL
);

-- NOTE: the HNSW vector index on chunks.embedding is created AFTER seeding
-- (section 4) by scripts/build-index.js, not here.

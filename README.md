# Onboarding Assistant — Hackathon Prototype

AI onboarding assistant: new engineers ask questions in a chat UI and get answers grounded
**only** in ingested company knowledge (conversation transcripts), with citations and a
confidence indicator. RAG over Postgres + pgvector; answers by Claude.

## Architecture

Monolith-modular: one repo, two folders.

```
/server   Node.js + Express (ES modules) — API, ingestion, retrieval, answering
/client   React (Vite) — ingestion screen + chat screen
```

## Prerequisites

- Node.js ≥ 20
- Docker (for PostgreSQL + pgvector)

## Setup

1. **Database** — run the pgvector Postgres container:

   ```bash
   docker run -d --name onboarding-copilot-db \
     -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres \
     -e POSTGRES_DB=onboarding_copilot \
     -p 5434:5432 --restart unless-stopped \
     pgvector/pgvector:pg17
   ```

   (If already created: `docker start onboarding-copilot-db`.)

2. **Environment** — copy `.env.example` to `server/.env` and fill in your API keys.

3. **Install dependencies:**

   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

## Run (development)

One command from the repo root (starts server on :3001 + client on :5173):

```bash
npm install        # root dev deps (concurrently), first time only
npm run dev
```

Or in two terminals: `cd server && npm run dev` and `cd client && npm run dev`.

## Demo preparation

```bash
npm run db:migrate   # apply schema
npm run seed         # ingest seed transcripts + build vector index (needs API keys)
npm run cache:build  # populate offline fallback answers (needs API keys)
```

See `DEMO.md` for the full click-by-click demo script.

Open http://localhost:5173 — the page shows the server health status.

## Health check

```bash
curl http://localhost:3001/api/health
# -> { "status": "ok" }
```

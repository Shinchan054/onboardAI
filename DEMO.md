# DEMO.md — Click-by-Click Demo Script

## Pre-demo checklist (run the morning of)

```bash
# 1. Database container up
docker start onboarding-copilot-db

# 2. Fresh, predictable state
npm run db:migrate
npm run seed          # ingests 4 seed transcripts + builds the vector index
npm run cache:build   # populates the offline fallback with real answers

# 3. Start both apps (one command, from repo root)
npm run dev
```

Open **http://localhost:5173** in a maximized browser window. Zoom to 110–125%
if the projector is far from the audience.

**Rehearse the offline toggle**: know how to disable Wi-Fi quickly (or rename
`VOYAGE_API_KEY` in `server/.env` and let the watcher restart).

---

## The script (~5 minutes)

### Beat 1 — Frame it (30s)
> "New engineers burn their first weeks asking the same questions. This assistant
> answers them instantly — grounded ONLY in the team's own conversations, with
> sources and a confidence score. Nothing is fine-tuned; knowledge lives in a
> database and is retrieved fresh per question."

### Beat 2 — Ask a seeded question (1 min)
1. You are on the **Ask** tab.
2. Type: **How do deployments work?** → Ask.
3. Point out: the grounded answer, the green **confidence bar**, then click
   **▸ Sources** — show the real transcript snippet and similarity %.

### Beat 3 — Teach it something live (1.5 min)
1. Switch to **Add knowledge**.
2. Title: `WiFi guest network` . Transcript (type or paste):
   ```
   Sam: What's the guest wifi password for visitors?
   Dana: Network is ACME-Guest, password is sunflower42. It rotates monthly.
   Sam: Where do I find the new one when it rotates?
   Dana: Pinned message in #it-helpdesk, always.
   ```
3. Narrate the **processing → ready** indicator and the chunk count.
4. Switch back to **Ask**. Type: **What's the guest wifi password?**
5. The assistant answers from the transcript you just pasted — 30 seconds from
   tribal knowledge to searchable answer.

### Beat 4 — Show it doesn't hallucinate (45s)
1. Ask: **What's our policy on quantum computing patents?**
2. The assistant says the information isn't available yet and would be routed to
   an expert. Low/zero confidence.
> "When it doesn't know, it says so — and tells you who to ask."

### Beat 5 — Kill the network (45s)
1. Disable Wi-Fi (or break the API key).
2. Ask: **How do I add a new API endpoint?** (canonical cached question).
3. The answer still renders, with a subtle **offline demo mode** tag.
> "Every AI call has a graceful fallback — a live demo should never die on stage."

---

## Canonical questions (cached for offline mode)

1. How do deployments work?
2. How do I add a new API endpoint?
3. What access do I need to request as a new joiner?
4. What should I do when a deploy breaks production?
5. How does the incident process work?

(Offline answers match these after normalization — punctuation/case don't matter.)

## Known constraint: Voyage free-tier rate limit

Without a payment method on the Voyage account, embedding calls are limited to
**3 requests/minute**. The server retries automatically (~22s wait), so nothing
fails — but a question asked right after another may take ~25s to answer.
For a smooth stage demo either:
- add a payment method at dashboard.voyageai.com (standard limits), or
- pace questions ≥20s apart and narrate while waiting.

## If something goes wrong

| Symptom | Fix |
|---|---|
| Health shows unreachable | `docker start onboarding-copilot-db`, restart `npm run dev` |
| Query returns offline unexpectedly | Check `server/.env` keys; check server terminal for the failing call |
| Ingestion stuck on processing | Check server terminal — embedding call failed; conversation will be marked `failed` |
| Polling shows failed | Re-submit after checking keys; seeded data is unaffected |

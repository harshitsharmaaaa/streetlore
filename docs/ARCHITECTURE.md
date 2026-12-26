# Architecture

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind v4 · Drizzle ORM + better-sqlite3 · zod · sarvamai SDK helpers (custom fetch wrapper).

## Data flow
```
Audio upload (multipart)
  → POST /api/stories  (validate, store file in data/audio/, insert story+recording+consent+processing_jobs row)
  → durable worker (src/lib/worker.ts, started via instrumentation.ts or `pnpm worker`)
      → claims pending job atomically, polls every 2s
      → stale-job recovery (>10min running → requeue, max 4 attempts)
      → processStory() with per-stage idempotency:
          → Saaras v4 batch STT (diarization, segment timestamps, keyterms) — skipped if segments exist
          → transcript_segments rows
          → Sarvam 105B structured extraction (zod-validated JSON schema) — skipped if completed extraction exists
          → entities + entity_relations + story_locations
          → Mayura v1 / Sarvam-Translate v1 → translations — skipped if translations exist
          → EmbeddingGemma-2 → embeddings (768-dim) — skipped if embeddings exist
          → status = pending_review
```

## Retrieval
- `semanticSearch`: cosine over stored embeddings + keyword fallback
- `askPlace`: grounded generation with `[story_id#segment_index]` citations, validated by zod schema, persisted to `answers`
- `storiesNearLocation`: geospatial + filters

## Key tables
contributors, locations, stories, recordings, transcript_segments, extractions, entities, entity_relations, story_locations, translations, embeddings, processing_jobs, consents, answers, interview_prompts, share_collections, share_collection_stories

## Sarvam surfaces
Saaras v4 (STT batch+diarization) · Sarvam 105B (extraction, grounded QA, prompt generation) · Mayura v1 + Sarvam-Translate v1 · Bulbul v4-flash (TTS) · EmbeddingGemma-2 (embeddings)

## Worker
`src/lib/worker.ts` — SQLite-backed durable queue on `processing_jobs`. Atomic claim (`UPDATE ... WHERE status='pending'`), 2s poll, stale recovery after 10min, max 4 attempts with requeue. Starts automatically inside the Next.js server via `src/instrumentation.ts`; can also run standalone via `pnpm worker`.

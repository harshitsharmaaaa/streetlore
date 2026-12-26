# Architecture

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind v4 · Drizzle ORM + better-sqlite3 · zod · sarvamai SDK helpers (custom fetch wrapper).

## Data flow
```
Audio upload (multipart)
  → POST /api/stories  (validate, store file in data/audio/, insert story+recording+consent)
  → after(): processStory()
      → Saaras v4 batch STT (diarization, segment timestamps, keyterms)
      → transcript_segments rows
      → Sarvam 105B structured extraction (zod-validated JSON schema)
      → entities + entity_relations + story_locations
      → Mayura v1 / Sarvam-Translate v1 → translations (en-IN, hi-IN, ta-IN)
      → EmbeddingGemma-2 → embeddings (768-dim) for semantic search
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

## Known limitation
`after()`-triggered processing isn't crash-safe; `processing_jobs` table exists but no background consumer yet.

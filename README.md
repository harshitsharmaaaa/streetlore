# StreetLore

**A living memory layer for cities.** StreetLore turns multilingual oral-history recordings into searchable, evidence-backed memories tied to real places — so a visitor can stand on a street and ask what it was like decades ago, then hear the person who remembers.

Built for the Sarvam AI Year-End Hackathon (Dec 25–30, 2026).

## What it does

- **Capture** — record or upload an oral history in the speaker's language, with consent, contributor, date, and place (existing location or a dropped GPS pin).
- **Understand** — Sarvam Saaras v4 transcribes the audio; Sarvam 105B extracts people, places, businesses, events, time periods, objects, relationships and key quotes, each linked to transcript segment indexes; Mayura/Sarvam-Translate produces title/summary/transcript translations; EmbeddingGemma-2 indexes chunks for retrieval.
- **Explore** — memories appear as pins on a Memory Map. **Ask This Place** answers questions using only cited evidence segments (story id + segment index + timestamp), keeps contradictory accounts visible, and stores every answer with its citations. Semantic search finds stories across languages.
- **Review** — stories are private by default, go through `pending_review`, and publish only after contributor review. Family shares use unguessable share tokens (`?key=`).

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · SQLite via `node:sqlite` + Drizzle ORM · Sarvam AI APIs (Saaras v4, Sarvam 105B, Mayura v1, Sarvam-Translate v1, Bulbul v3/v4-flash, EmbeddingGemma-2) · ffmpeg for browser-incompatible audio.

## Quick start

```bash
pnpm install
cp .env.example .env.local   # add SARVAM_API_KEY
pnpm db:migrate              # creates data/streetlore.db
pnpm db:seed                 # optional: synthetic demo data (clearly labeled)
pnpm dev                     # http://localhost:3000
```

`pnpm db:seed` generates a small Connaught Place (New Delhi) pilot: 8 synthetic stories across 8 locations in English, Hindi and Tamil, with real Sarvam transcription-free seeding (structured transcripts → extraction → translation → embeddings → Bulbul narration audio). Every seeded story is flagged `isSynthetic`.

### Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js app |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm db:migrate` | apply SQLite schema |
| `pnpm db:seed` | load synthetic demo data |
| `pnpm smoke:sarvam` | verify chat, translate, embed, TTS against the live API |
| `pnpm test` | vitest unit tests |
| `pnpm db:generate` | drizzle-kit schema diff (schema is hand-managed in `src/lib/schema.ts`) |

## API surface

- `GET/POST /api/stories` — list published stories / create a story (multipart: audio + metadata + consent)
- `GET/PATCH/DELETE /api/stories/[id]` — story bundle / review updates / delete
- `GET /api/audio/[recordingId]` — stream original audio (share-token aware)
- `GET/POST /api/locations`, `GET /api/locations/[id]`, `POST /api/locations/[id]/ask` — places and Ask This Place
- `GET /api/search?q=` — semantic + keyword search
- `GET /api/health` — liveness

## Privacy & provenance model

- Stories are `private` by default; `family` shares require the share token; only `published` stories appear publicly.
- Consent rows are written before processing (`informed_recording_consent`, `publication_permission`).
- AI summaries are labeled unverified; answers cite `[story_id#segment_index]` evidence and original audio timestamps.
- Extraction failure marks the story `failed` rather than fabricating content; empty/weak evidence yields low-confidence answers.

## Pilot geography

Connaught Place, New Delhi — dense with layered oral history (markets, cinemas, offices, parks) and multilingual memory. The seed dataset covers Inner Circle, Palika Bazaar, Janpath, Barakhamba Road, Regal Cinema, National Museum, Baba Kharak Singh Marg and Jantar Mantar.

## Hackathon notes

- Track fit: **Call Family More** — intergenerational memory preservation and family sharing are core product features, not decoration.
- Sarvam surfaces used: Saaras v4 (STT batch + diarization), Sarvam 105B (structured extraction + grounded answers), Mayura v1 / Sarvam-Translate v1 (translation), Bulbul (narration TTS), EmbeddingGemma-2 (768-d semantic retrieval).
- Demo story: stand at Connaught Place → open Memory Map → pick Palika Bazaar → Ask This Place "what was the market like in the seventies?" → hear the original recording behind the cited answer.

## Known limits

- Single-node SQLite; fine for the hackathon pilot, not multi-user production.
- Ask This Place ranks evidence lexically before the LLM call; semantic reranking is a next step.
- STT uses Sarvam batch API (poll-based), so ingestion is asynchronous via `processing_jobs`.

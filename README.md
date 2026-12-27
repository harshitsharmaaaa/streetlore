# StreetLore

**A living memory layer for cities.** StreetLore turns multilingual oral-history recordings, AI interviews and historical documents into searchable, evidence-backed memories tied to real places — so a visitor can stand on a street and ask what it was like decades ago, then hear the person who remembers.

Built for the Sarvam AI Year-End Hackathon (Dec 25–30, 2026).

## What it does

- **Capture** — record or upload an oral history in the speaker's language, with consent, contributor, date, and place (existing location or a dropped GPS pin). Or talk to the **AI Oral Historian**: a conversational interviewer (Sarvam 105B) that asks one focused question at a time, tracks covered topics, and saves the finished interview into the normal review pipeline.
- **Understand** — Sarvam Saaras v4 transcribes audio (batch API, speaker diarization, timestamps); Sarvam 105B extracts people, places, businesses, events, time periods, objects, relationships and key quotes, each linked to transcript segments; Mayura/Sarvam-Translate produces translations; EmbeddingGemma-2 indexes chunks for retrieval; Bulbul narrates stories in the listener's language.
- **Review** — the **Oral History Studio**: timestamped transcript segments with click-to-seek audio, per-segment human correction (`corrected_text` — machine text is never overwritten), and .txt/.json export. Stories are private by default, go through `pending_review`, and publish only after review. Family shares use unguessable share tokens (`?key=`).
- **Explore** — memories appear as pins on a pan-India **Memory Map** (33 locations, 29 published stories across 15+ states, with photos). **Ask This Place** answers questions using hybrid semantic + lexical retrieval over EmbeddingGemma-2 chunks, cites `[story#segment]` evidence with timestamps, deep-links citations to the exact audio moment, surfaces **conflicting accounts** side-by-side instead of merging them, and stores every answer.
- **Archive** — the **Forgotten Archive**: upload letters, newspaper clippings, photos of documents or PDFs; Sarvam Vision DocAI Parse extracts structured markdown; parsed text is embedded and **suggest-matched to related oral memories**, with human approve/reject review on every link. Originals are preserved and served back.

## Stack

Next.js (App Router) · React 19 · TypeScript · Tailwind CSS v4 · SQLite (WAL) + Drizzle ORM · Sarvam AI APIs (Saaras v4 batch STT + diarization, Sarvam 105B chat/extraction/interviews, Mayura + Sarvam-Translate, Bulbul TTS, EmbeddingGemma-2 768-d embeddings, DocAI Parse) · Leaflet + Esri basemap · ffmpeg for browser-incompatible audio · Playwright e2e · Docker deployment.

## Quick start

```bash
pnpm install
cp .env.example .env.local   # add SARVAM_API_KEY
pnpm db:migrate              # creates data/streetlore.db
pnpm db:seed                 # optional: synthetic demo data (clearly labeled)
pnpm dev                     # http://localhost:3000
```

`pnpm db:seed` generates synthetic stories across 33 Indian locations (Mumbai, Delhi, Jaipur, Varanasi, Kolkata, Chennai, Bengaluru, Hyderabad, Pune, Ahmedabad, Lucknow, Amritsar, Goa, Kochi, Srinagar, Madurai and more) with real Sarvam translation, embeddings and Bulbul narration. Every seeded story is flagged `isSynthetic` — they are demo memories, not real interviews.

### Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js app |
| `pnpm typecheck` / `pnpm lint` / `pnpm test` | checks |
| `pnpm db:migrate` / `pnpm db:seed` / `pnpm db:prompts` | DB setup and seed data |
| `pnpm smoke:sarvam` | verify chat, translate, embed, TTS against the live API |
| `pnpm exec playwright test` | e2e suite (16 tests incl. live interviewer turn) |

## API surface

- `GET/POST /api/stories`, `GET/PATCH/DELETE /api/stories/[id]` — stories, review, delete
- `PATCH /api/stories/[id]/segments` — human transcript correction (pre-publish only)
- `GET /api/audio/[recordingId]` — stream original audio (share-token aware)
- `GET/POST /api/locations`, `GET /api/locations/[id]`, `POST /api/locations/[id]/ask` — places and Ask This Place (returns citations + conflicting accounts)
- `GET /api/search?q=` — semantic + keyword search
- `POST/GET /api/interviews`, `GET /api/interviews/[id]` — AI oral historian sessions
- `GET/POST /api/archive`, `GET/PATCH /api/archive/[id]`, `GET /api/archive/[id]/file` — Forgotten Archive (upload, DocAI parse polling, link review)
- `GET /api/health` — liveness (checks `DATA_DIR` writability)

## Privacy & provenance model

- Stories are `private` by default; `family` shares require the share token; only `published` stories appear publicly.
- Consent rows are written before processing; the AI interviewer never publishes — finished interviews enter `pending_review`.
- AI summaries are labeled unverified; answers cite `[story#segment]` evidence with original audio timestamps and link straight to the audio.
- Transcript corrections never overwrite machine output; published transcripts are locked.
- Archive documents are `pending_review` until approved; document↔memory links are machine *suggestions* until a human approves them; AI-parsed text is labeled as unverified OCR.
- Extraction failure marks the story `failed` rather than fabricating content; empty/weak evidence yields low-confidence answers or abstention.

## Deployment

See `docs/DEPLOYMENT.md`. Key points: set `DATA_DIR` to a writable path (Netlify functions cannot write to the bundled `./data` — use `/tmp/...` for ephemeral demos or a container host for persistence) and `SARVAM_API_KEY`. The Docker image bundles a checkpointed seed database.

## Hackathon notes

- Track fit: **Open Initiative** — Sarvam surfaces used end-to-end: Saaras v4 (STT + diarization), Sarvam 105B (extraction, grounded QA, oral historian), Mayura + Sarvam-Translate, Bulbul (narration + answer read-aloud), EmbeddingGemma-2 (768-d hybrid retrieval), DocAI Parse (Vision document intelligence).
- Demo story: open the Memory Map → pick a pan-India location → Ask This Place in Hindi → click a citation and hear the original recording at that timestamp → open the Forgotten Archive and approve a document↔memory link → run the AI Oral Historian at `/interview/[location]`.
- Benchmarks and honest scorecards: `docs/ASK_EVAL.md`, `docs/FEATURE_EVALUATION.md`, `docs/FEATURE_ARCHITECTURE.md`.

## Known limits

- Single-node SQLite; fine for the hackathon pilot, not multi-user production.
- Archive parse-status advances lazily on document GET (no dedicated worker for DocAI jobs yet); page refreshes do not duplicate Sarvam polls.
- Transcript corrections update retrieval text immediately but stored embeddings refresh on the next indexing run.
- Voice Agents (Samvaad) channel is not integrated — it requires account-level agent provisioning; the text interviewer covers the same state machine.
- Ask This Place has a labelled eval set (`docs/ASK_EVAL.md`) but aggregate benchmark scores are still being collected.

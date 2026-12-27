# Feature Architecture — as implemented

## AI Oral Historian (v1, text mode)
- `interview_sessions` / `interview_messages` tables (SQLite, WAL).
- `POST /api/interviews` (start/answer/finish), `GET /api/interviews/[id]`.
- `src/lib/interviewer.ts`: loads location + published memories + prior
  topics, calls sarvam-105b with oral-historian system prompt, parses
  structured {question, done, topics, summary} JSON with retry.
- `AiInterviewer.tsx` on `/interview/[locationId]` alongside guided prompts.
- Finish → `finishInterview()` creates transcript_segments + pending_review
  story through the normal consent/review path. No fabricated audio.
- Voice channel: Sarvam Voice Agents needs console-provisioned agent —
  documented blocker; text mode delivers the same state machine.

## Forgotten Archive (v1)
- `archive_documents` table: original file, parsed_markdown, related_stories,
  parse_status, location_id, language, status pending_review→published.
- `src/lib/docai.ts`: submit parse job → poll → download ZIP → markdown
  (200k cap, images stripped).
- Routes: `/api/archive` (GET list + POST upload), `/api/archive/[id]`
  (lazy poll advance), `/api/archive/[id]/file` (stream original).
- `/archive` page + `ArchiveClient.tsx` (upload form, preview, parsed
  markdown viewer, related-memory chips).
- `linkDocumentToStories()`: embeds markdown (`title: none | text:` prefix),
  cosine vs stored story chunk embeddings, threshold 0.55, top 3.

## Oral History Studio (v1)
- `transcript_segments.corrected_text/corrected_at` (schema + guarded ALTER).
- `PATCH /api/stories/[id]/segments` — editable only while story is
  draft/private/pending_review; published transcripts locked.
- `TranscriptSegment.tsx`: per-segment Correct editor, "human-corrected"
  badge, original machine text preserved inline.
- Retrieval (`askPlace`) prefers correctedText for ranking, evidence text,
  and citation quotes. Embeddings are NOT re-indexed on correction
  (documented limitation — corrections made pre-publish still flow through
  extraction/indexing on the next pipeline run).

## Memory Intelligence
- Hybrid ranking: EmbeddingGemma-2 semantic score ×2 + lexical term overlap.
- Focused evidence: top-30 segments by term hits (80 when no query terms).
- Citations validated against real DB records; segment timestamps attached.

## Data model notes
- Single SQLite (better-sqlite3) + Drizzle; WAL mode; foreign keys on.
- All AI outputs land as pending_review — nothing auto-publishes.

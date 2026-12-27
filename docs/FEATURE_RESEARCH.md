# Feature Research & Prioritization

## Decision: what to build now

| Feature | Verdict | Rationale |
|---|---|---|
| **AI Oral Historian** | ✅ BUILD NOW | Core differentiator. Feasible text-mode today via sarvam-105b + persisted state; voice-agent channel documented as credential-gated upgrade. |
| **Memory Intelligence** | ✅ IMPROVE | Retrieval already solid (prefixes verified). Add hybrid lexical+semantic merge, citation validation, contradiction surfacing — incremental, high demo value. |
| **Forgotten Archive (DocAI Parse)** | ✅ BUILD CORE | REST job API verified. Upload → parse → markdown → archive record linked to location. Signature "document ↔ memory" linking is the product's unique hook. |
| **Oral History Studio** | 🔶 PARTIAL | Segment review/timestamps exist. Add segment-level edit + click-to-seek + export if time remains. |
| **Living Stories** | ✅ MOSTLY DONE | Translation + TTS narration + original audio coexist already. |
| Voice Agents (Samvaad) | ⏸ BLOCKED | Needs agent provisioning in Sarvam console (external credential). Text interviewer delivers same product value now. |
| Memory Graph / Time Travel | ⏸ DEFER | Mandate says only after core features stable. Entities/relations tables exist; visual graph is polish, not depth. |

## AI Oral Historian — design
- Persisted `interview_sessions` (location, language, status, transcript JSON, topics covered, summary).
- Interviewer = sarvam-105b with oral-historian system prompt: one question at a time, follow-ups, no repetition, extract names/dates/places, offer skip/finish, respond in storyteller's language.
- Structured reply {question, done, topics} with retry on malformed JSON.
- On completion → summary + optional "save as story" creating a pending_review story with transcript segments (no fabricated audio).

## Forgotten Archive — design
- `archive_documents` + `archive_sections` tables.
- Upload (image/PDF ≤ limits) → `POST /doc-ai/v1/job/parse` (language, output_format=md) → worker polls job → download ZIP → store markdown + page refs → link to location → appear as archival evidence on location page.
- Human review before publish (status pending_review → published via admin).

## Memory Intelligence — design
- Hybrid retrieval: semantic (existing embeddings) + FTS5 on transcript_segments (SQLite FTS5 available in better-sqlite3) merged by RRF.
- Citation validation: askPlace already validates IDs exist; extend to verify segment timestamps.
- Contradictions: surface multiple accounts per location (already partially via related memories).

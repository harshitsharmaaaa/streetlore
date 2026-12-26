# Quality Review — Review Cycle 4

## Reviewer A — Hackathon judge
- **Idea**: memorable and genuinely novel — "every street has a story" + evidence-cited oral history is not a chatbot wrapper. Sarvam is load-bearing (STT→extraction→translation→embeddings→TTS all live).
- **Demo strength**: interview mode + share links + Ask-with-citations is a strong 5-minute narrative.
- **Risk**: seeded data is synthetic (labeled); judges may want a live recording — capture flow supports it.

## Reviewer B — Principal engineer
- **Architecture**: clean Next.js 16 + Drizzle/SQLite, pipeline stages isolated, provenance-first schema.
- **Concerns**: `after()`-based processing is fine for demo but jobs can be lost on restart mid-flight; no retry queue consumer. Acceptable for hackathon; documented limitation.
- **Security**: key server-side only, `.env.local` gitignored, audio route path-constrained, share tokens unguessable.

## Reviewer C — Senior product designer
- **Identity**: editorial serif + paper palette is distinctive vs typical SaaS.
- **Gaps**: map markers are plain numbered dots (acceptable); no loading skeletons on story pages; audio player is functional but basic.
- **Mobile**: verified 390×844 — nav collapses to menu, layouts stack correctly.

## Scores (internal, honest)
| Category | Score | Note |
|---|---|---|
| Originality | 9 | Spatial oral history + citations is rare |
| Visual design | 7 | Good bones, could use more polish on story pages |
| Map experience | 8 | Real tiles now; markers functional, no clustering needed at this density |
| UX | 8 | Clear flows; interview mode is the standout |
| Functional completeness | 8 | All journeys verified; live-record path tested earlier |
| Sarvam integration | 9 | 6 products genuinely exercised |
| Backend reliability | 7 | `after()` jobs not crash-safe |
| Evidence & trust | 9 | Citations, timestamps, provenance panel, consent |
| Mobile | 8 | Responsive verified |
| Demo quality | 8 | Strong script; needs rehearsal |

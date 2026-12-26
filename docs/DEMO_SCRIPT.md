# Demo Script (~5 min)

1. **Cold open** — `/`: "Every street has a story. Now every story has a place." Point at the multilingual claim.
2. **Memory Map** (`/map`) — real Esri basemap, 7 pins across Connaught Place. Zoom/pan, click a pin → popup → "Open place".
3. **Place page** (`/locations/loc-inner-circle`) — memories grouped "Through time" (1950s→2020s), translations, Ask This Place.
4. **Ask This Place** — ask *"What was Connaught Place like in the eighties?"* → grounded answer citing `story-inner-1#1` with timestamp → press **Listen** (Bulbul TTS reads it aloud).
5. **Story page** — original audio plays, synced transcript, Hindi/Tamil translations, extracted entities, provenance panel, related memories.
6. **Interview mode** (`/interview/loc-inner-circle`) — "Interview someone here": 6 AI-generated questions, elder-friendly UI, record → lands in review queue.
7. **Family share** — on a story page hit "Share with family" → copy link → open `/share/<token>` (works on a second device — the Call Family More moment).
8. **Search** (`/search`) — semantic query across languages + language/decade filters.
9. **Admin** (`/admin`) — moderation queue: publish/private/delete.

## Sarvam products to name-drop
Saaras v4 STT (diarization+timestamps) · Sarvam 105B (extraction + grounded QA) · Mayura/Sarvam-Translate · Bulbul v4-flash TTS · EmbeddingGemma-2.

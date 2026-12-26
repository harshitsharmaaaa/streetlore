# StreetLore — Product Inventory

| Feature | Route | Components | Backend | Status | Priority |
|---|---|---|---|---|---|
| Landing page | `/` | page.tsx | — | Working | P0 |
| Memory map | `/map` | MapExplorer.tsx (Leaflet + Esri tiles) | `/api/locations` via SSR | Working (CARTO→Esri fix) | P0 |
| Place detail | `/locations/[id]` | page.tsx, AskBox | `/api/locations/[id]/ask`, `/prompts` | Working | P0 |
| Ask This Place | `/ask`, location aside | AskBox.tsx | `askPlace` in retrieval.ts → Sarvam 105B | Working, grounded+citations | P0 |
| Record a story | `/capture` | CaptureForm.tsx | POST `/api/stories` → pipeline | Working end-to-end | P0 |
| Story page | `/stories/[id]` | page.tsx, AudioPlayer, ReviewForm, ShareFamilyButton | GET/PATCH `/api/stories/[id]`, `/api/audio/[id]` | Working | P0 |
| Interview mode | `/interview/[locationId]` | InterviewClient.tsx | `/api/locations/[id]/prompts`, `/api/stories` | Working, prompts seeded | P1 |
| Search | `/search` | SearchClient.tsx | `/api/search` → EmbeddingGemma-2 | Working + lang/decade filters | P1 |
| Contributor profile | `/contributors/[id]` | page.tsx | queries.ts | Working | P1 |
| Family share | `/share/[token]` | page.tsx | `/api/collections` | Working | P1 |
| Moderation | `/admin` | ModerationClient.tsx | PATCH/DELETE `/api/stories/[id]` | Working | P1 |
| TTS answers | AskBox Listen | AskBox.tsx | POST `/api/tts` → Bulbul v4-flash | Working | P1 |
| Audio playback | story pages | AudioPlayer.tsx | `/api/audio/[recordingId]` | Working | P0 |
| PWA | all | manifest.ts, icon.svg | — | Working | P2 |

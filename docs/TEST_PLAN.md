# Test Plan

## Automated
- `pnpm test` — vitest unit tests (pipeline schema, retrieval helpers)
- `pnpm typecheck`, `pnpm lint`, `pnpm build`
- Playwright route sweep (see below) — run against `pnpm start` or `pnpm dev`

## Playwright sweep (executed)
Routes tested at 1440×900 and 390×844: `/`, `/map`, `/ask`, `/capture`, `/search`, `/stories/[id]`, `/locations/[id]`, `/interview/[id]`, `/contributors/[id]`, `/admin`, `/share/[token]`.
Result: all HTTP 200, zero console errors, map tiles+markers verified.

## Manual/API verifications performed
- POST `/api/stories` multipart upload → Saaras v4 → extraction → translation → embeddings → `pending_review` (verified earlier with real audio)
- POST `/api/locations/[id]/ask` → grounded answer with `[story#segment]` citations
- POST `/api/tts` → 102KB WAV from Bulbul v4-flash
- POST `/api/collections` + GET `/share/[token]` → family collection renders
- PATCH `/api/stories/[id]` publish/private/delete via `/admin`

## Not yet covered
- Microphone permission grant/deny in real browser (needs headed run)
- Video/trace artifacts (sweep was script-based; add `playwright.config.ts` for CI-style runs)

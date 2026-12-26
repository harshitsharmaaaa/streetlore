# Bug Fix Log

## 2026-12-26 — Map basemap P0
- **Symptom**: founder screenshot showed "API KEY REQUIRED" watermark on all map tiles.
- **Root cause**: CARTO Basemaps moved raster tiles behind an API key. The Voyager raster URL still resolves but serves watermarked/error tiles.
- **Fix**: replaced `basemaps.cartocdn.com/rastertiles/voyager` with Esri `World_Street_Map` tile service (no key required, free for non-commercial use with attribution). Updated attribution string and overlay credit.
- **Verified**: Playwright headless — 15 `.leaflet-tile-loaded` elements, all `server.arcgisonline.com` URLs, 7 markers, 0 console errors.

## Viewport/marker fixes (same change)
- Added `didInitialFit` ref so `fitBounds` runs once on load and again whenever filters change.
- Confirmed all 8 location coords are distinct and ~150m–2.5km apart — no marker stacking.

## Interview route 404
- Param mismatch `[locationId]` vs destructured `id` — fixed.

## Durable processing worker (Phase 2)
- **Problem**: `after()`-triggered `processStory` was lost on restart; `processing_jobs` table existed but nothing consumed it.
- **Fix**: `src/lib/worker.ts` polls `processing_jobs` every 2s, claims jobs atomically (`UPDATE ... WHERE status='pending'`), recovers stale `running` jobs after 10min, retries failures up to 4 attempts. Started via `src/instrumentation.ts` in the Next process; `pnpm worker` runs it standalone. `processStory` stages are now idempotent (skip transcript/extraction/translation/embedding when outputs already exist).
- **Verified**: inserted a pending job for an already-processed story → worker claimed it, skipped all completed stages, marked `completed` in ~3s with zero Sarvam calls.

## Script env loading
- `seed-prompts.ts` now calls `process.loadEnvFile?.(".env.local")` like other scripts.

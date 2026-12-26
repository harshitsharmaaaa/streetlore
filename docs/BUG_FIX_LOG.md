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

## Script env loading
- `seed-prompts.ts` now calls `process.loadEnvFile?.(".env.local")` like other scripts.

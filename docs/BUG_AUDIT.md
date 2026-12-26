# Bug Audit — Baseline (autonomous review cycle 1)

| # | Severity | Route | Symptom | Root cause | Status |
|---|---|---|---|---|---|
| 1 | P0 | /map | "API KEY REQUIRED" watermark on every tile | CARTO raster basemaps now require an API key; `basemaps.cartocdn.com/rastertiles/voyager` returns keyed tiles | FIXED — switched to Esri World Street Map (keyless, attribution-compliant) |
| 2 | P1 | /map | Viewport fixed at CP center; filtered sets didn't refit reliably | fitBounds only ran when filter reduced set | FIXED — initial fitBounds + refit on filter change |
| 3 | P2 | /interview/[locationId] | 404 on all interview pages | Route param named `[locationId]` but code destructured `id` | FIXED |
| 4 | P2 | seed-prompts | SARVAM_API_KEY missing in tsx scripts | `.env.local` not auto-loaded outside Next | FIXED — `process.loadEnvFile` |
| 5 | P3 | /api/audio/[id] | requestfailed noise in Playwright | Browser aborts media preload/range requests; endpoint returns 200 + full file | NOT A BUG |
| 6 | P3 | /map | Esri tile ERR_ABORTED entries | Leaflet cancels superseded tile requests during fitBounds zoom | NOT A BUG |

## Verified clean
- All 11 routes return 200 on desktop (1440×900) and mobile (390×844) viewports
- Zero console errors across the sweep
- Map: 15 tiles loaded, 7 markers, attribution visible
- Ask pipeline returns grounded answers with `[story#segment]` citations
- TTS endpoint returns valid WAV (102KB)
- Share collection create→view flow verified

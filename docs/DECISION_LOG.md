# Decision Log

- **pnpm over npm**: npm install OOM'd on this dep set; pnpm + `onlyBuiltDependencies` for esbuild/better-sqlite3.
- **`reasoningEffort: "none"`** on Sarvam 105B for extraction/ask: low/medium reasoning produced degenerate strict-schema JSON (empty titles, whitespace-padded truncation).
- **Leaflet over MapLibre**: MapLibre's web worker 404'd under Next bundling repeatedly; Leaflet+raster tiles is dependency-light and reliable.
- **Esri World Street Map tiles**: CARTO raster basemaps now require an API key ("API KEY REQUIRED" watermark). Esri tiles are keyless with attribution — chosen over OSM standard tiles for better cartography at demo zoom levels.
- **Share collections over per-story tokens for family**: lets a contributor bundle related memories into one link ("Family: <title>").
- **SQLite + Drizzle**: zero-infra for hackathon; WAL mode; schema managed via SCHEMA_SQL + drizzle schema.ts.
- **Synthetic seed data flagged `isSynthetic`**: honesty requirement — never fabricate storytellers; demo chips label it.

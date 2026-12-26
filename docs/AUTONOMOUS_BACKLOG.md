# Autonomous Backlog — StreetLore

## Done
- [x] P0 map basemap (CARTO key → Esri tiles)
- [x] Durable SQLite worker + stage-idempotent pipeline
- [x] v2 features: interview, contributors, share collections, TTS answers, related memories
- [x] v2.1: OG meta, search filters, /admin, PWA manifest
- [x] 10 Playwright e2e tests passing
- [x] Fresh Sarvam smoke (chat/translate/embed/tts)
- [x] Dockerfile + DEPLOYMENT.md (credential blocker documented)

## In progress
- [ ] Fault-injection verification of worker (stale recovery, retry limits, concurrent claims, permanent failure)
- [ ] Design upgrade pass (story/location pages, map markers, audio player, AskBox, loading states)
- [ ] E2E expansion: marker click, audio play, search→story nav, share creation, mobile nav
- [ ] Demo video via Playwright video recording
- [ ] Lighthouse/a11y pass

## Blocked (external)
- [ ] Public deployment — needs ONE authenticated host credential (Vercel/Netlify/Railway/Fly/Render). Docker path ready.

## Backlog (P2)
- [ ] Marker spiderfy for <100m clusters
- [ ] OG image generation route
- [ ] processing_jobs consumer metrics/health endpoint
- [ ] Real mic-permission headed-browser test

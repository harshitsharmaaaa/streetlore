# Progress Log

## 2026-12-26 (session 3)
- Durable worker shipped: worker.ts + instrumentation.ts + `pnpm worker`; stage-idempotent processStory; after() removed.
- Verified: pending job → claimed → all stages skipped → completed (~3s, zero Sarvam calls).
- Fresh smoke:sarvam passed (chat/mayura/embed-768/bulbul-wav).
- Dockerfile + docker-entrypoint.sh + .dockerignore + docs/DEPLOYMENT.md; tsx→deps.
- vitest.config.ts excludes tests/e2e; e2e suite now 10 tests, all passing (incl. live ask w/ citations).
- Deployment: BLOCKED — no hosting credentials on machine (only GitHub auth).

## Next
- Fault-injection tests for worker edge cases.
- Design upgrade pass.
- E2E expansion + demo video.

## Session 3 cont. — fault injection + design
- Fault-injection found+fixed 3 real bugs: attempts clobbering (infinite retry), no fetch timeout (worker stall), orphan Sarvam jobs on missing files. Verified: permanent-failure job exhausts 4 attempts -> failed; stale job recovers -> completed.
- Design pass: dropcap editorial summaries, decade-density bar on location pages, animated/hover map markers, AskBox suggested questions, global loading skeletons.

## Session 3 cont.2 — e2e expansion + ask retry
- E2E suite now 14 tests: marker popup, search→story nav, audio element, mobile nav, map filter sync, live ask. All passing.
- askPlace now retries once on malformed-JSON/validation failure (was single-shot -> honest but empty fallback).
- Design pass shipped: dropcap summaries, decade bar, marker animation, AskBox suggestions, loading skeletons.

## Session 3 cont.3 — demo video + wrap
- demo.spec.ts records full judge-narrative video (map->place->ask->story->share->search), 20s runtime, video.webm in test-results.
- E2E suite: 15 tests total (14 core + 1 demo), all passing.
- Committed through 17697c8.

## Remaining for next session
- Lighthouse/a11y pass (not run)
- Headed-browser mic permission test (not run)
- Public deployment (BLOCKED: needs one host credential)
- Deeper design pass possible (score ~7-8/10)

## Master mandate cycle (post-pan-India)
- SHIPPED: AI Oral Historian (interview_sessions + /api/interviews + AiInterviewer chat UI, verified live w/ contextual follow-ups + publish-to-review)
- SHIPPED: Forgotten Archive (archive_documents + DocAI Parse job pipeline + /archive UI, verified live end-to-end)
- SHIPPED: Hybrid retrieval in askPlace (semantic+lexical, focused segments)
- RESEARCH: docs/SARVAM_CAPABILITY_MATRIX.md, docs/FEATURE_RESEARCH.md
- BLOCKED: Sarvam Voice Agents needs console agent provisioning (external credential)
- NEXT: transcript studio editing, eval benchmark, archive->memory linking, final package

## Session update (post-mandate)

- Committed research docs: FEATURE_RESEARCH, SARVAM_CAPABILITY_MATRIX,
  FEATURE_BACKLOG, FEATURE_DECISION_LOG.
- Built AI Oral Historian v1 (text turns + 105B interview mode):
  `src/lib/interviewer.ts`, `/api/interviews` routes, `AiInterviewer`
  component on `/interview/[locationId]`. Persisted sessions,
  topic coverage, memory-preserving finish → existing story pipeline.
- Built Forgotten Archive v1: `/archive` page, DocAI Parse job API,
  polling, file serving; `archive_documents` table.
- Memory linking: parsed docs auto-matched to stories via embeddings,
  shown as "possibly related memories".
- Retrieval upgrade: hybrid lexical+semantic ranking + focused
  segment extraction (500-char window around matched terms).
- Pan-India seed expansion was already in flight: 33 locations,
  29 stories across 15+ states; images fetched for all.
- E2E: 16/16 pass including a live interviewer turn.
- Known gaps: transcript segment editing (studio), voice-agent
  channel (needs Sarvam console agent), eval benchmark suite,
  contradiction display, Lighthouse/a11y audit.

## Session update 2

- Citation deep-links: Ask This Place citations → /stories/{id}?t=sec →
  AudioPlayer seeks to the cited timestamp.
- Contradiction accounts: askPlace returns validated conflicting_accounts;
  AskBox renders Account A/B panel. Real conflict eval still needs a
  second contradictory story seeded (all 29 stories are is_synthetic=1,
  ~1 published story per location).
- Archive link review: PATCH /api/archive/[id] approve/reject suggested
  document↔memory links; UI states + honest labeling.
- Transcript export (.txt/.json) on story pages.
- docs/ASK_EVAL.md: 25 labelled benchmark questions; live run in progress
  (results → /tmp/eval_results.jsonl, scores to be recorded here).
- README reconciled with actual implementation (was stale: lexical-only
  claim, CP-only scope).
- Verified: 33/33 location images present; dataset = 33 locations,
  29 published stories, all flagged synthetic.

## Niche expansion

- 23 niche locations added (56 total): Khari Baoli, Bengali Market,
  Majnu Ka Tila, Godowlia, Lahartara, Tiretti Bazaar, College Street,
  Sowcarpet, Parry's/George Town, KR Market, Russell Market, Laad
  Bazaar, Abids, Laxmi Road, Ratan Pole, Aminabad, Hall Bazaar,
  Sarafa Bazaar, Mapusa Market, Mattancherry, Polo View, Lal Chowk,
  Goripalayam.
- 5 new stories through full Sarvam pipeline (en-IN): Sarafa night
  food, Khari Baoli godowns, Tiretti dawn, Laad bangles, Polo View.
  All is_synthetic=1.
- Images: real photos for 14 niche locations; 9 use city-level
  fallback (no Wikipedia coverage for micro-localities).
- seed-data bundle synced: 56 locs / 34 stories / 34 wavs (32MB).
- All location JPEGs capped at 1600px (repo was carrying a 74MB file).
- Test archive docs/interview sessions purged from seed bundle.

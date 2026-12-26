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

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

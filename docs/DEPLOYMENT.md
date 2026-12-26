# Deployment

StreetLore needs **persistent filesystem** (SQLite DB + audio files), so serverless platforms with ephemeral disks (Vercel, Netlify) are not suitable without external storage. Use a container host with a persistent volume.

## Option A — any container host (Railway / Render / Fly.io / VPS)

The repo ships a production Dockerfile. The app needs:

- `SARVAM_API_KEY` — secret env var (never commit)
- Persistent volume mounted at `/app/data` (SQLite DB + `data/audio/`)
- `SEED_DEMO=1` on first boot to load the synthetic demo dataset (optional)

The entrypoint runs `pnpm db:migrate` automatically; the durable worker starts inside the Next.js process via `instrumentation.ts` (or run `pnpm worker` as a second process for isolation).

### Docker

```bash
docker build -t streetlore .
docker run -p 3000:3000 \
  -v streetlore-data:/app/data \
  -e SARVAM_API_KEY=... \
  -e SEED_DEMO=1 \
  streetlore
```

### Railway / Render

Point the service at this repo, set the env vars above, attach a volume at `/app/data`. Both auto-detect the Dockerfile.

## Option B — VPS

```bash
git clone https://github.com/harshitsharmaaaa/streetlore && cd streetlore
pnpm install --frozen-lockfile
pnpm build
pnpm db:migrate && pnpm db:seed   # needs SARVAM_API_KEY in .env.local
pnpm start -p 3000                # worker runs in-process
# or: pnpm worker  (separate process)
```

Put it behind Caddy/nginx with TLS.

## Current blocker

No deployment credentials are authenticated in this environment (no Vercel/Netlify/Railway/Fly/Render CLI or tokens; only GitHub). The container setup above is verified-buildable (`pnpm build` passes) but the public deploy still needs one authenticated host. Once any of those CLIs are logged in, deployment is a single command.

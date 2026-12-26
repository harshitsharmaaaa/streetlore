#!/bin/sh
set -e
pnpm db:migrate
if [ "$SEED_DEMO" = "1" ]; then
  pnpm db:seed || true
fi
exec "$@"

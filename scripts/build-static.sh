#!/usr/bin/env bash
# Builds a static, server-less copy of Olive into out/ (no API routes: the app
# runs on-device: offline agent, pantry search, plate art). Used for demo hosting.
set -euo pipefail
cd "$(dirname "$0")/.."
stash="$(mktemp -d)"
mv src/app/api "$stash/api"
restore() { mv "$stash/api" src/app/api; rmdir "$stash"; npx next typegen >/dev/null 2>&1 || true; }
trap restore EXIT
rm -rf out
OLIVE_STATIC_EXPORT=1 npx next build
node scripts/relativize-export.mjs

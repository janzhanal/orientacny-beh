#!/usr/bin/env bash
# Runs inside the Playwright container (see run.sh): install, build against the e2e API, test.
set -euo pipefail

pnpm install --frozen-lockfile

# Debug switch: E2E_NO_API_SERVER=1 builds without VITE_API_SERVER (the app then targets
# production); the suite must fail on its prod guard. Never use for real runs.
if [ "${E2E_NO_API_SERVER:-}" = "1" ]; then
  echo "E2E_NO_API_SERVER=1: building WITHOUT VITE_API_SERVER (expect failures)" >&2
  unset VITE_API_SERVER
else
  export VITE_API_SERVER="${E2E_API_URL:-http://api/api/debug/3}"
fi
export VITE_PWA=1 VITE_DEFAULT_LOCALE=cs VITE_APP_VERSION=e2e
# built into e2e/dist so the developer's dist/ stays untouched
pnpm exec vite build --outDir e2e/dist --emptyOutDir

exec pnpm exec playwright test -c e2e/playwright.config.ts "$@"

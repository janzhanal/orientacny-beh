#!/usr/bin/env bash
# Runs inside the Playwright container (see run.sh): install, build against the e2e API, test.
set -euo pipefail

if [ "${E2E_ADD_PLAYWRIGHT:-}" = "1" ]; then
  pnpm add -D @playwright/test@1.59.1
else
  pnpm install --frozen-lockfile
fi

# Debug switch: E2E_NO_API_SERVER=1 builds without VITE_API_SERVER (the app then targets
# production); the suite must fail on its prod guard. Never use for real runs.
if [ "${E2E_NO_API_SERVER:-}" = "1" ]; then
  echo "E2E_NO_API_SERVER=1: building WITHOUT VITE_API_SERVER (expect failures)" >&2
  unset VITE_API_SERVER
else
  export VITE_API_SERVER="${E2E_API_URL:-http://api/api/debug/3}"
fi
export VITE_PWA=1 VITE_DEFAULT_LOCALE=cs VITE_APP_VERSION=e2e
pnpm build

exec pnpm exec playwright test -c e2e/playwright.config.ts "$@"

#!/usr/bin/env bash
# One-command app e2e run: members_api e2e stack + fixtures + Playwright in a container.
# Usage: bash e2e/run.sh [playwright args...]   (e.g. e2e/tests/login.spec.ts --project=e2e)
set -uo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$PWD"

if ! docker info >/dev/null 2>&1; then
  echo "Docker is not running. Start it with: colima start" >&2
  exit 1
fi

MEMBERS_API_DIR="$(cd "${MEMBERS_API_DIR:-$ROOT/../members_api}" 2>/dev/null && pwd)" || { echo "members_api checkout not found (set MEMBERS_API_DIR)" >&2; exit 1; }
MEMBERS_DIR="$(cd "${MEMBERS_DIR:-$ROOT/../members}" 2>/dev/null && pwd)" || { echo "members checkout not found (set MEMBERS_DIR)" >&2; exit 1; }
export MEMBERS_DIR

ref() { echo "$1: $(git -C "$2" rev-parse --abbrev-ref HEAD) @ $(git -C "$2" rev-parse --short HEAD)"; }
ref members_api "$MEMBERS_API_DIR"
ref members "$MEMBERS_DIR"
if git -C "$MEMBERS_API_DIR" fetch -q upstream 2>/dev/null; then
  if [ "$(git -C "$MEMBERS_API_DIR" rev-parse HEAD)" != "$(git -C "$MEMBERS_API_DIR" rev-parse upstream/main)" ]; then
    echo "WARNING: members_api HEAD differs from upstream/main" >&2
  fi
else
  echo "WARNING: could not fetch members_api upstream; cannot compare with upstream/main" >&2
fi

COMPOSE=(docker compose -p members-api-e2e -f "$MEMBERS_API_DIR/docker-compose.e2e.yml")
STARTED=0
cleanup() {
  if [ "$STARTED" = 1 ]; then
    "${COMPOSE[@]}" down -v >/dev/null 2>&1
  fi
}
trap cleanup EXIT

if [ -z "$("${COMPOSE[@]}" ps --status running -q api 2>/dev/null)" ]; then
  STARTED=1
  "${COMPOSE[@]}" up -d --build --wait || exit 1
fi

"${COMPOSE[@]}" exec -T api php < "$ROOT/e2e/fixtures/seed.php" || exit 1

docker build -q -t orientacny-beh-e2e -f e2e/Dockerfile e2e >/dev/null || exit 1

# production never resolves from the container (page, service worker and Node alike): members.eob.cz -> 127.0.0.1
docker run --rm --init --ipc=host --network members-api-e2e_default \
  --add-host members.eob.cz:127.0.0.1 \
  -e CI=true -e E2E_NO_API_SERVER -e E2E_API_URL \
  -v "$ROOT":/app -v orientacny-beh-e2e-node-modules:/app/node_modules \
  orientacny-beh-e2e bash e2e/container.sh "$@"
exit $?

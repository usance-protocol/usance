#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-full}"

step() {
  printf '\n[%s] %s\n' "$1" "$2"
}

step "1/9" "Format"
pnpm format:check

step "2/9" "Comments"
pnpm comments:check

step "3/9" "Lint"
pnpm lint

step "4/9" "Tests"
pnpm test

step "5/9" "TypeScript"
export USANCE_TEST_DATABASE_URL="${USANCE_TEST_DATABASE_URL:-postgres://localhost:5432/postgres}"
if ! pg_isready -q -d "$USANCE_TEST_DATABASE_URL"; then
  printf 'Postgres is not reachable at %s; the indexer tests need it (see CONTRIBUTING.md).\n' "$USANCE_TEST_DATABASE_URL" >&2
  exit 1
fi
export USANCE_DATA="${USANCE_DATA:-sample}"
export USANCE_SITE_URL="${USANCE_SITE_URL:-http://localhost:3000}"
node scripts/check-radius.mjs
pnpm -r --if-present run lint
pnpm -r --if-present run build
pnpm -r --if-present run typecheck
pnpm -r --if-present run test

if [ "$MODE" = "--fast" ]; then
  printf '\nFast preflight passed. The Wasm build runs in a full preflight.\n'
  exit 0
fi

step "6/9" "Wasm build"
pnpm build

step "7/9" "Wasm size (limit 131072 bytes)"
for wasm in target/wasm32v1-none/release/*.wasm; do
  size=$(wc -c <"$wasm")
  printf '%8d  %s\n' "$size" "$wasm"
  [ "$size" -le 131072 ]
done

step "8/9" "Generated contract clients match the contracts"
pnpm --filter @usance/sdk run generate
git diff --exit-code -- packages/sdk/src/generated

step "9/9" "Keeper on a local network"
if ! docker info >/dev/null 2>&1; then
  printf 'Docker is not running; the keeper network test needs it (see CONTRIBUTING.md).\n' >&2
  exit 1
fi
trap './scripts/local-network.sh down' EXIT
USANCE_LOCAL_RPC_URL=$(./scripts/local-network.sh up) pnpm --filter @usance/keeper run e2e:local

printf '\nAll preflight gates passed.\n'

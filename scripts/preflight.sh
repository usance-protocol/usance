#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-full}"

step() {
  printf '\n[%s] %s\n' "$1" "$2"
}

step "1/8" "Format"
pnpm format:check

step "2/8" "Comments"
pnpm comments:check

step "3/8" "Lint"
pnpm lint

step "4/8" "Tests"
pnpm test

step "5/8" "TypeScript"
export USANCE_TEST_DATABASE_URL="${USANCE_TEST_DATABASE_URL:-postgres://localhost:5432/postgres}"
if ! pg_isready -q -d "$USANCE_TEST_DATABASE_URL"; then
  printf 'Postgres is not reachable at %s; the indexer tests need it (see CONTRIBUTING.md).\n' "$USANCE_TEST_DATABASE_URL" >&2
  exit 1
fi
pnpm -r --if-present run build
pnpm -r --if-present run typecheck
pnpm -r --if-present run test

if [ "$MODE" = "--fast" ]; then
  printf '\nFast preflight passed. The Wasm build runs in a full preflight.\n'
  exit 0
fi

step "6/8" "Wasm build"
pnpm build

step "7/8" "Wasm size (limit 131072 bytes)"
for wasm in target/wasm32v1-none/release/*.wasm; do
  size=$(wc -c <"$wasm")
  printf '%8d  %s\n' "$size" "$wasm"
  [ "$size" -le 131072 ]
done

step "8/8" "Generated contract clients match the contracts"
pnpm --filter @usance/sdk run generate
git diff --exit-code -- packages/sdk/src/generated

printf '\nAll preflight gates passed.\n'

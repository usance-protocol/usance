#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-full}"

step() {
  printf '\n[%s] %s\n' "$1" "$2"
}

step "1/6" "Format"
pnpm format:check

step "2/6" "Comments"
pnpm comments:check

step "3/6" "Lint"
pnpm lint

step "4/6" "Tests"
pnpm test

if [ "$MODE" = "--fast" ]; then
  printf '\nFast preflight passed. The Wasm build runs in a full preflight.\n'
  exit 0
fi

step "5/6" "Wasm build"
pnpm build

step "6/6" "Wasm size (limit 131072 bytes)"
for wasm in target/wasm32v1-none/release/*.wasm; do
  size=$(wc -c <"$wasm")
  printf '%8d  %s\n' "$size" "$wasm"
  [ "$size" -le 131072 ]
done

printf '\nAll preflight gates passed.\n'

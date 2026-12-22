#!/usr/bin/env bash
set -euo pipefail

IMAGE="stellar/quickstart:latest@sha256:f71acf58972277966ca954ae24c8cec4c028b1dd7e0ee2d588d50e099e6ae14c"
NAME="${USANCE_LOCAL_NAME:-usance-local}"
PORT="${USANCE_LOCAL_PORT:-8000}"

case "${1:-}" in
  up)
    docker rm -f "$NAME" >/dev/null 2>&1 || true
    docker run -d --name "$NAME" -p "$PORT:8000" "$IMAGE" --local --enable rpc >/dev/null
    printf 'http://localhost:%s/rpc\n' "$PORT"
    ;;
  down)
    docker rm -f "$NAME" >/dev/null 2>&1 || true
    ;;
  logs)
    docker logs "$NAME" 2>&1 | tail -200
    ;;
  *)
    printf 'usage: local-network.sh up|down|logs\n' >&2
    exit 2
    ;;
esac

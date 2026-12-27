#!/usr/bin/env bash
set -euo pipefail

: "${USANCE_OVH_HOST:?set USANCE_OVH_HOST, for example ubuntu@203.0.113.7}"
KEY="${USANCE_OVH_KEY:-$HOME/.ssh/solva-ovh}"
REMOTE_DIR="${USANCE_OVH_DIR:-usance}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TAG="$(git -C "$ROOT" rev-parse --short HEAD)$(git -C "$ROOT" diff --quiet HEAD -- services packages deploy || echo -local)"
SSH=(ssh -i "$KEY" -o BatchMode=yes "$USANCE_OVH_HOST")

for service in indexer api keeper; do
  docker buildx build --platform linux/amd64 -f "$ROOT/deploy/ovh/Dockerfile" \
    --target "$service" -t "usance-$service:$TAG" --load "$ROOT"
done

docker save "usance-indexer:$TAG" "usance-api:$TAG" "usance-keeper:$TAG" | gzip | "${SSH[@]}" 'gunzip | sudo docker load'

"${SSH[@]}" "mkdir -p '$REMOTE_DIR/initdb' '$REMOTE_DIR/secrets' && chmod 700 '$REMOTE_DIR/secrets'"
scp -i "$KEY" -o BatchMode=yes "$ROOT/deploy/ovh/compose.yml" "$USANCE_OVH_HOST:$REMOTE_DIR/compose.yml"
scp -i "$KEY" -o BatchMode=yes "$ROOT"/deploy/ovh/initdb/*.sh "$USANCE_OVH_HOST:$REMOTE_DIR/initdb/"

"${SSH[@]}" "cd '$REMOTE_DIR' && test -f .env && test -f secrets/keeper && test -f secrets/faucet" || {
  echo "First run: create $REMOTE_DIR/.env, $REMOTE_DIR/secrets/keeper and $REMOTE_DIR/secrets/faucet on the server (see deploy/ovh/README.md)." >&2
  exit 1
}

"${SSH[@]}" "cd '$REMOTE_DIR' && sed -i 's/^USANCE_TAG=.*/USANCE_TAG=$TAG/' .env && sudo docker compose up -d --remove-orphans && sudo docker compose ps"

POSTGRES_IMAGE="$(sed -n 's/^    image: \(postgres:.*\)$/\1/p' "$ROOT/deploy/ovh/compose.yml")"
"${SSH[@]}" "mkdir -p '$REMOTE_DIR/backup'"
scp -i "$KEY" -o BatchMode=yes "$ROOT"/deploy/ovh/backup/* "$USANCE_OVH_HOST:$REMOTE_DIR/backup/"
"${SSH[@]}" "sudo USANCE_BACKUP_REUSE_FROM='${USANCE_BACKUP_REUSE_FROM:-}' bash '$REMOTE_DIR/backup/install.sh' '$POSTGRES_IMAGE'"

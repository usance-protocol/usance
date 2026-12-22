#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

if [ "$#" -eq 0 ] || [ $(($# % 2)) -ne 0 ]; then
  log "usage: create-auction.sh <terms json> <window json> [<terms json> <window json> ...]"
  exit 2
fi
deployed() { sed -n "s/^$1=//p" "$KEYS/contracts.env"; }
ED=$(deployed ED25519_VERIFIER)
PQ=$(deployed ML_DSA_VERIFIER)
ADMIN=$(deployed ADMIN)
TIMELOCK=$(deployed TIMELOCK)
AUCTION=$(deployed AUCTION)
[ -x "$SIGN" ] || cargo build --quiet --release -p usance-sign

declare -a ARGS SALTS
while [ "$#" -gt 0 ]; do
  ARGS+=("$(encoded "$AUCTION" create_auction --terms "$1" --window "$2")")
  SALTS+=("$(openssl rand -hex 32)")
  shift 2
done
for i in "${!ARGS[@]}"; do
  queued=$(send "$(queue admin "$ADMIN" "$AUCTION" create_auction "${ARGS[$i]}" "${SALTS[$i]}")")
  log "queued create_auction $i: $queued"
  echo "queued $queued"
done
last=$((${#ARGS[@]} - 1))
wait_for "$(operation "$AUCTION" create_auction "${ARGS[$last]}" "${SALTS[$last]}")"
for i in "${!ARGS[@]}"; do
  executed=$(send "$(carry_out "$AUCTION" create_auction "${ARGS[$i]}" "${SALTS[$i]}")")
  log "executed create_auction $i: $executed"
  echo "executed $executed"
done

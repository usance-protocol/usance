#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

if [ "$#" -ne 2 ]; then
  log "usage: add-calendar.sh <terms json> <schedule json>"
  exit 2
fi
deployed() { sed -n "s/^$1=//p" "$KEYS/contracts.env"; }
ED=$(deployed ED25519_VERIFIER)
PQ=$(deployed ML_DSA_VERIFIER)
ADMIN=$(deployed ADMIN)
TIMELOCK=$(deployed TIMELOCK)
AUCTION=$(deployed AUCTION)
[ -x "$SIGN" ] || cargo build --quiet --release -p usance-sign

MARKET_ARGS=$(encoded "$AUCTION" set_market --terms "$1")
SCHEDULE_ARGS=$(encoded "$AUCTION" add_schedule --schedule "$2")
MARKET_SALT=$(openssl rand -hex 32)
SCHEDULE_SALT=$(openssl rand -hex 32)

queued=$(send "$(queue admin "$ADMIN" "$AUCTION" set_market "$MARKET_ARGS" "$MARKET_SALT")")
log "queued set_market: $queued"
echo "queued $queued"
queued=$(send "$(queue admin "$ADMIN" "$AUCTION" add_schedule "$SCHEDULE_ARGS" "$SCHEDULE_SALT")")
log "queued add_schedule: $queued"
echo "queued $queued"
wait_for "$(operation "$AUCTION" add_schedule "$SCHEDULE_ARGS" "$SCHEDULE_SALT")"
executed=$(send "$(carry_out "$AUCTION" set_market "$MARKET_ARGS" "$MARKET_SALT")")
log "executed set_market: $executed"
echo "executed $executed"
executed=$(send "$(carry_out "$AUCTION" add_schedule "$SCHEDULE_ARGS" "$SCHEDULE_SALT")")
log "executed add_schedule: $executed"
echo "executed $executed"

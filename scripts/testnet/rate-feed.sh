#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

CETES_ISSUER=GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4
deployed() { sed -n "s/^$1=//p" "$KEYS/contracts.env"; }
AUCTION=$(deployed AUCTION)
USDC=$(deployed USDC)
CLAIM=$(deployed CLAIM_WASM)
CETES=$(stellar contract id asset "${NET[@]}" --asset "CETES:$CETES_ISSUER")
stellar contract build --package usance-rate-feed >/dev/null

INDEX=$(jq -nc --arg a "$AUCTION" --arg u "$USDC" \
  --argjson c "[\"$CETES\",\"$(deployed TUSDY)\",\"$(deployed TBENJI)\",\"$(deployed TUSDM1)\"]" \
  '{auction:$a,purchase_token:$u,collaterals:$c,lookback:2592000,weight_cap:"100000000000",min_auctions:3,min_volume:"0"}')
RATE_FEED=$(deploy usance_rate_feed -- --index "$INDEX")
if [ "$KEEP" -gt 0 ]; then
  keep_alive "$RATE_FEED"
fi
log "rate feed $RATE_FEED counts auctions against CETES, tUSDY, tBENJI and tUSDM1"

grep -v "^RATE_FEED=" "$KEYS/contracts.env" >"$KEYS/contracts.env.next"
echo "RATE_FEED=$RATE_FEED" >>"$KEYS/contracts.env.next"
mv "$KEYS/contracts.env.next" "$KEYS/contracts.env"

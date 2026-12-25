#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

BLEND_POOL=CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q
BLEND_POOL_WASM=a41fc53d6753b6c04eb15b021c55052366a4c8e0e21bc72700f461264ec1350e
BLND=CB22KRA3YZVCNCQI64JQ5WE7UY2VAV7WFLK6A2JN3HEX56T2EDAFO7QF
CAP=10000000000000

deployed() { sed -n "s/^$1=//p" "$KEYS/contracts.env"; }
ED=$(deployed ED25519_VERIFIER)
PQ=$(deployed ML_DSA_VERIFIER)
ADMIN=$(deployed ADMIN)
GUARDIAN=$(deployed GUARDIAN)
TIMELOCK=$(deployed TIMELOCK)
AUCTION=$(deployed AUCTION)
USDC=$(deployed USDC)
CLAIM=$(deployed CLAIM_WASM)
[ -x "$SIGN" ] || cargo build --quiet --release -p usance-sign
stellar contract build --package usance-lend-vault >/dev/null

if [ "$(stellar contract info hash "${NET[@]}" --contract-id "$BLEND_POOL")" != "$BLEND_POOL_WASM" ]; then
  log "the Blend pool does not run the Wasm the vault is tested against; stopping"
  exit 1
fi
if [ "$(view "$BLEND_POOL" get_config | jq -r .status)" != 1 ]; then
  log "the Blend pool is not Active; stopping"
  exit 1
fi
if [ "$(view "$BLEND_POOL" get_reserve --asset "$USDC" | jq -r .config.enabled)" != true ]; then
  log "the Blend pool has no enabled reserve for $USDC; stopping"
  exit 1
fi
if [ "$(view "$AUCTION" locker)" = null ]; then
  log "the auction has no locker yet; run deploy.sh to the end first"
  exit 1
fi
log "Blend pool $BLEND_POOL runs Wasm $BLEND_POOL_WASM, is Active and lends $USDC"

SETUP=$(jq -nc --arg a "$AUCTION" --arg p "$BLEND_POOL" --arg u "$USDC" --arg b "$BLND" \
  '{auction:$a,pool:$p,asset:$u,blnd:$b,cap:"0"}')
VAULT=$(deploy usance_lend_vault -- --admin "$TIMELOCK" --guardian "$GUARDIAN" --setup "$SETUP")
[ "$(view "$VAULT" config | jq -r .auction)" = "$AUCTION" ]
log "lend vault $VAULT, cap 0 until the timelock raises it"
if [ "$KEEP" -gt 0 ]; then
  keep_alive "$VAULT"
fi

if authorised admin "$ADMIN" "$VAULT" set_cap --cap "$CAP" >/dev/null 2>&1; then
  log "the admin changed the vault without the timelock; stopping"
  exit 1
fi
CAP_ARGS=$(encoded "$VAULT" set_cap --cap "$CAP")
CAP_SALT=$(openssl rand -hex 32)
QUEUE_CAP=$(send "$(queue admin "$ADMIN" "$VAULT" set_cap "$CAP_ARGS" "$CAP_SALT")")
log "queued the cap: $QUEUE_CAP; waiting for the delay"
wait_for "$(operation "$VAULT" set_cap "$CAP_ARGS" "$CAP_SALT")"
RUN_CAP=$(send "$(carry_out "$VAULT" set_cap "$CAP_ARGS" "$CAP_SALT")")
[ "$(view "$VAULT" cap | tr -d '"')" = "$CAP" ]
log "cap set to 1,000,000 USDC: $RUN_CAP"

tee -a "$KEYS/contracts.env" <<OUT
LEND_VAULT=$VAULT
BLEND_POOL=$BLEND_POOL
BLND=$BLND
QUEUE_VAULT_CAP_TX=$QUEUE_CAP
RUN_VAULT_CAP_TX=$RUN_CAP
OUT

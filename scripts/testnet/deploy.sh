#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

NET=(--network testnet)
PASSPHRASE="Test SDF Network ; September 2015"
OZ_REV=c7e9cc845ccffc21a4caf24fca02eb84727db66f
USDC_ISSUER=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5
CETES_ISSUER=GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4
KEYS=${USANCE_KEYS:-$HOME/.config/usance/testnet}
PAYER=${USANCE_PAYER:-usance-deployer}
WASM=target/wasm32v1-none/release
OZ=target/oz-$OZ_REV
SIGN=target/release/usance-sign

log() { echo "[$(date -u +%H:%M:%S)] $*" >&2; }

build() {
  stellar contract build >/dev/null
  if [ ! -d "$OZ" ]; then
    git clone --quiet https://github.com/OpenZeppelin/stellar-contracts "$OZ"
    git -C "$OZ" checkout --quiet "$OZ_REV"
  fi
  for package in multisig-account-example multisig-ed25519-verifier-example; do
    stellar contract build --manifest-path "$OZ/Cargo.toml" --package "$package" --out-dir "$WASM" >/dev/null
  done
  cargo build --quiet --release -p usance-sign
}

keys() {
  mkdir -p "$KEYS"
  chmod 700 "$KEYS"
  for role in admin guardian; do
    if [ ! -f "$KEYS/$role.keys" ]; then
      (umask 077 && { openssl rand -hex 32; openssl rand -hex 32; } >"$KEYS/$role.keys")
      log "new $role keys in $KEYS/$role.keys"
    fi
  done
  if ! stellar keys address "$PAYER" >/dev/null 2>&1; then
    stellar keys generate "$PAYER" "${NET[@]}" --fund >/dev/null
  fi
}

deploy() {
  local wasm=$1
  shift
  stellar contract deploy "${NET[@]}" --source "$PAYER" --wasm "$WASM/$wasm.wasm" "$@" 2>/dev/null
}

account() {
  local ed pq
  read -r ed pq < <("$SIGN" public "$KEYS/$1.keys")
  deploy multisig_account_example -- --name "$1" --policies '{}' \
    --signers "[{\"External\":[\"$ED\",\"$ed\"]},{\"External\":[\"$PQ\",\"$pq\"]}]"
}

authorised() {
  local role=$1 account=$2 id=$3 tx expiration
  shift 3
  tx=$(stellar contract invoke "${NET[@]}" --source "$PAYER" --id "$id" --build-only -- "$@")
  tx=$(stellar tx simulate "${NET[@]}" --source "$PAYER" <<<"$tx")
  expiration=$(($(stellar ledger latest "${NET[@]}" --output json | jq -r .sequence) + 100))
  tx=$("$SIGN" auth "$KEYS/$role.keys" "$account" "$ED" "$PQ" "$expiration" "$PASSPHRASE" <<<"$tx")
  stellar tx simulate "${NET[@]}" --source "$PAYER" --auth-mode enforce <<<"$tx"
}

send() {
  local tx hash
  tx=$(stellar tx sign "${NET[@]}" --sign-with-key "$PAYER" <<<"$1")
  hash=$(stellar tx hash "${NET[@]}" <<<"$tx")
  stellar tx send "${NET[@]}" <<<"$tx" >/dev/null
  echo "$hash"
}

view() {
  local id=$1
  shift
  stellar contract invoke "${NET[@]}" --source "$PAYER" --id "$id" --send no -- "$@" 2>/dev/null
}

build
keys
USDC=$(stellar contract id asset "${NET[@]}" --asset "USDC:$USDC_ISSUER")
CETES=$(stellar contract id asset "${NET[@]}" --asset "CETES:$CETES_ISSUER")

ED=$(deploy multisig_ed25519_verifier_example)
PQ=$(deploy usance_mldsa_verifier)
ADMIN=$(account admin)
GUARDIAN=$(account guardian)
log "verifiers $ED (Ed25519) and $PQ (ML-DSA-65); admin $ADMIN, guardian $GUARDIAN"

CLAIM=$(stellar contract upload "${NET[@]}" --source "$PAYER" --wasm "$WASM/usance_claim_token.wasm" 2>/dev/null)
GUARD=$(deploy usance_oracle_guard -- --admin "$ADMIN" --guardian "$GUARDIAN")
AUCTION=$(deploy usance_auction -- --admin "$ADMIN" --guardian "$GUARDIAN")
LOCKER=$(deploy usance_locker -- --admin "$ADMIN" --guardian "$GUARDIAN" --auction "$AUCTION" --claim_wasm "$CLAIM")
INDEX=$(jq -nc --arg a "$AUCTION" --arg u "$USDC" --arg c "$CETES" \
  '{auction:$a,purchase_token:$u,collaterals:[$c],lookback:2592000,weight_cap:"100000000000",min_auctions:3,min_volume:"0"}')
RATE_FEED=$(deploy usance_rate_feed -- --index "$INDEX")
log "guard $GUARD, auction $AUCTION, locker $LOCKER, rate feed $RATE_FEED, claim token Wasm $CLAIM"

if authorised guardian "$ADMIN" "$AUCTION" set_locker --locker "$LOCKER" >/dev/null 2>&1; then
  log "the guardian's keys were accepted for the admin; stopping"
  exit 1
fi
log "the guardian's keys are refused for an admin action, as they should be"

SET_LOCKER=$(send "$(authorised admin "$ADMIN" "$AUCTION" set_locker --locker "$LOCKER")")
[ "$(view "$AUCTION" locker)" = "\"$LOCKER\"" ]
log "admin set the auction's locker: $SET_LOCKER"
PAUSE=$(send "$(authorised guardian "$GUARDIAN" "$AUCTION" pause --caller "$GUARDIAN")")
[ "$(view "$AUCTION" paused)" = true ]
log "guardian paused the auction: $PAUSE"
UNPAUSE=$(send "$(authorised guardian "$GUARDIAN" "$AUCTION" unpause --caller "$GUARDIAN")")
[ "$(view "$AUCTION" paused)" = false ]
log "guardian unpaused it: $UNPAUSE"

tee "$KEYS/contracts.env" <<OUT
ED25519_VERIFIER=$ED
ML_DSA_VERIFIER=$PQ
ADMIN=$ADMIN
GUARDIAN=$GUARDIAN
CLAIM_WASM=$CLAIM
ORACLE_GUARD=$GUARD
AUCTION=$AUCTION
LOCKER=$LOCKER
RATE_FEED=$RATE_FEED
SET_LOCKER_TX=$SET_LOCKER
PAUSE_TX=$PAUSE
UNPAUSE_TX=$UNPAUSE
OUT

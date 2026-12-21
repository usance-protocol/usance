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
DELAY=120
KEEP=2073600
ZERO=0000000000000000000000000000000000000000000000000000000000000000
REFLECTOR_FX=CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63
REFLECTOR_DEX=CA7MY6TYNL5Z5H5FYGMN7YWSY3JIZG7LFY3DZ26EEGRBQ2UKTFWHD4ZJ
CHAINLINK=CBUF6IADAWPWIDWRTHJNINKXHG2UTIQ6TU2F2HRAXWAI7OT3KJPKK6O4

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
  for role in admin guardian backup; do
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

encoded() {
  local id=$1
  shift
  stellar contract invoke "${NET[@]}" --source "$PAYER" --id "$id" --build-only -- "$@" |
    stellar tx decode |
    jq -c '.tx.tx.operations[0].body.invoke_host_function.host_function.invoke_contract.args'
}

queue() {
  local role=$1 account=$2 target=$3 function=$4 args=$5 salt=$6
  authorised "$role" "$account" "$TIMELOCK" schedule --target "$target" --function "$function" \
    --args "$args" --predecessor "$ZERO" --salt "$salt" --delay "$DELAY" --proposer "$account"
}

operation() {
  view "$TIMELOCK" hash_operation --target "$1" --function "$2" --args "$3" --predecessor "$ZERO" --salt "$4" | tr -d '"'
}

carry_out() {
  local tx
  tx=$(stellar contract invoke "${NET[@]}" --source "$PAYER" --id "$TIMELOCK" --build-only -- \
    execute --target "$1" --function "$2" --args "$3" --predecessor "$ZERO" --salt "$4")
  stellar tx simulate "${NET[@]}" --source "$PAYER" <<<"$tx"
}

wait_for() {
  local ready
  ready=$(view "$TIMELOCK" operation_ledger --operation_id "$1")
  local now=0
  until [ "$now" -ge "$ready" ]; do
    sleep 10
    now=$(stellar ledger latest "${NET[@]}" --output json 2>/dev/null | jq -r '.sequence // 0') || now=0
  done
}

extended() {
  local tx step
  for step in $((KEEP / 4)) $((KEEP / 2)) $((KEEP * 3 / 4)) "$KEEP"; do
    tx=$(stellar contract extend "${NET[@]}" --source "$PAYER" --ledgers-to-extend "$step" \
      --durability persistent --build-only "$@")
    tx=$(stellar tx simulate "${NET[@]}" --source "$PAYER" <<<"$tx")
    send "$tx" >/dev/null
  done
}

keep_alive() {
  local id hash seen=" $CLAIM "
  for id in "$@"; do
    hash=$(stellar contract info hash "${NET[@]}" --contract-id "$id")
    case "$seen" in *" $hash "*) ;; *) seen="$seen$hash " ;; esac
    extended --contract-id "$id" >/dev/null
  done
  for hash in $seen; do
    extended --wasm-hash "$hash" >/dev/null
  done
}

source_cfg() {
  printf '{"contract":"%s","feed":%s,"decimals":%s,"max_age":%s}' "$@"
}

build
keys
USDC=$(stellar contract id asset "${NET[@]}" --asset "USDC:$USDC_ISSUER")
CETES=$(stellar contract id asset "${NET[@]}" --asset "CETES:$CETES_ISSUER")

ED=$(deploy multisig_ed25519_verifier_example)
PQ=$(deploy usance_mldsa_verifier)
ADMIN=$(account admin)
GUARDIAN=$(account guardian)
BACKUP=$(account backup)
TIMELOCK=$(deploy usance_timelock -- --min_delay "$DELAY" \
  --proposers "[\"$ADMIN\",\"$BACKUP\"]" --cancellers "[\"$GUARDIAN\"]")
log "verifiers $ED (Ed25519) and $PQ (ML-DSA-65); admin $ADMIN, backup $BACKUP, guardian $GUARDIAN"
log "timelock $TIMELOCK, delay $DELAY ledgers; proposers admin and backup, canceller guardian"

CLAIM=$(stellar contract upload "${NET[@]}" --source "$PAYER" --wasm "$WASM/usance_claim_token.wasm" 2>/dev/null)
GUARD=$(deploy usance_oracle_guard -- --admin "$TIMELOCK" --guardian "$GUARDIAN")
AUCTION=$(deploy usance_auction -- --admin "$TIMELOCK" --guardian "$GUARDIAN")
LOCKER=$(deploy usance_locker -- --admin "$TIMELOCK" --guardian "$GUARDIAN" --auction "$AUCTION" --claim_wasm "$CLAIM")
INDEX=$(jq -nc --arg a "$AUCTION" --arg u "$USDC" --arg c "$CETES" \
  '{auction:$a,purchase_token:$u,collaterals:[$c],lookback:2592000,weight_cap:"100000000000",min_auctions:3,min_volume:"0"}')
RATE_FEED=$(deploy usance_rate_feed -- --index "$INDEX")
log "guard $GUARD, auction $AUCTION, locker $LOCKER, rate feed $RATE_FEED, claim token Wasm $CLAIM"

BEFORE=$(curl -s "https://horizon-testnet.stellar.org/accounts/$(stellar keys address "$PAYER")" | jq -r '[.balances[] | select(.asset_type=="native")][0].balance')
keep_alive "$ED" "$PQ" "$ADMIN" "$GUARDIAN" "$BACKUP" "$TIMELOCK" "$GUARD" "$AUCTION" "$LOCKER" "$RATE_FEED"
AFTER=$(curl -s "https://horizon-testnet.stellar.org/accounts/$(stellar keys address "$PAYER")" | jq -r '[.balances[] | select(.asset_type=="native")][0].balance')
log "every instance and code entry extended to $KEEP ledgers ahead: $(echo "$BEFORE - $AFTER" | bc) XLM"

if authorised admin "$ADMIN" "$AUCTION" set_locker --locker "$LOCKER" >/dev/null 2>&1; then
  log "the admin changed the auction without the timelock; stopping"
  exit 1
fi
log "the admin cannot change the auction directly"

USDC_CFG="{\"sources\":[$(source_cfg "$REFLECTOR_FX" '{"Sep40":{"Other":"USDC"}}' 14 900),$(source_cfg "$CHAINLINK" "{\"Chainlink\":\"01a80ff216000332$(printf '0%.0s' {1..48})\"}" 18 90000),$(source_cfg "$REFLECTOR_DEX" "{\"Sep40\":{\"Stellar\":\"$USDC\"}}" 8 90000)],\"quorum\":2,\"max_spread_bps\":200,\"limit\":{\"Cap\":{\"price\":\"150000000000000\",\"growth_bps\":1000}}}"
CETES_NOW=$(stellar contract invoke "${NET[@]}" --source "$PAYER" --id "$REFLECTOR_DEX" --send no -- \
  lastprice --asset '{"Other":"CETES"}' 2>&1 | grep -oE 'price.{0,40}hi: 0, lo: [0-9]+' | grep -oE '[0-9]+$' || true)
if [ -z "$CETES_NOW" ]; then
  log "no CETES price from Reflector; stopping"
  exit 1
fi
CETES_CFG="{\"sources\":[$(source_cfg "$REFLECTOR_DEX" '{"Sep40":{"Other":"CETES"}}' 8 90000)],\"quorum\":1,\"max_spread_bps\":200,\"limit\":{\"Band\":{\"value\":\"$((CETES_NOW * 1000000))\",\"growth_bps\":1500,\"tolerance_bps\":300,\"discount_bps\":500}}}"

SET_LOCKER_ARGS=$(encoded "$AUCTION" set_locker --locker "$LOCKER")
USDC_ARGS=$(encoded "$GUARD" set_sources --token "$USDC" --config "$USDC_CFG")
CETES_ARGS=$(encoded "$GUARD" set_sources --token "$CETES" --config "$CETES_CFG")
GRANT_ARGS=$(encoded "$AUCTION" grant_role --account "$(stellar keys address "$PAYER")" --role guardian --caller "$TIMELOCK")
SALT_LOCKER=$(openssl rand -hex 32)
SALT_USDC=$(openssl rand -hex 32)
SALT_CETES=$(openssl rand -hex 32)
SALT_GRANT=$(openssl rand -hex 32)

if queue guardian "$GUARDIAN" "$AUCTION" set_locker "$SET_LOCKER_ARGS" "$SALT_LOCKER" >/dev/null 2>&1; then
  log "the guardian could propose; stopping"
  exit 1
fi
log "the guardian cannot propose"

QUEUE_LOCKER=$(send "$(queue admin "$ADMIN" "$AUCTION" set_locker "$SET_LOCKER_ARGS" "$SALT_LOCKER")")
QUEUE_USDC=$(send "$(queue admin "$ADMIN" "$GUARD" set_sources "$USDC_ARGS" "$SALT_USDC")")
QUEUE_CETES=$(send "$(queue admin "$ADMIN" "$GUARD" set_sources "$CETES_ARGS" "$SALT_CETES")")
QUEUE_GRANT=$(send "$(queue backup "$BACKUP" "$AUCTION" grant_role "$GRANT_ARGS" "$SALT_GRANT")")
log "queued set_locker $QUEUE_LOCKER, USDC sources $QUEUE_USDC, CETES sources $QUEUE_CETES; the backup queued a role grant $QUEUE_GRANT"

GRANT_ID=$(operation "$AUCTION" grant_role "$GRANT_ARGS" "$SALT_GRANT")
CANCEL=$(send "$(authorised guardian "$GUARDIAN" "$TIMELOCK" cancel --operation_id "$GRANT_ID" --caller "$GUARDIAN")")
log "guardian cancelled the role grant: $CANCEL"

if carry_out "$AUCTION" set_locker "$SET_LOCKER_ARGS" "$SALT_LOCKER" >/dev/null 2>&1; then
  log "a queued change ran before its delay; stopping"
  exit 1
fi
log "nothing runs before its delay; waiting for ledger $(view "$TIMELOCK" operation_ledger --operation_id "$(operation "$GUARD" set_sources "$CETES_ARGS" "$SALT_CETES")")"
wait_for "$(operation "$GUARD" set_sources "$CETES_ARGS" "$SALT_CETES")"

RUN_LOCKER=$(send "$(carry_out "$AUCTION" set_locker "$SET_LOCKER_ARGS" "$SALT_LOCKER")")
RUN_USDC=$(send "$(carry_out "$GUARD" set_sources "$USDC_ARGS" "$SALT_USDC")")
RUN_CETES=$(send "$(carry_out "$GUARD" set_sources "$CETES_ARGS" "$SALT_CETES")")
[ "$(view "$AUCTION" locker)" = "\"$LOCKER\"" ]
log "after the delay: set_locker $RUN_LOCKER, USDC sources $RUN_USDC, CETES sources $RUN_CETES"
log "CETES in USDC from the guard: $(view "$GUARD" price --base "$CETES" --quote "$USDC")"
if carry_out "$AUCTION" grant_role "$GRANT_ARGS" "$SALT_GRANT" >/dev/null 2>&1; then
  log "a cancelled change ran; stopping"
  exit 1
fi
log "the cancelled role grant cannot run"

PAUSE=$(send "$(authorised guardian "$GUARDIAN" "$AUCTION" pause --caller "$GUARDIAN")")
[ "$(view "$AUCTION" paused)" = true ]
UNPAUSE=$(send "$(authorised guardian "$GUARDIAN" "$AUCTION" unpause --caller "$GUARDIAN")")
[ "$(view "$AUCTION" paused)" = false ]
log "the guardian still acts at once: pause $PAUSE, unpause $UNPAUSE"

tee "$KEYS/contracts.env" <<OUT
ED25519_VERIFIER=$ED
ML_DSA_VERIFIER=$PQ
ADMIN=$ADMIN
BACKUP=$BACKUP
GUARDIAN=$GUARDIAN
TIMELOCK=$TIMELOCK
CLAIM_WASM=$CLAIM
ORACLE_GUARD=$GUARD
AUCTION=$AUCTION
LOCKER=$LOCKER
RATE_FEED=$RATE_FEED
KEEP_ALIVE_XLM=$(echo "$BEFORE - $AFTER" | bc)
QUEUE_SET_LOCKER_TX=$QUEUE_LOCKER
QUEUE_USDC_SOURCES_TX=$QUEUE_USDC
QUEUE_CETES_SOURCES_TX=$QUEUE_CETES
QUEUE_GRANT_TX=$QUEUE_GRANT
CANCEL_GRANT_TX=$CANCEL
RUN_SET_LOCKER_TX=$RUN_LOCKER
RUN_USDC_SOURCES_TX=$RUN_USDC
RUN_CETES_SOURCES_TX=$RUN_CETES
PAUSE_TX=$PAUSE
UNPAUSE_TX=$UNPAUSE
OUT

#!/usr/bin/env bash
NET=(--network testnet)
PASSPHRASE="Test SDF Network ; September 2015"
RPC=https://soroban-testnet.stellar.org
KEYS=${USANCE_KEYS:-$HOME/.config/usance/testnet}
PAYER=${USANCE_PAYER:-usance-deployer}
WASM=target/wasm32v1-none/release
SIGN=target/release/usance-sign
DELAY=120
ZERO=0000000000000000000000000000000000000000000000000000000000000000
KEEP=${USANCE_KEEP_LEDGERS:-2073600}

log() { echo "[$(date -u +%H:%M:%S)] $*" >&2; }

deploy() {
  local wasm=$1
  shift
  stellar contract deploy "${NET[@]}" --source "$PAYER" --wasm "$WASM/$wasm.wasm" "$@" 2>/dev/null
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
  if ! stellar tx send "${NET[@]}" <<<"$tx" >/dev/null; then
    case "$(outcome "$hash")" in
      SUCCESS) log "transaction $hash landed after the RPC timed out" ;;
      *)
        log "transaction $hash was not accepted"
        return 1
        ;;
    esac
  fi
  echo "$hash"
}

outcome() {
  local result tries
  for tries in 1 2 3 4 5 6 7 8 9 10 11 12; do
    result=$(curl -sf -X POST "$RPC" -H 'content-type: application/json' \
      -d "{\"jsonrpc\":\"2.0\",\"id\":$tries,\"method\":\"getTransaction\",\"params\":{\"hash\":\"$1\"}}" |
      jq -r '.result.status // "NOT_FOUND"') || result=NOT_FOUND
    [ "$result" = NOT_FOUND ] || break
    sleep 5
  done
  echo "$result"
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

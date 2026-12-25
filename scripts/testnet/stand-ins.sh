#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

MAX_AGE=604800
deployed() { sed -n "s/^$1=//p" "$KEYS/contracts.env"; }
ED=$(deployed ED25519_VERIFIER)
PQ=$(deployed ML_DSA_VERIFIER)
ADMIN=$(deployed ADMIN)
TIMELOCK=$(deployed TIMELOCK)
GUARD=$(deployed ORACLE_GUARD)
LOCKER=$(deployed LOCKER)
[ -x "$SIGN" ] || cargo build --quiet --release -p usance-sign
stellar contract build --package usance-test-value-feed >/dev/null

issuer() {
  local name=$1
  shift
  if ! stellar keys address "$name" >/dev/null 2>&1; then
    stellar keys generate "$name" "${NET[@]}" --fund >/dev/null
  fi
  if [ "$#" -gt 0 ]; then
    stellar tx new set-options "${NET[@]}" --source "$name" "$@" >/dev/null
  fi
  stellar keys address "$name"
}

asset() {
  local code=$1 issuer=$2
  stellar contract asset deploy "${NET[@]}" --source "$PAYER" --asset "$code:$issuer" >/dev/null 2>&1 || true
  stellar contract id asset "${NET[@]}" --asset "$code:$issuer"
}

USDY_ISSUER=$(issuer usance-tusdy-issuer --set-revocable --set-clawback-enabled)
BENJI_ISSUER=$(issuer usance-tbenji-issuer --set-required --set-revocable --set-clawback-enabled)
USDM1_ISSUER=$(issuer usance-tusdm1-issuer)
TUSDY=$(asset tUSDY "$USDY_ISSUER")
TBENJI=$(asset tBENJI "$BENJI_ISSUER")
TUSDM1=$(asset tUSDM1 "$USDM1_ISSUER")
log "stand-ins: tUSDY $TUSDY (revocable, clawback), tBENJI $TBENJI (approval required), tUSDM1 $TUSDM1 (no flags)"

stellar contract invoke "${NET[@]}" --source usance-tbenji-issuer --id "$TBENJI" -- \
  set_authorized --id "$LOCKER" --authorize true >/dev/null
log "tBENJI: the locker is approved to hold it"

FEED=$(deploy usance_test_value_feed -- --admin "$(stellar keys address "$PAYER")" --base '{"Other":"USD"}' --decimals 14)
price() {
  stellar contract invoke "${NET[@]}" --source "$PAYER" --id "$FEED" -- \
    set_price --asset "{\"Stellar\":\"$1\"}" --price "$2" >/dev/null
}
price "$TUSDY" 110000000000000
price "$TBENJI" 100000000000000
price "$TUSDM1" 100000000000000
log "test value feed $FEED: tUSDY 1.10, tBENJI 1.00, tUSDM1 1.00 (Testnet test values)"

band() {
  printf '{"sources":[{"contract":"%s","feed":{"Sep40":{"Stellar":"%s"}},"decimals":14,"max_age":%s}],"quorum":1,"max_spread_bps":200,"limit":{"Band":{"value":"%s","growth_bps":%s,"tolerance_bps":%s,"discount_bps":%s}}}' \
    "$FEED" "$1" "$MAX_AGE" "$2" "$3" "$4" "$5"
}
declare -a ARGS SALTS
for spec in "$TUSDY 110000000000000 600 100 300" "$TBENJI 100000000000000 0 50 200" "$TUSDM1 100000000000000 0 50 200"; do
  read -r token value growth tolerance discount <<<"$spec"
  ARGS+=("$(encoded "$GUARD" set_sources --token "$token" --config "$(band "$token" "$value" "$growth" "$tolerance" "$discount")")")
  SALTS+=("$(openssl rand -hex 32)")
done
for i in "${!ARGS[@]}"; do
  log "queued price sources $i: $(send "$(queue admin "$ADMIN" "$GUARD" set_sources "${ARGS[$i]}" "${SALTS[$i]}")")"
done
wait_for "$(operation "$GUARD" set_sources "${ARGS[2]}" "${SALTS[2]}")"
for i in "${!ARGS[@]}"; do
  log "executed price sources $i: $(send "$(carry_out "$GUARD" set_sources "${ARGS[$i]}" "${SALTS[$i]}")")"
done
for token in "$TUSDY" "$TBENJI" "$TUSDM1"; do
  log "guard price for $token: $(view "$GUARD" price --base "$token" --quote "$(deployed USDC)")"
done
if [ "$KEEP" -gt 0 ]; then
  CLAIM=$(deployed CLAIM_WASM)
  keep_alive "$FEED"
fi

tee -a "$KEYS/contracts.env" <<OUT
TEST_VALUE_FEED=$FEED
TUSDY=$TUSDY
TBENJI=$TBENJI
TUSDM1=$TUSDM1
OUT

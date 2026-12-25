#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

CETES_ISSUER=GC3CW7EDYRTWQ635VDIGY6S4ZUF5L6TQ7AA4MWS7LEQDBLUSZXV7UPS4
HOUR=3600
DAY=86400
WEEK=604800
deployed() { sed -n "s/^$1=//p" "$KEYS/contracts.env"; }
ED=$(deployed ED25519_VERIFIER)
PQ=$(deployed ML_DSA_VERIFIER)
ADMIN=$(deployed ADMIN)
TIMELOCK=$(deployed TIMELOCK)
AUCTION=$(deployed AUCTION)
USDC=$(deployed USDC)
CETES=$(stellar contract id asset "${NET[@]}" --asset "CETES:$CETES_ISSUER")
[ -x "$SIGN" ] || cargo build --quiet --release -p usance-sign

terms() {
  local collateral=$1 days=$2 initial=$3 maintenance=$4
  jq -nc --arg p "$USDC" --arg c "$collateral" --argjson d "$days" --argjson i "$initial" --argjson m "$maintenance" '{
    purchase_token: $p, collateral_token: $c, term_days: $d, rate_cap_ticks: 5000,
    min_funding: "1000000000", min_order: "100000000", bond_bps: 50,
    initial_margin_bps: $i, maintenance_margin_bps: $m, servicing_fee_bps: 30, repurchase_window: 86400,
    liquidation: {buf_bps: 12000, cut_bps: 9900, step: 60, tail: 3600, cusp_bps: 6000, penalty_bps: 500,
      starter_share_bps: 2000, dust: "100000000", cap: "1000000000000"}}'
}

schedule() {
  local collateral=$1 days=$2 every=$3 slots=$4 start=$5
  jq -nc --arg p "$USDC" --arg c "$collateral" --argjson d "$days" --argjson e "$every" --argjson n "$slots" \
    --argjson s "$start" --argjson h "$HOUR" '{
    purchase_token: $p, collateral_token: $c, term_days: $d,
    first: {commit_start: $s, commit_end: ($s + 20 * $h), reveal_end: ($s + 24 * $h)},
    every: $e, open_ahead: $h, slots: $n}'
}

NOW=$(curl -sf "https://horizon-testnet.stellar.org/ledgers?order=desc&limit=1" | jq -r "._embedded.records[0].closed_at | fromdateiso8601")
START=$(((NOW / HOUR + 2 + DELAY * 6 / HOUR) * HOUR))
declare -a FUNCTIONS ARGS SALTS
for spec in "$CETES 12000 11000" "$(deployed TUSDY) 10500 10250" "$(deployed TBENJI) 10500 10250" "$(deployed TUSDM1) 10500 10250"; do
  read -r collateral initial maintenance <<<"$spec"
  for term in "7 $DAY 183" "28 $WEEK 27" "91 $WEEK 27"; do
    read -r days every slots <<<"$term"
    FUNCTIONS+=(set_market)
    ARGS+=("$(encoded "$AUCTION" set_market --terms "$(terms "$collateral" "$days" "$initial" "$maintenance")")")
    FUNCTIONS+=(add_schedule)
    ARGS+=("$(encoded "$AUCTION" add_schedule --schedule "$(schedule "$collateral" "$days" "$every" "$slots" "$START")")")
  done
done
for i in "${!ARGS[@]}"; do
  SALTS+=("$(openssl rand -hex 32)")
  log "queued ${FUNCTIONS[$i]} $i: $(send "$(queue admin "$ADMIN" "$AUCTION" "${FUNCTIONS[$i]}" "${ARGS[$i]}" "${SALTS[$i]}")")"
done
last=$((${#ARGS[@]} - 1))
wait_for "$(operation "$AUCTION" "${FUNCTIONS[$last]}" "${ARGS[$last]}" "${SALTS[$last]}")"
for i in "${!ARGS[@]}"; do
  log "executed ${FUNCTIONS[$i]} $i: $(send "$(carry_out "$AUCTION" "${FUNCTIONS[$i]}" "${ARGS[$i]}" "${SALTS[$i]}")")"
done
log "12 markets and calendars: the 7-day term opens daily for 183 days, 28 and 91 days weekly for 27 weeks, from $START"

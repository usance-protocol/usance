#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

DISTRIBUTOR=${1:?usage: faucet.sh <distributor public key> [float per asset]}
FLOAT=${2:-1000000}
HORIZON=https://horizon-testnet.stellar.org

[[ "$DISTRIBUTOR" =~ ^G[A-Z2-7]{55}$ ]] || { echo "not a Stellar account: $DISTRIBUTOR" >&2; exit 1; }

line() {
  curl -fsS "$HORIZON/accounts/$DISTRIBUTOR" |
    jq -r --arg code "$1" --arg issuer "$2" \
      '.balances[] | select(.asset_code == $code and .asset_issuer == $issuer) | "\(.balance) \(.is_authorized)"'
}

for spec in "tUSDY usance-tusdy-issuer" "tBENJI usance-tbenji-issuer" "tUSDM1 usance-tusdm1-issuer"; do
  read -r code key <<<"$spec"
  issuer=$(stellar keys address "$key")
  state=$(line "$code" "$issuer")
  [ -n "$state" ] || { echo "the distributor has no $code trustline yet; start the API first" >&2; exit 1; }
  read -r balance authorized <<<"$state"
  if [ "$authorized" != "true" ]; then
    stellar tx new set-trustline-flags "${NET[@]}" --source "$key" \
      --trustor "$DISTRIBUTOR" --asset "$code:$issuer" --set-authorize >/dev/null
    log "faucet: approved the distributor's $code holding"
  fi
  whole=${balance%%.*}
  if [ "$whole" -lt "$FLOAT" ]; then
    top=$((FLOAT - whole))
    stellar tx new payment "${NET[@]}" --source "$key" --destination "$DISTRIBUTOR" \
      --asset "$code:$issuer" --amount "$((top * 10000000))" >/dev/null
    log "faucet: sent $top $code to the distributor"
  fi
done

BENJI=$(stellar keys address usance-tbenji-issuer)
weight=$(curl -fsS "$HORIZON/accounts/$BENJI" | jq -r --arg key "$DISTRIBUTOR" '[.signers[] | select(.key == $key) | .weight][0] // 0')
if [ "$weight" != "1" ]; then
  stellar tx new set-options "${NET[@]}" --source usance-tbenji-issuer \
    --master-weight 2 --low-threshold 1 --med-threshold 2 --high-threshold 2 \
    --signer "$DISTRIBUTOR" --signer-weight 1 >/dev/null
  log "faucet: the distributor can approve tBENJI holders and nothing more"
fi
curl -fsS "$HORIZON/accounts/$BENJI" | jq -c '{thresholds, signers: [.signers[] | {key: .key[0:6], weight}]}'

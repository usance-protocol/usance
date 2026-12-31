#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

. scripts/testnet/lib.sh

OZ_REV=c7e9cc845ccffc21a4caf24fca02eb84727db66f
OZ=target/oz-$OZ_REV

if [ ! -d "$OZ" ]; then
  git clone --quiet https://github.com/OpenZeppelin/stellar-contracts "$OZ"
  git -C "$OZ" checkout --quiet "$OZ_REV"
fi
for package in multisig-account-example multisig-spending-limit-policy-example \
  multisig-recipient-guard-policy-example; do
  stellar contract build --manifest-path "$OZ/Cargo.toml" --package "$package" --out-dir "$WASM" >/dev/null
done

ACCOUNT_HASH=$(stellar contract upload "${NET[@]}" --source "$PAYER" --wasm "$WASM/multisig_account_example.wasm" 2>/dev/null)
SPENDING=$(deploy multisig_spending_limit_policy_example)
RECIPIENTS=$(deploy multisig_recipient_guard_policy_example)
if [ "$KEEP" -gt 0 ]; then
  for id in "$SPENDING" "$RECIPIENTS"; do
    extended --contract-id "$id" >/dev/null
    extended --wasm-hash "$(stellar contract info hash "${NET[@]}" --contract-id "$id")" >/dev/null
  done
  extended --wasm-hash "$ACCOUNT_HASH" >/dev/null
fi
log "account code $ACCOUNT_HASH; spending limit policy $SPENDING; recipient guard policy $RECIPIENTS"
printf '{"accountWasmHash":"%s","spendingLimitPolicy":"%s","recipientGuardPolicy":"%s"}\n' \
  "$ACCOUNT_HASH" "$SPENDING" "$RECIPIENTS"

# ADR: Run the Testnet vault on Blend's Testnet v2.1 pool, with Blend's test USDC

- Status: Accepted
- Date: 2026-12-25
- Decided by: Signor1, 2026-12-25 (chose this option in the build session)

## In plain words

On Testnet, Usance will lend Blend's test USDC instead of Circle's, and the lend vault will use Blend's own Active Testnet pool. That pool runs exactly the code the vault is tested against, and its USDC really earns interest, so Testnet shows the vault working with real yield. Testers get the USDC from Blend's faucet. The live network is unaffected: there the purchase token is Circle's USDC, as before.

## Context

`ADR-2026-12-24-lend-vault.md` planned our own Blend pool lending Circle's Testnet USDC. Two facts, checked on Testnet on 25 Dec 2026, change that plan:

- **Our own pool would earn nothing.** A Blend v2 pool reaches Active only with a backstop of Comet BLND:USDC LP worth k = BLND^0.8 × USDC^0.2 ≥ 100,000 (blend-utils `get-backstop-threshold.ts`). Without it, our pool would sit On-Ice: deposits and withdrawals work, but there is no borrowing and no yield.
- **Blend already runs a suitable pool.** Its Testnet v2.1 pool `CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q`, read from the v2.1 backstop's `reward_zone`:
  - It is Active (status 1).
  - Its Wasm hash is `a41fc53d…`, the pool vendored in `contracts/lend_vault/blend`. Its backstop's hash is also the vendored one (`c1f4502a…`).
  - Its USDC reserve (index 3) is `CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU`, the asset `USDC:GATALTGTWIOT6BUDBCZM3Q4OQ4BO2COLOAZ7IYSKPLC2PMSOPPGF5V56`. About 116,000 is supplied and 96,600 borrowed, and the b-rate is 1.0224.
- **Blend's faucet pays it.** The faucet (`getAssets?userId=`) returns an issuer-signed transaction that adds trustlines and pays 1,000 USDC, 5,000 BLND, 0.5 wETH and 0.05 wBTC. The account co-signs it.
- **The classic order book cannot.** It has no sellers of this USDC for XLM, so a path payment cannot buy it.

## Decision

1. **Testnet purchase token:** Blend's test USDC, `CAQCFV…`, for every Usance Testnet market, the lend vault and the e2e runs. Testnet deployments are redeployed with it; nothing migrates.
2. **Vault on Testnet:**
   - `pool` is Blend's Testnet v2.1 pool.
   - `blnd` is `CB22KRA3YZVCNCQI64JQ5WE7UY2VAV7WFLK6A2JN3HEX56T2EDAFO7QF`.
   - The supply cap is 1,000,000 USDC, set through the timelock.
3. **Price of USDC on Testnet:**
   - The oracle guard keeps Reflector's FX feed and Chainlink's USDC/USD feed (quorum 2).
   - It drops the Reflector DEX source, which prices Circle's contract, not this one.
4. **Funding test accounts:** the e2e scripts call Blend's faucet for each account and co-sign its transaction. The site's Testnet page sends testers to the Blend faucet. We never relay the faucet for other people.
5. **Labels:** the site calls it "Testnet USDC (Blend test issuer)" wherever the issuer shows.

## Consequences

- **Real yield on Testnet:** the vault runs against Blend's real code with real interest, in a pool Blend maintains.
- **No BLND on Testnet:** this pool has no emissions on USDC supply. The USDC b-token (id 7) has none, and its only stream, on wETH borrowing, ended at 1,791,473,797. BLND pass-through stays proven by the unit tests against a local emitter and backstop.
- **Blend controls the pool:** its admin can change reserve settings, and a Testnet reset replaces it. The deploy script reads the pool and checks its Wasm hash before it deploys the vault.
- **The live network is unchanged.** Choosing a live pool stays an open item in the lend-vault ADR.

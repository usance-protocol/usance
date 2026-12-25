# ADR: Lend vault, so lender cash earns between auctions

- Status: Accepted
- Date: 2026-12-24
- Decided by: Signor1, 2026-12-25

## In plain words

Today a lender's USDC sits idle in the wallet until an auction opens, and it goes idle again once a loan is repaid. With this change a lender deposits once into the lend vault. The vault keeps the USDC in a Blend pool, where it earns Blend's variable rate. The lender also leaves sealed offers, each with its own hidden minimum rate, for the auctions ahead. When an auction opens, the vault takes just that offer's USDC out of Blend and commits it. Whatever is not lent, and every repaid loan, goes straight back into Blend. No one sets a rate for anyone else, and the lender can leave at any time, subject only to Blend having cash to pay out.

## Context

- Gap 1 in `docs/research/2026-12-24-market-gaps-study.md`: idle cash is where Term lost lenders and Midnight kept them.
- The auction escrows funds at commit (`commit_offer` transfers USDC), so clearing never depends on anyone's later payment. That property must survive.
- The commitment binds `auction_id` (`contracts/auction/src/commitment.rs`). An offer left for a future auction cannot know its id, so the commitment needs a key that is known in advance.
- `settle` pays an offer's unfilled USDC and bond back to the order's owner and mints claim tokens to it. `locker.redeem` needs the holder's authorisation.

## References read

| Source (at commit)                                                                                                                       | What we adopt                                                                                                              | What we change and why                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Term `yearn-v3-term-vault` `Strategy.sol` `_submitOffer`, `_redeemRepoTokens` (`a85bb14`)                                                | Withdraw from the yield source only at commit, for that offer; return unfilled cash and matured loans to the yield source. | Term's manager (`onlyManagement`) sets one rate for every depositor, and its governance was exploited for about $8.5M. Here each lender seals their own rate; the vault has no manager and no rate setting.           |
| Morpho Midnight `BlueBuyCallback.sol` `onBuy`, `buyerAssetsBound` (`b0a79e7`)                                                            | Unmatched lender money earns until it is needed; a take is capped by what the yield source can pay out right now.          | Midnight pulls the money in the same transaction as the match. Our auction clears every order at once, so a failed pull would break clearing for everyone. We pull at commit, where a failure affects one order only. |
| Blend v2 `pool/src/pool/actions.rs` `apply_withdraw`, `pool.rs` `require_action_allowed` (`0bf9b74`)                                     | Supply and withdraw through `submit`. Withdrawals work at every pool status.                                               | A withdrawal fails with `InvalidUtilRate` at 100% utilisation. A commit then fails and the keeper retries; nothing in the auction waits on Blend.                                                                     |
| DeFindex `strategies/blend/src/blend_pool.rs` `supply`, `withdraw` (`a0fcabf`)                                                           | Measure b-tokens minted and burnt from the balance before and after.                                                       | Nothing.                                                                                                                                                                                                              |
| OpenZeppelin `packages/tokens/src/vault/storage.rs` (`bb10b0a`)                                                                          | Round every conversion against the caller.                                                                                 | We issue no vault shares. Each lender's Blend b-tokens are recorded one for one, so Blend's own exchange rate carries the yield and there is no share price to inflate.                                               |
| Blend v2 `pool/src/emissions/distributor.rs` `update_emission_data`, `update_user_emissions`; `pool/src/contract.rs` `claim` (`0bf9b74`) | A running index of emissions per unit of balance, settled for a user whenever their balance changes.                       | The index runs over b-tokens the vault holds for lenders, not over Blend's reserve supply.                                                                                                                            |
| DeFindex `strategies/blend/src/lib.rs` `harvest`, `blend_pool.rs` `perform_reinvest` (`a0fcabf`)                                         | The vault claims BLND from Blend for its own address.                                                                      | We do not swap BLND on a DEX or reinvest it. Lenders receive BLND itself, so the vault needs no router, no minimum price and no keeper-only role.                                                                     |

## Options

1. **Leave it to lenders** (today). Idle cash, the gap Term died of.
2. **Park escrowed USDC in Blend during an auction.** It earns for at most a day, and every settlement and refund would depend on a Blend withdrawal succeeding. Rejected.
3. **A pooled vault with a manager who bids for everyone** (Term). One rate for all, and a governance target. Rejected.
4. **A lend vault with per-lender b-token records and per-lender sealed standing offers.** Chosen.

## Decision

1. **New contract `lend_vault`.**
   - One vault per (purchase token, Blend pool), both fixed at construction.
   - A new pool means a new vault, so the pool can never be swapped under depositors.
   - A supply cap is set by the admin through the timelock. The guardian can pause new deposits, new offers and commits.
   - Never pausable: withdraw, collect, redeem, taking claim tokens out and claiming BLND.
2. **Balances:**
   - `deposit` supplies to Blend and records the exact b-tokens minted to the lender.
   - `withdraw` burns the lender's b-tokens through Blend and pays the USDC out.
   - The vault's own token balance never counts toward anyone's balance, so donations change nothing.
3. **Standing offers:**
   - `queue_offer(lender, schedule_id, slot, amount, commitment, sealed)`, lender only, at most 26 queued per lender. `cancel_queued` works until committed.
   - The rate stays sealed in the commitment. `sealed` is the timelock ciphertext from `ADR-2026-12-24-timelock-reveal.md`.
4. **Commit, by anyone:**
   - `commit_queued(lender, schedule_id, slot)` checks that the slot is open and in its commit window.
   - It burns the lender's b-tokens for the amount plus bond, rounded up, and withdraws that amount from Blend.
   - It then calls `commit_offer` with the vault as the order's owner.
   - If Blend cannot pay, the call fails and nothing changes.
5. **Collect, by anyone:**
   - `collect(lender, auction_id, order_id)` runs once the order is settled or refunded.
   - It reads the result from the auction's views (`order`, `filled`, `result`) and the shared maths library, so it works whoever called `settle`.
   - It credits the lender's claim units and puts the returned USDC back into Blend as b-tokens.
   - It is bounded to the lender's own orders, at most 26 open at once.
6. **Maturity, by anyone:** `redeem_matured(lender, series_id)` redeems the lender's claim units through `locker.redeem` and re-supplies the USDC. `take_claims(lender, series_id)` lets the lender take their claim tokens out in kind. At most 32 open series per lender.
7. **Auction change, shared with the next ADR:**
   - The commitment's auction key becomes `(schedule_id, slot)` for calendar auctions and stays `auction_id` for one-off auctions.
   - The domain tag becomes `usance.commit.v2`.
   - Each slot opens once, so replay protection is unchanged.
8. **Off chain:**
   - The keeper gains `commitQueued`, `collect` and `redeemMatured` jobs.
   - The indexer folds the vault's events.
   - The SDK builds queued offers, including commitments and ciphertexts, in the browser.
9. **BLND emissions, passed through per lender:**
   - `claim_emissions()`, by anyone, calls Blend `claim` for the vault's b-token reserve with the vault as recipient and adds what arrives to a running index of BLND per b-token held.
   - Each lender's accrued BLND is settled against the index before every change to their b-tokens (deposit, withdraw, commit, collect, redeem), so the cost is constant whatever the number of lenders.
   - b-tokens that left for an offer earn nothing while away, as Blend pays nothing on them.
   - `claim_blnd(lender)`, lender only, pays the accrued BLND, rounded down. It is never pausable.
   - The vault keeps no share of the BLND and never sells it.

## Consequences

- **Tests, red then green:**
  - b-token conservation, randomised over deposits, commits, partial fills, refunds, redemptions and withdrawals.
  - Rounding at every step, always against the lender.
  - A donation to the vault changes no balance.
  - A commit at Blend's 100% utilisation fails cleanly.
  - `collect` gives the same result whether the keeper or the vault settled.
  - A lender cannot act on another lender's records.
  - Each pause leaves every exit open.
  - The 27th queued offer and the 33rd series are refused.
  - Two keepers race one commit.
  - BLND paid out never exceeds BLND claimed, and a lender who joins after an emission receives none of it.
  - Then a full lifecycle on Testnet.
- **Blend becomes a dependency:**
  - A Blend loss reduces every vault lender's b-token value, as it would for any Blend supplier.
  - At full utilisation, withdrawals wait for Blend borrowers to repay.
  - The site and docs must say both plainly.
- **Testnet:** Blend's Testnet pools lend Blend's own mock USDC, so we create a Blend v2 pool with Circle Testnet USDC through `poolFactoryV2`.
- **Scope:** the audit scope grows by one contract, and the auction's commitment format changes, so the SDK and the web app follow.

## Open items

- Whether our Testnet pool can reach Active (needs a backstop of Testnet BLND:USDC LP) or stays On-Ice, which means supply only and no yield.
- The governance rule for choosing a live-network pool, and its supply cap.
- Testnet BLND: emissions reach only pools in the backstop's reward zone (backstop `add_reward`, `reward_zone`), which our Testnet pool is not expected to join. Pass-through is proven in unit tests against a local Blend set-up with emissions, and the site does not show Testnet BLND earnings.

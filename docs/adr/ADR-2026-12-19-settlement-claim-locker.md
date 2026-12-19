# ADR: Settlement, claim token and locker core

- Status: Proposed
- Date: 2026-12-19
- Decided by: Signor1

## In plain words

After an auction clears, each matched order has to be turned into a loan. The lender gets a token that says "the protocol owes me this much at maturity". The borrower gets the USDC, and their collateral moves into a vault (the locker) that also records what they owe. This record decides how that hand-over works, how a borrower repays, and how a lender cashes the token in. Liquidation of borrowers who do not pay is the next record, not this one.

## Context

The auction contract can commit, reveal, clear and refund. Matched orders stay locked in it because `settle` does not exist. PRD sections 6.4 and 6.5 describe settlement, repayment and redemption. The reference is Term Finance's `TermRepoServicer.sol`, read for this record:

- `fulfillBid`: collateral goes to the collateral manager, the borrower's ledger entry grows by the repurchase price, the servicing fee is taken from the proceeds.
- `_repay`: allowed until the end of the repurchase window, never above the amount owed, collateral unlocked when the debt reaches zero.
- `redeemTermRepoTokens`: opens after the window. Paid at par when enough was collected. Otherwise paid pro-rata with one fixed haircut, and only once no encumbered collateral remains.

## A flaw found in our own fills while designing this

The clearing library cuts each order at the marginal tick with `floor(amount × fill / total)`. The floors do not add up to the matched amount, and the two sides lose different dust. If borrowers' fills add up to more than lenders' fills, the contract owes more USDC than it holds and the last order cannot settle.

Fix: fill by position, not by size alone. Each order records the amount already revealed at its tick when it was revealed (`tick_offset`). Its fill at the marginal tick is

`floor((offset + amount) × fill / total) − floor(offset × fill / total)`

These terms telescope, so the fills on each side add up to the matched amount exactly, and every order is within one base unit of its exact pro-rata share. No loop is needed. This changes `offer_fill` and `bid_fill` in `libs/clearing` and adds one field to `Order`.

With exact principal, interest is safe by rounding direction: lender claims round down and borrower debts round up, so total debt is never below total claims.

## Decision

### Contracts

| Contract      | Holds                                                     | New in this record                                         |
| ------------- | --------------------------------------------------------- | ---------------------------------------------------------- |
| `auction`     | Funds of orders not yet settled, bond and fee reserve     | `settle`, `set_locker`, series parameters in config        |
| `locker`      | Collateral of live loans, repayments, the debt ledger     | New                                                        |
| `claim_token` | Nothing. One SEP-41 token per series, admin is the locker | New, built on OpenZeppelin `fungible` at the pinned commit |

One auction is one series. The series id is the auction id.

### Dates

- Value date = the auction's `reveal_end`. Maturity = `reveal_end + term_days × 86,400`. Both are known when the auction is created.
- Repurchase window end = maturity + `repurchase_window` (a new config value, 24 hours by default).
- Interest is always for the full `term_days`, however late an order is settled.

### Auction changes

- `set_locker(locker)`: admin, once. `create_auction` fails until it is set.
- Config gains `servicing_fee_bps`, `maintenance_margin_bps` and `repurchase_window`. They are copied into the series at clearing, so parameters cannot change under a live loan.
- `clear`, when it succeeds, calls `locker.open_series`, which deploys the claim token. If that call fails, `clear` fails and the guardian can cancel the auction, which refunds everyone. Opening the series later, at first settlement, would leave matched orders with no way out if it failed.
- `settle(auction_id, order_id)`: anyone can call it, at any time after clearing, and it cannot be paused.
  - Offer: mints claim tokens with face `floor(fill × (1 + rate × days / 360))`, refunds the unfilled USDC and the bond.
  - Bid: sends all of the bid's collateral to the locker, opens a debt of `ceil(fill × (1 + rate × days / 360))`, pays the borrower `fill − fee`, returns the bond. `fee = ceil(fill × fee_rate × days / 360)` goes to the auction's reserve.
  - A revealed order with no fill gets everything back.
- A bid can be settled after maturity. The borrower then owes at once. Anyone could have settled it earlier, so lenders are never left holding claims with no debt behind them.

### Locker

Only the auction contract can call the first three.

- `open_series(id, params)`: stores the series and deploys its claim token from a stored Wasm hash.
- `open_obligation(series, borrower, debt, collateral)`: one ledger entry per borrower per series. Several bids by one borrower add up, as in Term.
- `mint_claim(series, to, face)`.
- `repay(series, borrower, payer, amount)`: any payer, until the window ends, never more than is owed. When the debt reaches zero the collateral goes back to the borrower in the same call.
- `add_collateral(series, borrower, from, amount)`: anyone, any time before the debt is closed.
- `withdraw_collateral(series, borrower, amount)`: the borrower only. What remains must be worth at least the initial margin on the outstanding debt. If the oracle fails, the withdrawal is refused.
- `redeem(series, holder, amount)`: after the window ends. Burns the holder's tokens with the holder's own authorisation (standard SEP-41 `burn`; the locker has no power to burn anyone's tokens).
  - Paid at par when collected repayments cover every outstanding claim.
  - Otherwise refused until every unpaid debt has been liquidated. The pro-rata rule and its fixed haircut come with the liquidation record.
- Views: `series`, `obligation`, `health`, `claim_token`.

Nothing in the locker can be paused in this record. Liquidation brings its own breaker.

The locker counts what it is owed in its own ledger, never from its token balance, so sending tokens to it directly changes nothing.

### Differences from the PRD and from Term

- PRD 6.4 says collateral above initial margin is released at settlement. Here all of it moves to the locker and the borrower withdraws the excess. Releasing at settlement needs a price, and a failed price feed could then block settlement.
- Term sends collateral to its manager when the bid is placed. Ours moves at settlement, as decided in the auction record.
- Term allows redemption only after a separate redemption time. Ours opens when the repurchase window ends.
- The registry contract is not needed for this step, because each auction carries its own parameters. Whether it is needed at all is decided when listings and caps are built.

## Tests planned

Few and whole, as agreed: a full loan from auction to redemption at par; conservation across all three contracts under random orders, settle order and repayments (every token is in exactly one place, total debt never below total claims, fills add up to the matched amount); and attacks: settling twice, settling for someone else's benefit, calling the locker's auction-only functions directly, repaying too much or too late, withdrawing below margin or during an oracle outage, redeeming early, more than held, or twice, and direct token transfers to the locker.

## Risks that remain

- Until liquidation is built, a series with one unpaid borrower cannot be redeemed, and a borrower who misses the window cannot repay. This is a state between two pull requests, not a design that ships.
- The claim token is freely transferable. Whoever holds it at redemption is paid.
- If the collateral or USDC issuer freezes or claws back the locker's balance, the series is short and the contract cannot prevent it. Issuer flags are recorded at listing (PRD FR-1), which is built later.
- A fill now depends on reveal order by less than one base unit.

## Open items

- Measured in the test environment: `clear` with the token deployment reads 46 entries, writes 4 and uses 19.7 million instructions with 240 orders (4.8 million with 8). Still to measure on Testnet itself.
- Soroban SDK 30 refuses to build a contract without the Stellar CLI, so CI now installs it with the official `stellar/stellar-cli@v30.0.1` action, and the tests build the claim token Wasm before they run.
- Confirm by test that a contract cannot be re-entered during a token transfer on Soroban; state changes are written before transfers in any case.

# ADR: Liquidation and the oracle guard

- Status: Proposed
- Date: 2026-12-19
- Decided by: Signor1

## In plain words

Two things are missing before a loan is safe for the lender. First, when a borrower's collateral is no longer worth enough, or the borrower does not repay in time, the collateral has to be sold to pay the lenders. This record decides how: a sale whose price starts high and falls until someone buys. Second, every price the protocol uses comes from an outside price feed, and a wrong price is how lending protocols get drained. This record puts one small contract, the guard, between the feed and everything else, and decides what it refuses to pass on.

## Context

PRD 6.7 chooses a falling-price auction modelled on MakerDAO Liquidations 2.0. PRD 6.8 lists the oracle checks. Sources read for this record:

- MakerDAO `dss` on GitHub: `clip.sol` (`kick`, `redo`, `take`, `status`), `dog.sol` (`bark`), `abaci.sol` (`StairstepExponentialDecrease.price`).
- SEP-40 (`ecosystem/sep-0040.md`) and the Reflector contract README (`reflector-network/reflector-contract`).
- The live Reflector fiat feed on Testnet, contract `CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W`, read on Saturday 19 Dec 2026:

| Call                             | Result                                      |
| -------------------------------- | ------------------------------------------- |
| `decimals`                       | 14                                          |
| `resolution`                     | 300 seconds                                 |
| `base`                           | `Other("USD")`                              |
| `assets`                         | EUR, GBP, CHF, CAD, MXN, ARS, BRL, THB, XAU |
| `lastprice(Other("EUR"))`        | 107040000000000, timestamp 170 seconds old  |
| `prices(Other("EUR"), 4)`        | the same price at each 300-second step      |
| `history_retention_period`       | 86,400 seconds                              |
| `lastprice` for an unknown asset | nothing                                     |

On a Saturday the feed kept publishing a fresh timestamp with an unchanged price. So at weekends a staleness check passes while the price is really Friday's close. This answers part of PRD open item O-3 by observation; it is not documented by Reflector.

The address in Reflector's README example does not exist on Testnet. The one above was confirmed by calling it.

## Decision 1: the oracle guard

A contract `oracle_guard` implementing our `PriceOracle` interface: `price(base, quote)` returns the guarded price or a typed error. The auction and the locker already call this interface; today the tests use a mock.

Per collateral token the admin stores: the SEP-40 feed contract, the asset key in that feed, the expected decimals, the maximum age, the drop limit and its window, and the growth cap. The quote token must be registered as worth one unit of the feed's base: USDC is treated as 1 USD.

On every read, in this order:

1. Paused by the guardian for this token: error `Paused`.
2. The feed's `decimals()` differs from the stored value: error `DecimalsChanged`. This is the lesson of Term's April 2025 incident (PRD 6.8).
3. No price, or a price of zero or less: error `Unavailable`.
4. The price is older than the maximum age, or dated in the future: error `Stale`.
5. Drop breaker: the price has fallen more than the limit against the feed's own record from one window earlier (read with SEP-40 `price(asset, timestamp)`): error `Deviated`.
6. Growth cap, from Aave's capped price adapter: `cap = snapshot × (1 + yearly growth × time since snapshot)`. A price above the cap is returned as the cap. This is what turns a jump from $1.06 to $107 into $1.06 and a little.

The guard writes nothing on a read, so it has no state that can get stuck, and it works inside views.

What the errors do, with code that already exists: a new bid is refused; a bid being revealed is voided and refunded; a collateral withdrawal is refused; a liquidation cannot start or restart. Repaying, adding collateral, settling and redeeming never read a price.

Differences from the PRD:

- The drop breaker lifts by itself once the fall is older than the window. The PRD has it stay until someone reviews it. The guardian's pause covers the case that needs a human; an automatic latch would need a keeper to set it and a human to clear it.
- A second, independent feed is not built in this change; it gets its own record. This line first said that only one EUR feed exists on Testnet. That had not been checked and was wrong: on 20 Dec 2026 Chainlink and Reflector both price EURC there.
- A capped price is returned, not raised as an error, as in Aave.

## Decision 2: liquidation

In the locker, following Maker's three functions.

**Start** (`start_liquidation`, Maker's `bark` and `kick`). Anyone may call it when either:

- margin: the collateral's guarded value is below maintenance margin on the debt, or
- default: the repurchase window has ended and debt remains.

The whole position goes to sale: all the collateral as the lot, and a target of the debt plus a penalty. The borrower's ledger entry is closed; the borrower cannot repay during a sale but can buy in it like anyone else. A cap per series limits the total target under sale at once (Maker's `hole`).

**Price** (Maker's `StairstepExponentialDecrease`): `price = top × cut^(elapsed / step)`, where `top = guarded price × buf` at the start.

**Buy** (`take`). The buyer names a maximum amount of collateral and a maximum price, and pays USDC. The sale never collects more than its target. A partial purchase may not leave a target below the dust floor; the amount is trimmed so it does not, as in `clip.sol`. No callback into the buyer's contract is offered.

**Restart** (`redo`). Required when the sale has run longer than `tail` or the price has fallen below `cusp × top`. Anyone may call it; the price starts again from a fresh guarded price.

**Where the money goes**, in this order: the lenders, up to the debt; then the account that started the sale, up to its share of the penalty; then the protocol reserve. When the target is met, unsold collateral goes back to the borrower. When the collateral runs out first, the unpaid debt is recorded as a shortfall.

**Redemption with a shortfall** (Term's rule, read for the previous record). Once the window has ended and no debt and no sale remain in the series, the first redemption fixes one ratio, collected over claims, and every holder is paid that ratio of face. Until then a series that is short cannot be redeemed.

**Breaker** (Maker's `stopped`). The guardian sets a level: 1 no new sales, 2 no new sales or restarts, 3 no new sales, restarts or purchases. Nothing else in the locker is affected.

The liquidation parameters (`buf`, `cut`, `step`, `tail`, `cusp`, penalty, starter's share, dust, cap) are part of the auction's config and are copied into the series at clearing, like the margins.

The locker gains an admin, who can only withdraw the penalty reserve, and a guardian, who can only set the breaker.

Differences from the PRD and from Maker:

- PRD 6.7 says a margin liquidation sells only enough to restore initial margin. Here the whole debt goes to sale and the surplus collateral is returned. Working out "enough" needs an assumed sale price, and a falling-price sale exists so that no price has to be assumed. The cost to the borrower is a penalty on the whole debt, not on a part.
- Maker pays the keeper by minting DAI when the sale starts, a flat `tip` plus a share `chip`. We cannot mint USDC, so the starter is paid from the penalty as it comes in, after the lenders, and there is no flat tip. Restarting a sale is not paid.
- Maker has a global cap across collaterals as well. Ours is per series only.
- Maker keeps a list of active sales on chain. Ours are found from events, because the list is unbounded.
- Maker rounds its power function half up. Ours rounds down, so the buyer's price is never above the curve.

## Found while building (20 Dec 2026)

Two flaws in the settlement code already on `main`, each reproduced by a failing test before it was fixed:

1. **Early redemption.** `redeem` compared collected repayments with the claims minted so far. If a lender's matched order was not settled yet, its claim did not exist, so another holder could be paid at par and leave the late lender with the loss. With shortfalls it would be worse: an unsettled borrower has no debt on the ledger, so the loss ratio could be fixed too low. The locker now receives the matched principal when the series opens and counts the principal settled on each side. Nothing is redeemed until both sides equal it, which is exact because fills add up to the matched amount. Anyone can settle the missing orders.
2. **Blocked settlement.** `settle` paid the owner directly. An owner who cannot receive the token, for example after removing their trustline, made it fail every time. Their order would stay unsettled, and after the fix above that would block the whole series. Payments to owners, borrowers and starters are now held for them when the transfer fails, and collected with `withdraw_held`. A caller cannot force this: Soroban aborts the whole call when a footprint or budget is too small.

Changes to the decision above that follow from building it:

- The sale cap does not apply when no other sale is open. Otherwise a single loan larger than the cap could never be sold.
- An auction is refused when `buf x cusp` is one or more, because such a sale would restart before its price ever fell below the guarded price.
- `set_feed` runs every check against the live feed and refuses a feed that fails one. This matters for the drop window: Reflector tracks only the last 256 updates (`oracle/src/prices.rs`), so a 300-second feed answers for about 21 hours, although `history_retention_period` says 24.
- If the feed has no record exactly one window ago, the guard gives no price until it does.

Guard run against the live feed: contract `CDHPY6I47WVGVZWKJOODRHIX545UQJQMBUJ2MFMKS7HUOULGVKKHKQXA` on Testnet, a throwaway deployment, 20 Dec 2026. It returned 107040000000000 with 14 decimals, equal to the feed, and refused a configuration with 7 decimals and one with a 23-hour window.

## Tests planned

A margin liquidation and a default liquidation run end to end, one with a surplus and one with a shortfall and a pro-rata redemption. Attacks: starting a sale on a healthy loan, buying above the lot or the target, leaving dust, buying when a restart is due, restarting early, each breaker level, a stale, paused, changed-decimals or crashed feed, a price spike against the cap, a price fall against the breaker. The random conservation test is extended with price paths and sales. The guard is also run once against the live Testnet feed.

## Risks that remain

- USDC is assumed to be worth one dollar. A USDC depeg is not seen.
- At weekends the feed's price is Friday's close with a fresh timestamp. A gap at Monday's open reaches the protocol in one step; the drop breaker is the only defence.
- While the feed is down or the breaker is tripped, no sale can start or restart, so a falling position cannot be closed until it clears.
- If nobody buys, the sale restarts for ever and lenders wait. The falling price is the incentive; there is no backstop buyer.
- The guard's admin chooses the feed. A wrong feed address is a wrong price.

## Open items

- Parameter values. The defaults will be Testnet proposals, not a risk review.
- Reflector's free feeds update every 300 seconds. Whether that is fast enough for the collateral listed is a risk question, not a code one.

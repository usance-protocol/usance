# ADR: Reference term rate from cleared auctions

- Status: Accepted
- Date: 2026-12-20
- Decided by: Signor1

## In plain words

Every auction that clears sets one interest rate for one term. This record adds a contract that keeps the recent results and publishes one reference rate per term: the rate at which half of the recent lending was done below it and half above. It is the same rule the New York Fed uses for SOFR. Nothing in Usance moves money on this rate. It is published so that people and other contracts can see what a term costs on chain.

## Context

PRD section 6.9 and FR-6 ask for `term_rate(tenor)` and `last_auction(tenor)`. The auction stores a `ClearingResult` (`rate_tick`, `matched`) in `clear`, and its config holds `term_days` and `reveal_end`. It does not store when `clear` ran. Only the admin can create an auction, but anyone can bid or offer in one.

## References read

| Source                                                                                                 | What we adopt                                                                                                                                                                                                                                                | What we change and why                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New York Fed, "Additional information about reference rates" (read 20 Dec 2026; page dated 5 Oct 2026) | The volume-weighted median: order by rate, sum volumes, take "the rate associated with the trades at the 50th percentile of dollar volume". Its two worked examples (25 bp and 15 bp) become tests. Rounding to the nearest basis point. Publish the volume. | The Fed's data are individual trades; ours are auctions, each with one rate for all its volume. The Fed removes trades that look non-arm's-length or are between affiliates; we cannot see affiliation on chain, so we cap weight instead (below).   |
| Same page, contingency                                                                                 | When data are missing the Fed uses the last available data adjusted by a survey, or in extraordinary cases the prior day's rate.                                                                                                                             | There is no survey on chain. The feed gives no rate when the window is too thin, and `last_auction` shows the latest result with its time, so a caller decides what to do with an old value. The Fed states no minimum volume; ours is our own rule. |
| Same page, 20% specials trim                                                                           | Not adopted.                                                                                                                                                                                                                                                 | It removes bilateral trades priced low because a specific bond was wanted. A cash loan against a listed token has no such specials.                                                                                                                  |
| New York Fed SOFR page                                                                                 | SOFR, BGCR and TGCR are separate rates by collateral set.                                                                                                                                                                                                    | One feed contract per index, each listing the collateral tokens it counts. A loan against CETES and one against XLM are not the same price of money.                                                                                                 |
| `contracts/auction/src/contract.rs` `clear`, `result`, `auction`                                       | The clearing rate in whole basis-point ticks, matched volume, term and reveal end.                                                                                                                                                                           | A new read-only view on the auction returns just these fields, so the feed depends on one small interface and not on the auction's internal types.                                                                                                   |

## Options

1. **The auction pushes each result into the feed.** The auction would then call another contract during `clear`, and a feed fault could stop clearing. Rejected.
2. **The admin writes the rate.** Trusts one key with the number. Rejected.
3. **Anyone records a cleared auction; the feed reads it from the auction.** No one can write a rate, only point at an auction the auction contract says has cleared. Chosen.

For weighting:

1. **By matched volume, as SOFR.** On chain, someone who bids and offers against themselves pays only the servicing fee on that volume (30 bp a year in our Testnet settings, so about 0.0008% for a one-day loan). They could swamp the median cheaply.
2. **One vote per auction.** Ignores size, so a tiny auction counts as much as a large one.
3. **By volume, capped per auction.** Chosen. Volume counts up to a cap set per feed, so one auction cannot outweigh the rest by size alone, and a minimum number of auctions is required.

## Decision

A new `rate_feed` contract. One deployment is one index.

**Setup (admin, at construction):** the auction contract, the purchase token, up to 8 collateral tokens it counts, `lookback` in seconds, `weight_cap` in purchase-token units, `min_auctions` and `min_volume`.

**`record(auction_id)`, anyone.** Reads the auction's new view. Refused unless the auction cleared, its purchase and collateral tokens match the feed, it was not recorded before, and its reveal end is inside the lookback. Stores `(rate_tick, matched, reveal_end)` under its `term_days`. Each term keeps the most recent 32 entries; the oldest is dropped. The reveal end is the time of the observation, because bids are fixed at that moment and the auction does not store when it was cleared.

**`term_rate(term_days)`.** Takes the entries whose reveal end is within `lookback` of now, weights each by `min(matched, weight_cap)`, sorts them by rate and returns the lowest rate at which twice the cumulative weight reaches the total weight. This reproduces both of the Fed's examples. Ticks are whole basis points, so no further rounding happens. It returns the rate, the counted volume, the number of auctions and the latest reveal end. If fewer than `min_auctions` entries or less than `min_volume` weight are in the window, it returns an error, not a stale number.

**`last_auction(term_days)`.** The most recent entry, with its reveal end, so its age is visible.

Work is bounded: at most 32 entries are read and sorted per call, and `record` touches one term.

The auction gains one view, `observation(auction_id)`, returning the tokens, term, reveal end, rate tick and matched volume of a cleared auction. Its trait goes in the `interfaces` crate. Only `contract.rs` in the feed calls the auction; the median is a pure function in its own module.

## Consequences

- A cleared auction nobody records is missing from the rate. The keeper records each one after clearing.
- The rate can still be moved by someone who pays: up to `weight_cap` per auction they run against themselves, across several auctions. The cap and `min_auctions` set that price; they do not remove it. This is why no Usance contract uses the rate to move money, and its documentation will say so.
- A term with few auctions gives no rate. That is intended.
- Tests: the Fed's two examples; equal weights at the exact half; the cap limiting a large auction; the window dropping old entries; refusal of a failed, cancelled, foreign-token, duplicate and too-old auction; the 33rd entry dropping the oldest; a self-matched auction at an extreme rate failing to move the rate past its capped weight; the thin-window error.

## Open items

- `lookback`, `weight_cap`, `min_auctions` and `min_volume` for Testnet are proposals made at deployment, not a review.
- Whether to publish the 25th and 75th percentiles as the Fed does. Left out to keep the first version small.

# ADR: Auction order book and clearing

- Status: Proposed
- Date: 2026-12-18
- Decided by: Signor1

## In plain words

Bids and offers are sealed, then revealed. Every revealed order adds its amount to a running total kept per interest-rate step. When the reveal window ends, anyone can ask the contract to find the one rate where the most money matches. The contract finds it without ever going through the orders one by one, so an auction cannot become too big to clear.

## Context

PRD sections 6.1 to 6.4 and FR-2. This record fixes how orders are stored and how the clearing rate is computed. Settlement into claim tokens and obligations is decided with the `claim_token` and `locker` records.

## References read

| Source                                                                  | What we adopt                                                                                               | What we change and why                                                                                                                                 |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Term Finance `TermAuction.sol`, `_calculateClearingPrice`               | The objective: maximise `min(cumulative bids, cumulative offers)`; the midpoint of the marginal rates       | Term walks two sorted arrays and caps each side at 150 tenders. We keep totals per tick in a tree, so clearing cost does not grow with the order count |
| Term Finance `TermAuction.sol`, `_assignBids`, `_assignOffers`          | Full fill inside the margin, pro-rata at the marginal price                                                 | One stored ratio applied at settlement, instead of a loop over tenders at clearing                                                                     |
| Ajna `Deposits.sol`, `unscaledAdd`, `prefixSum`, `findIndexAndSumOfSum` | Tree of `SIZE = 8192`, 1-based indices, update by `index += lsb(index)`, search by descending from bit 4096 | No `scaling` array: Ajna uses it to apply interest to ranges, and our totals never change after reveal                                                 |
| Gnosis EasyAuction (PRD 6.4)                                            | Pull-based settlement per order, minimum funding threshold                                                  | None                                                                                                                                                   |

## Options

1. Sorted arrays walked at clearing (Term).
2. A tree of totals per tick, searched at clearing (Ajna's structure applied to an auction).

## Decision

Option 2.

**Ticks.** One tick is 1 basis point. Valid ticks are `0..=rate_cap_ticks`, and `rate_cap_ticks < 8192`.

**Trees.** Two trees per auction, one per side, each node a persistent entry keyed by `(auction_id, side, node_index)`. Only touched nodes exist. A reveal adds the order amount at its tick: at most 14 node writes.

- Offer tree: amount stored at index `tick + 1`, so `prefix(r + 1) = S(r)`, the offers willing to lend at `r` or below.
- Bid tree: amount stored at index `tick + 2`, so `prefix(r + 1)` is the bids with limit below `r`, and `D(r) = total_bids − prefix(r + 1)`. The highest valid tick is therefore 8190.

**Finding the crossing.** `S(r) >= D(r)` is the same as `offer_prefix(r + 1) + bid_prefix(r + 1) >= total_bids`. The left side never decreases in `r`, so the lowest such tick `r1` is found by one descent over both trees together: 14 steps, one node read per tree per step. This replaces the PRD's "binary search with two prefix sums per step", which would read about 340 entries and break the 200-read limit.

**Matched volume.** `V* = max(D(r1), S(r1 − 1))`, with `S(−1) = 0`.

**Marginal ticks.** The marginal offer tick is the lowest tick `m_o` with `S(m_o) >= V*`. The marginal bid tick is the highest tick `m_b` with `D(m_b) >= V*`. Each is one more descent. They are also the first and last tick that achieve `V*`.

**Clearing rate.** `floor((m_o + m_b) / 2)`: the midpoint of the marginal offer and the marginal bid, which is Term's rule.

**Rationing.** Offers below `m_o` fill in full, offers above it do not fill, and offers at `m_o` share what is left: `fill = floor(amount × remaining / total_at_tick)`. Bids mirror this around `m_b`. The contract stores, per side, the marginal tick, `remaining` and `total_at_tick`. Rounding dust stays unfilled and is refunded. An offer can be better than the clearing rate and still not fill, when cheaper offers already cover the whole volume.

**Failure.** `V* = 0` or `V* < min_funding` fails the auction; everything is refunded, bonds included.

**Commitment.** `sha256(domain_tag ‖ network_id ‖ contract_address ‖ auction_id ‖ bidder ‖ side ‖ rate_tick ‖ salt)` with a 32-byte salt.

**Limits.** A maximum order count per auction and a minimum order size bound storage growth. No function loops over orders.

**Code.** `libs/fenwick` and `libs/clearing` are pure and generic over a node store; the contract supplies storage. Tests: the tree against a plain array model, and clearing against a brute-force reference that tries every tick, both with random inputs.

## Consequences

- `clear` reads on the order of 80 entries whatever the number of orders. The exact cost is measured and recorded before the limits are fixed (PRD open item O-5).
- Amounts are public; only the rate is hidden until reveal.
- A bidder who declines to reveal loses the bond and is left out. This never blocks clearing, unlike Term.

## Open items

- Measured instructions, reads and writes for `reveal` and `clear` at the maximum order count.
- Whether storing one tree node per ledger entry or packing several nodes per entry is cheaper in rent and fees. Start with one per entry; revisit with the measurements.

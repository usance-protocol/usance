# ADR: Auction contract security review: drop the order cap

- Status: Proposed
- Date: 2026-12-19
- Decided by:

## In plain words

After building the auction contract we attacked it. One attack worked: anyone could block an auction for free by filling it with small orders and cancelling them at the last second. The fix is to remove the limit on the number of orders, which the design never needed. This record also corrects one wrong statement in an earlier record.

## Context

`ADR-2026-12-18-auction-contract.md` gave each auction a maximum order count, copied from Term's `MAX_BID_COUNT`. Term needs that cap because its clearing walks every tender. Ours does not.

## What was tried

| Attack                                                                  | Result                                                                                          |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Fill the order cap, then cancel in the last second of the commit phase  | **Worked.** Cancelling returns the bond, so blocking every other bidder cost nothing            |
| Copy another bidder's commitment, or reuse one across auctions or sides | Rejected: the hash binds bidder, auction, side, contract and network                            |
| Open a commitment with a different rate or salt, or twice               | Rejected                                                                                        |
| Refund an order twice, or one that can still trade                      | Rejected. A test for the double refund in a failed auction was missing and is now added         |
| Borrow without margin: thin collateral, price drop, oracle outage       | Rejected at commit; voided and fully refunded at reveal                                         |
| Negative, zero and `i128::MAX` amounts and collateral                   | Rejected with a typed error; nothing moves                                                      |
| Call restricted functions as the wrong account                          | Rejected                                                                                        |
| Use the pause to trap funds                                             | Not possible: cancel, reveal, clear and refund work while paused                                |
| Random mixes of commit, cancel, reveal, silence, price moves and outage | The contract always holds exactly the funds of live orders plus forfeited bonds (property test) |
| Twelve deliberate bugs put into the contract                            | All twelve made a test fail                                                                     |

## Decision

1. Remove `max_orders` and the live order count. Each order's storage is paid for by the account that commits it, and `clear` reads the same entries whatever the order count, so there is nothing for a cap to protect. This supersedes that parameter in `ADR-2026-12-18-auction-contract.md`.
2. Correct `ADR-2026-12-18-auction-clearing.md`. It said a per-step binary search "would read about 340 entries and break the 200-read limit". The live Testnet settings on 19 Dec 2026 are: 400 footprint entries per transaction, 200 disk-read entries (archived and classic entries only), 200 written entries, 400,000,000 instructions. Live contract entries count against the footprint limit, not the disk-read limit. The joint descent is kept because it is cheaper, not because the alternative was impossible.

Measured in the test environment: `clear` reads about 40 entries and writes 2, for 8 orders and for 240. Instructions were 3.6 million and 14.8 million, against the 400 million limit; the growth comes from more tree nodes existing, which is bounded by the tree depth.

## Risks that remain, by design

- A bidder may decline to reveal after seeing other reveals. The bond is the price.
- During an oracle outage in the reveal phase a borrower can leave for free, because a bid that cannot be valued is voided and fully refunded. The alternative, trapping the bid, is worse.
- The guardian can cancel an auction at any time before it is cleared, including after reveals. It is also the only way out if `clear` ever returned an error. The guardian is trusted.
- If the token issuer freezes the contract's balance, refunds of that token fail until it is unfrozen.
- Matched orders cannot leave a cleared auction until `settle` exists (next record).

## Open items

- Costs measured on Testnet itself, not only in the test environment.

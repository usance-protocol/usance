# ADR: Auction contract: interface, custody and storage

- Status: Proposed
- Date: 2026-12-18
- Decided by: Signor1

## In plain words

This is the contract people use during an auction. A lender locks USDC and a sealed rate. A borrower locks collateral and a sealed rate. Later each reveals the rate, anyone can clear the auction, and anyone can send back money that did not trade. Paying out matched orders is decided in the next record, with the claim token and the locker.

## Context

PRD sections 6.1, 6.2 and FR-2. The clearing rule is already decided in `ADR-2026-12-18-auction-clearing.md` and built in `contracts/libs`. This record decides what the contract exposes, who holds funds, and how state is stored.

## References read

| Source                                                                        | What we adopt                                                                                                                  | What we change and why                                                                                                                                       |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Term `TermAuctionBidLocker.sol`, `_lock`                                      | Minimum tender size, a cap on tender count, the initial-collateral check before a bid is accepted                              | Term caps at 150 because clearing walks every tender. Our cap only bounds storage, so it is a per-auction parameter                                          |
| Term `TermAuctionBidLocker.sol`, `_revealBid`                                 | Reveal recomputes the hash and rejects a rate above the maximum                                                                | Term hashes `(price, nonce)` only. Ours binds network, contract, auction, bidder and side, so a commitment cannot be copied or replayed                      |
| Term `_lock`, call to `auctionLockCollateral`                                 | Collateral is taken when the bid is locked                                                                                     | Term sends it to the collateral manager at once. Ours stays in the auction contract until settlement, so the locker only ever holds collateral of live loans |
| Term `TermAuction.sol`, `completeAuction`                                     | Clearing is a separate call after reveal ends                                                                                  | Term needs the caller to pass sorted tender lists and unrevealed tenders block non-admin callers. Ours takes only the auction id                             |
| soroban-sdk 30.0.0 source: `crypto.rs`, `ledger.rs`, `storage.rs`, `token.rs` | `sha256 -> Hash<32>`, `ledger().timestamp()`, `ledger().network_id()`, persistent storage with `extend_ttl`, SEP-41 `transfer` | None                                                                                                                                                         |

## Decision

**Functions**

| Function                                                                       | Who may call                  | When                               |
| ------------------------------------------------------------------------------ | ----------------------------- | ---------------------------------- |
| `create_auction(config) -> auction_id`                                         | admin                         | any time, not paused               |
| `commit_offer(auction_id, lender, amount, commitment) -> order_id`             | the lender                    | commit phase, not paused           |
| `commit_bid(auction_id, borrower, amount, collateral, commitment) -> order_id` | the borrower                  | commit phase, not paused           |
| `cancel_commit(auction_id, order_id)`                                          | the order owner               | commit phase                       |
| `reveal(auction_id, order_id, rate_tick, salt)`                                | anyone holding the secret     | reveal phase                       |
| `clear(auction_id)`                                                            | anyone                        | after reveal ends, once            |
| `refund(auction_id, order_id)`                                                 | anyone; funds go to the owner | when the order can no longer trade |
| `cancel_auction(auction_id)`                                                   | guardian                      | before clearing                    |
| `pause()`, `unpause()`                                                         | guardian                      | any time                           |
| views: auction, order, tick totals, phase                                      | anyone                        | any time                           |

`reveal`, `clear` and `refund` are never pausable.

**Auction config, fixed at creation.** Purchase token, collateral token, price oracle, term in days, commit start, commit end, reveal end, rate cap tick (at most 8190), minimum funding, minimum order, maximum order count, bond in basis points, initial margin in basis points. Token decimals are read from the tokens at creation and stored.

**Phases** are derived from the stored timestamps and the ledger time, never stored: before commit start, commit (`start <= now < commit_end`), reveal (`commit_end <= now < reveal_end`), clearable (`now >= reveal_end`), then cleared, failed or cancelled.

**Custody.** The auction contract holds lender USDC, borrower collateral and both bonds from commit until refund or settlement. Bonds are in the purchase token for both sides. Changed by `ADR-2026-12-20-rwa-collateral.md`: the locker holds borrower collateral from the bid.

**Commit, borrower.** Collateral must cover the worst case at the public rate cap, so the amount locked reveals nothing about the hidden rate:

`collateral value >= amount × (1 + rate_cap × days / 360) × initial_margin`, rounded up.

The price comes from the price oracle interface, which returns a typed error if the price is stale or capped. A commit fails on any oracle error.

**Reveal.** Recompute the commitment; reject a mismatch or a tick above the cap. A bid whose collateral no longer covers initial margin at its own rate, at the current price, is voided: it does not enter the book and is refundable in full, bond included. If the oracle errors at reveal, the bid is also voided, so a broken feed cannot trap a bidder.

**Refunds**, all pull-based and permissionless:

| Order state                            | Returned                   |
| -------------------------------------- | -------------------------- |
| Cancelled by owner in commit phase     | Everything                 |
| Voided at reveal                       | Everything                 |
| Any order, auction failed or cancelled | Everything                 |
| Not revealed, auction cleared          | Everything except the bond |

Forfeited bonds are added to a reserve balance that the admin can send to a treasury address.

**Storage**

| Key                                  | Kind       | Holds                                                     |
| ------------------------------------ | ---------- | --------------------------------------------------------- |
| admin, guardian, pause flag, counter | instance   | small, read on most calls                                 |
| `Auction(id)`                        | persistent | config, order counts, clearing result                     |
| `Order(auction_id, order_id)`        | persistent | owner, side, amount, collateral, bond, commitment, status |
| `Node(auction_id, side, index)`      | persistent | one tree node                                             |
| `Reserve(token)`                     | persistent | forfeited bonds                                           |

Every read or write of a persistent entry extends its lifetime. No function loops over orders.

**Roles and pausing** use OpenZeppelin access control and pausable at the pinned commit. Their API is read at that commit before use.

**Events** for every state change: auction created, committed, commit cancelled, revealed, voided, cleared, failed, auction cancelled, refunded.

**Price oracle interface** lives in `contracts/interfaces`. Tests use a mock contract; `oracle_guard` will implement it.

## Consequences

- Collateral moves twice for a matched borrower: into the auction at commit, into the locker at settlement.
- A bidder can refuse to reveal after seeing other reveals. The bond is the price of that option.
- Someone can fill the order cap with minimum-size orders. The minimum order size and the bond make that cost real money; both are parameters.
- If the token issuer freezes this contract's balance, refunds of that token fail until it is unfrozen. Nothing in the contract can prevent that.
- `settle` is missing until the next record. Until then a cleared auction's matched orders stay locked, so this contract is not deployable on its own.

## Open items

- The exact OpenZeppelin access control and pausable API at the pinned commit.
- Measured cost of `commit`, `reveal` and `clear` (PRD O-5).
- Lifetime extension amounts, to be set from the longest tenor plus the repurchase window.

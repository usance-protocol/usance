# ADR: Address orders by owner and commitment, not by a counter

- Status: Accepted
- Date: 2026-12-25
- Decided by: Signor1, 2026-12-25
- Supersedes: the order-id parts of ADR-2026-12-18-auction-contract (interface and `Order` storage key), ADR-2026-12-19-settlement-claim-locker (`settle`), ADR-2026-12-22-keeper (orders read by `next_order_id`), ADR-2026-12-24-lend-vault (`collect`) and ADR-2026-12-24-timelock-reveal (the sealed-blob key)

## In plain words

Each order in an auction is stored under a number taken from a counter: the first order is 0, the next is 1, and so on. On Stellar, a transaction must name every storage slot it will touch before it is sent, and that list is worked out in advance by simulating the transaction. If two people commit to the same auction at about the same time, both simulations pick the same next number. The first transaction lands. The second one then needs the following number, which is not on its list, so it fails. The second person has to simulate and sign again. On a busy auction this happens often, and someone could cause it on purpose with cheap orders.

This change stores each order under its owner and its commitment instead. Both are known before the transaction is sent and do not depend on anyone else, so concurrent commits no longer knock each other out.

## Context

- **Observed on Testnet, 25 Dec 2026.** In auction 14, the borrower's bid was simulated when `next_order_id` was 4. The keeper's `commit_queued` for the lend vault landed first and took id 4. The bid then ran with id 5 and failed (transaction `3d617061…b0ac`, ledger 6434715). The diagnostic events read "trying to access contract data key outside of the footprint" for `Order(14, 5)`, and the result was `invoke_host_function: trapped`.
- **The code.** `contracts/auction/src/contract.rs` reads `auction.next_order_id`, increments it, and writes `storage::set_order(e, auction_id, order_id, …)`. The key is `DataKey::Order(u32, u32)` in `storage.rs`. `DataKey::Sealed(u32, u32)` uses the same id. Reveal, cancel, settle and the lend vault's positions all address an order by `(auction_id, order_id)`.
- **Who is affected.** Every commit to the same auction competes with every other commit: borrowers and lenders signing in a wallet, and the keeper's `commit_queued`. A wallet user must sign a second time after a failure. The keeper retries on its own.
- **Grief cost.** Each order locks a reveal bond (0.5% of the amount), which is refunded on reveal. An attacker who commits small orders in every ledger makes honest commits in the same ledgers fail, at the cost of fees and temporarily locked bonds.

## References read

| Source                                                                                               | What we adopt                                                                                                                                                                                                                                                                                                                 | What we change and why                                                                        |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Stellar docs, "Transaction simulation", section Footprint (developers.stellar.org, read 25 Dec 2026) | A footprint lists every key a transaction reads or writes. If the ledger changes so the footprint names the wrong keys, "the simulation must be retried", and an inaccurate footprint "causes deterministic transaction failure". A key named read-write by two transactions is not a conflict; they run one after the other. | Nothing. This is the constraint the design must meet.                                         |
| Blend v2 pool interface, `usance_interfaces::blend` (`get_positions(user)`)                          | Blend addresses a user's positions by account, so no counter decides which key a user's transaction touches.                                                                                                                                                                                                                  | We key by account and commitment, because one account may hold several orders in one auction. |
| Commitment v2 (ADR 2026-12-24, sealed-bid commitments)                                               | The commitment already binds network, contract, auction, owner, side, rate and salt, and is unique per order.                                                                                                                                                                                                                 | Nothing in the commitment changes.                                                            |

## Options

1. **Keep the counter; clients re-simulate on failure.** No contract change. Wallet users still sign twice on contention, and the grief above stays possible. The keeper already copes.
2. **Key orders by commitment alone: `Order(auction_id, commitment)`.** Deterministic, but a commitment is visible in a pending transaction. An attacker could copy it and commit first, taking the key, so the honest transaction fails as a duplicate.
3. **Key orders by owner and commitment: `Order(auction_id, owner, commitment)`.** Deterministic, and an attacker cannot occupy a key that contains another account's address, because writing it requires that account's signature. A repeated commit by the same owner with the same commitment is rejected. Recommended.
4. **Key by owner and a per-owner counter: `Order(auction_id, owner, n)`.** Deterministic across accounts, but one account committing twice in a ledger, such as the lend vault committing several queued offers, still collides with itself.

## Decision (proposed)

Option 3.

1. Orders are stored under `Order(auction_id, owner, commitment)`, and sealed blobs under `Sealed(auction_id, owner, commitment)`.
2. `next_order_id` and the `u32` order id are removed. `commit_offer` and `commit_bid` no longer return an id, since the caller already knows the key; `reveal`, `cancel_commit`, `order` and the settlement functions take `(auction_id, owner, commitment)`.
3. Events carry `owner` and `commitment` in place of `order_id`, so the indexer can key rows the same way.
4. Per-auction totals stay in the `Auction` entry. Every commit names that entry read-write, which serialises commits without failing them.
5. Auction ids keep their counter. `create_auction` is restricted, and `open_scheduled` is called by keepers, which retry. The same reasoning is recorded here so the choice is visible.

## Consequences

- **Every layer changes:** the auction and lend vault contracts, the generated SDK bindings, the indexer schema and fold, the API, the keeper jobs and the e2e runs. The lend vault's positions become `(auction_id, commitment)`, since the vault is always the owner.
- **A redeploy on Testnet.** No contract has an upgrade function, so the auction, the locker's link to it and the lend vault are deployed again, and the README's Testnet section is regenerated.
- **Tests, red first:** a test that commits two orders against one simulated state and shows the second fails today, then passes; a test that a copied commitment from another account does not block the original; a test that a repeated commitment by the same owner is rejected.
- **Larger keys:** each order key grows from 8 bytes of ids to an address and 32 bytes. Rent rises slightly per order.

## Open items

- Whether to ship this before the next Testnet milestone or after the current e2e run completes. The e2e harness now re-simulates a failed transaction, which covers the race for testing but not for wallet users.

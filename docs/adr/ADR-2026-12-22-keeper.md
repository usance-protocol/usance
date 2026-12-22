# ADR: Keeper

- Status: Accepted
- Date: 2026-12-22
- Decided by: Signor1, 22 Dec 2026

## In plain words

Some steps in Usance happen only when somebody asks the contracts to take them: closing an auction once bidding ends, handing each order its result, returning bonds, recording the market rate, and selling a borrower's collateral when the loan goes bad. Anyone may ask, and the contracts decide whether the step is due. The keeper is our program that keeps asking, so nothing waits on a stranger. It reads only the chain, needs no database, and anyone can run a copy. Before sending anything it tries the call first, so a call the contracts would refuse is never paid for.

## Context

- PRD FR-12 (clear, settle, start and restart liquidations, watch margin; idempotent, safe to run several copies), section 4 ("the protocol must work if ours is down and anyone else calls"), section 15 (health and alerts).
- `ADR-2026-12-21-backend-foundation.md`, step 5: simulate every call before sending, sign with an operator account that is never the admin, backup or guardian. `ADR-2026-12-21-storage-lifetime.md`, decision 2: the keeper keeps every Usance instance, code entry and shared record above 60 days of life.
- A borrower's debt exists in the locker only once their bid is settled (`auction/src/contract.rs` `settle` calls `open_obligation`). Until then the debt cannot be liquidated, even after the window ends, so settling every matched bid protects lenders, not just borrowers.

## References read

| Source                                                                                                                                                                                                      | What we adopt                                                                                                                                                                                                                                                      | What we change and why                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts/auction/src/contract.rs` `clear`, `settle`, `refund`; `contracts/locker/src/contract.rs` `start_liquidation`, `restart_liquidation`, `write_off`; `contracts/rate_feed/src/contract.rs` `record` | The keeper's jobs: each is marked "Anyone may call" and checks its own preconditions (`WrongPhase`, `WrongOrderStatus`, `NotRefundable`, `Healthy`, `RestartNotNeeded`, `CollateralLeft`, `AlreadyRecorded`). A repeated or raced call is refused by the contract. | Nothing. The keeper never decides that a job is due; the simulation does.                                                                                                                                                                                                                                  |
| `contracts/auction` views `auction` (`next_order_id`), `order`, `result`; locker views `series` (`next_sale_id`), `obligation`, `sale_price`                                                                | Every live object can be found from the chain alone: auction ids count up from 0, orders up to `next_order_id`, a series shares its auction's id, an obligation's borrower is a bid's owner, sales count up to `next_sale_id`.                                     | We do not read the indexer, so the keeper runs where only an RPC is available.                                                                                                                                                                                                                             |
| `stellar/stellar-core` `src/herder/TransactionQueue.cpp` `canAdd` (at `c4e35bf`)                                                                                                                            | One transaction per source account waits in the queue; another is answered `TRY_AGAIN_LATER` unless it is a fee bump of the same sequence. An older sequence is `txBAD_SEQ`.                                                                                       | Jobs go out one at a time from one account, most urgent first.                                                                                                                                                                                                                                             |
| `stellar-core` `src/transactions/TransactionFrame.cpp` `validateSorobanOpsConsistency`                                                                                                                      | A contract call transaction holds exactly one operation, so jobs cannot be batched into one transaction.                                                                                                                                                           | Nothing.                                                                                                                                                                                                                                                                                                   |
| `stellar/stellar-docs` `data/apis/horizon/api-reference/errors/error-handling.mdx` (at `501cef5`)                                                                                                           | The meaning of `PENDING`, `DUPLICATE`, `ERROR`, `TRY_AGAIN_LATER`; transactions carry a short time bound (the examples use 30 seconds).                                                                                                                            | Nothing.                                                                                                                                                                                                                                                                                                   |
| `blend-capital/auctioneer-bot` `src/utils/soroban_helper.ts` `submitTransaction`, `src/utils/submission_queue.ts`, `src/collector.ts` (at `717bd62`), a Stellar keeper in production                        | Inclusion fee from `getFeeStats` (`sorobanInclusionFee` p70, p90 for urgent work) above a configured floor; simulate, restore archived entries when the simulation asks, assemble, sign, send; separate scans per job kind.                                        | Blend gives up after 12 seconds of `NOT_FOUND` and sets an expiry of `now + 5 * 60 * 1000` seconds (about 3.5 days), so a transaction it reported lost can still land days later. We wait until a closed ledger is past the transaction's own expiry, after which it can never land. We add a fee ceiling. |
| `stellar network settings --network testnet` (CLI 30.0.1, 22 Dec 2026)                                                                                                                                      | `tx_max_footprint_entries` 400, `tx_max_disk_read_entries` 200, `max_entry_ttl` 3,110,400 ledgers.                                                                                                                                                                 | Rent extensions are grouped below those limits.                                                                                                                                                                                                                                                            |

## Options

1. **Read the chain only.** Find work through the contracts' views; no database. Anyone can run it with an RPC URL and a funded key.
2. **Read the indexer's tables for work.** Fewer RPC calls, but the keeper stops whenever the indexer stops, and a third party needs our Postgres to run one.
3. **Follow events itself.** Like Blend; but events older than the RPC's retention (about seven days) are gone, so a fresh start would miss older loans without a second source.

## Decision

Option 1.

1. **Jobs, most urgent first:** start a liquidation (each open obligation, every cycle), restart a sale, write off a sale whose collateral was clawed back, clear, record a cleared auction in the rate feed, settle each revealed order of a cleared auction, refund each order that can no longer trade, then extend rent. A job is a contract call and its arguments; the keeper never sends two at once from one account.
2. **Finding work.** Each cycle (every new ledger) the keeper reads the views above through simulation, with a small fixed number of reads in flight. It keeps in memory only what is still live and drops an auction once every order is settled or refunded and its series has no open sale and no obligation. On start it reads from auction 0.
3. **Deciding.** `domain/` turns what it read into candidate jobs from stored timestamps against the latest ledger's close time. Every candidate is simulated; a refusal means "not due" and nothing is sent. Rules that decide money stay in the contracts.
4. **Sending** (one operator account):
   - Build with the account's current sequence, a 30-second time bound, and an inclusion fee of `getFeeStats` p70 (p90 for liquidations and restarts), at least the configured floor and at most the configured ceiling.
   - Simulate; restore archived entries first when the simulation says so; assemble, sign, send.
   - `PENDING` or `DUPLICATE`: poll `getTransaction` until `SUCCESS` or `FAILED`, or until the latest closed ledger's time is past the time bound, when the transaction is final as not included. `TRY_AGAIN_LATER`: send the same transaction again after the next ledger while its time bound holds. `ERROR`: log the decoded result. In every case the next cycle plans afresh from the chain.
5. **Liquidations name the operator as `starter`,** so the starter share of the penalty goes to the account that pays the fees. Without a USDC trustline it is held by the locker and collected with `withdraw_held`.
6. **Several copies.** Correctness comes from the contracts: a raced call is refused in simulation or fails on chain, never applied twice. Each copy uses its own account. We run one copy; a second costs at most a failed transaction's fee per raced job.
7. **The key.** Read from a file named by `USANCE_KEEPER_SECRET_FILE`; the keeper refuses to start if the file can be read by group or others, or if the key is the admin, backup or guardian of any configured contract. It holds XLM for fees and the starter shares, nothing else.
8. **Rent.** The storage-lifetime job: the keeper derives the ledger keys of every instance, code entry and live shared record, reads their TTL with `getLedgerEntries`, and extends whatever has under 60 days to 120 days with `ExtendFootprintTTL`, in groups within the network limits. It warns when the account cannot cover 30 more days.
9. **Health** on `GET /health`: 503 when an auction has been clearable, a liquidation startable, or a sale restartable for more than a configured number of ledgers; when the guard refuses a price for a collateral in use; when the operator balance is below its threshold; or when the RPC is unhealthy. The body names each problem.
10. **Layout** as `docs/architecture.md`: `services/keeper/src/` with `domain/` (planning, pure), `ports/` (chain reader, submitter, clock), `adapters/` (Stellar RPC), `keeper.ts`, `main.ts`. Dependencies already in use: `@stellar/stellar-sdk` 17.5.0, `@usance/sdk`, `zod` 4.6.7, `pino` 10.4.0. No Postgres.

## Built

Step 1, the market jobs (22 Dec 2026):

- `services/keeper`: planning in `domain/` (pure), the chain reader and submitter behind ports, the Stellar RPC adapters, the loop, `main.ts` with `GET /health`. No database.
- Found in `@stellar/stellar-sdk` 17.5.0 (`contract/method_call.js`): a contract error comes back with the error's doc comment as its message, not its name, and our errors carry no doc comment, so every name read as empty. The keeper names an error from the code in the simulation (`Error(Contract, #N)`) and the contract's own table in `packages/sdk`.
- Tests: the plan at the second each job falls due and the second before, and its order; the loop against an in-memory chain (stops reading final orders, keeps a borrower while another bid can open a loan, records once, the due and balance problems, the time budget); every send outcome, including a queued copy at its expiry; the secret file. Eleven faults planted in those paths each fail a test.
- On a local network (`stellar/quickstart` pinned by digest, protocol 30), two keepers with separate accounts raced one failed auction and one cancelled by the guardian: the clear and all six refunds landed exactly once, each loser's copy failed on chain after both had simulated, every lender got every unit back, and the role check found the admin's roles and none for the keeper key. It runs in the full preflight and in CI (`keeper-network`).

Still to come: the rent job with its key list checked against the Rust contracts, and the Testnet lifecycle with the keeper doing every permissionless step.

## Consequences

- **Tests, red then green.**
  - Domain: every job at the exact second it becomes due and the second before; ordering; dropping finished auctions only when nothing is left.
  - Rent keys: the Rust lifecycle test also writes every storage key the contracts hold; the keeper's derived keys must equal that list.
  - Submitter against a fake RPC: each send status, a lost transaction resolved only after its time bound, `TRY_AGAIN_LATER`, a bad sequence after a restart, the fee ceiling, a secret file readable by others, an admin key.
  - Local network: two keepers with separate accounts against a `stellar/quickstart --local` container (pinned by digest, protocol 30) race on clearing and refunds of a lenders-only auction, which needs no price; each call lands once. CI gains this job.
  - Testnet: the e2e lifecycle runs with the keeper doing every permissionless step (clear, record, settle, refund, start liquidation), and the indexer's comparison with the chain must show 0 differences.
- **Throughput.** One transaction per ledger from one account: about 12 a minute. A cleared auction with 100 orders settles in about eight minutes, behind any liquidation. More accounts can be added later without changing the jobs.
- **Cost.** RPC reads grow with live objects, not with history, except the first scan on start. Fees are paid in XLM by the operator; the starter share offsets them.
- **Out of scope.** Buying collateral in sales (`take` needs capital and a price view); running queued timelock calls, which stay with the maintainer.

## Open items

- The quickstart image digest and how long it takes to start in CI, measured when the job is built.
- The fee floor, ceiling and health thresholds for Testnet, chosen from measured fees.
- Read volume on a large market; a batched read through `getLedgerEntries` if simulation reads become the limit.
- Where the keeper runs and its Mainnet funding (open since the foundation ADR).

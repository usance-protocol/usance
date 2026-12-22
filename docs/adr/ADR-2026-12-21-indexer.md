# ADR: Indexer

- Status: Accepted
- Date: 2026-12-21
- Decided by: Signor1, 21 Dec 2026

## In plain words

Stellar's public servers forget contract events after about a week. The indexer copies every Usance event into our own database the moment it appears, keeps that copy for good, and turns it into tables the app reads: auctions, orders, positions, liquidations, the rate history. If those tables are ever wrong or need a new shape, we delete them and rebuild them from our own copy of the events, without asking the network again. The indexer never signs anything and never moves money; the app still reads live balances and sends every transaction to the chain itself.

## Context

- PRD FR-13 (indexer into Postgres), FR-14 (read-only API over it), section 11 (portfolio, position, rate history, auction results with transaction hashes, status page), section 13 (indexer lag alert).
- The accepted backend foundation (`ADR-2026-12-21-backend-foundation.md`, step 4) fixed the approach: `getEvents` from a stored position, each event stored once by `id`, folded in order into tables that can be rebuilt, a `getHealth` check before catching up. It did not fix the schema, how the watched contracts are chosen, or how events are decoded. Those are a data-model decision, so they are recorded here.
- The locker deploys a new claim-token contract for every series (`contracts/locker/src/contract.rs`, `open_series`). The set of contracts to watch grows over time and is only known from the chain.

## References read

| Source                                                                                                                                                                | What we adopt                                                                                                                                                          | What we change and why                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `stellar/go-stellar-sdk` `protocols/rpc/get_events.go`, `EventFilter.Valid` and `MaxFiltersLimit`, `MaxContractIDsLimit` (at `8b59a35`, the version stellar-rpc pins) | At most 5 filters per request and 5 contract IDs per filter: 25 contracts per request. A cursor and a ledger range cannot be sent together.                            | The docs page says "5 contract IDs per request"; the code says per filter. We follow the code.                             |
| `stellar/stellar-rpc` `methods/get_events.go` (at `c5b039d`): `LedgerScanLimit = 10000`, cursor handling                                                              | One request scans at most 10,000 ledgers; a short page returns a cursor at the end of the scanned window.                                                              | We keep our own position as a ledger number, not the RPC's opaque cursor, so the indexer can move to another RPC provider. |
| `stellar-rpc` `rpcv1/sqlitedb/event.go` and CAP-67 ("We currently clear all `OperationMeta` when a transaction fails"), Final, protocol 23                            | A failed transaction leaves no contract events, only fee events from the native asset contract, which our filters never match. Every event we receive happened.        | Nothing.                                                                                                                   |
| `@stellar/stellar-sdk` 17.5.0 `contract.Spec.parseEvent` and the generated `Client.parseEvent` in `packages/sdk`                                                      | Events are decoded against each contract's own specification, typed by the generated `ContractEvent` union. No hand-written decoder per event.                         | An event that does not decode is kept raw and reported, never guessed at.                                                  |
| Stellar docs, getEvents and Ledgers                                                                                                                                   | Each event `id` is unique and orders events by ledger, transaction, operation and position. Each closed ledger links to one previous ledger.                           | We fold strictly in `id` order.                                                                                            |
| `contracts/*/src/events.rs`                                                                                                                                           | The full event list: 14 auction, 15 locker, 1 rate feed, 2 oracle guard, plus the OpenZeppelin access-control, pause, timelock and token events in each specification. | Nothing.                                                                                                                   |

## Options

1. **Our own event archive, with tables folded from it.** Every event is stored raw, then folded into tables. A rebuild reads only our archive.
2. **Fold straight from the RPC into tables, no archive.** Less storage, but a rebuild needs events the RPC has already forgotten: after a week, history is gone for good.
3. **A hosted indexer (Mercury, SubQuery, Goldsky).** Less code, but our history would live with a third party, behind their pricing and their schema, and the record of a financial product would depend on them.

## Decision

Option 1.

1. **Watched contracts.** Auction, locker, oracle guard, rate feed and timelock come from configuration. Claim tokens are added only from a `SeriesOpened` event emitted by our configured locker, never from anything else. Requests are cut into groups of at most 5 filters of 5 contracts.
2. **Windows, not open-ended paging.** Each round reads a window `[from, to)` with `to = min(latest + 1, from + 10,000)`. Every group is paged to the end of the window, events beyond `to` are dropped, and the merged events are sorted by `id`.
3. **New claim token in a window.** If a window reveals a new claim token at ledger `L`, only the part before `L` is saved; the token is added and the next window starts at `L`, so that token's first events are not missed. Events read twice are ignored by `id`.
4. **One database transaction per window:** insert the raw events (ignore on conflict), fold only the newly inserted ones in `id` order, move the position to `to`. A crash leaves either the whole window or none of it.
5. **Safety stops.** On start, the database records the network passphrase and the configured contract IDs; a mismatch (a Testnet reset, a new deployment, the wrong network) stops the indexer. If the position is older than `getHealth`'s oldest ledger, it stops with an alert instead of skipping the gap. An event from a contract outside the watched set, or outside the window, is treated as a faulty RPC response: the window is refused.
6. **Schema** (Postgres 18, migrations through Kysely's migrator):
   - `meta` (network, contract IDs), `position` (next ledger), `contracts` (ID, kind, the event that added it).
   - `events`: `id`, ledger, close time, transaction hash, contract, event name, raw topics and data (base64 XDR), decoded data (JSON with amounts as strings), and whether it decoded.
   - Tables folded from events: `auctions`, `orders`, `series`, `obligations`, `sales`, `claim_balances`, `rates`, `held_payments`. Governance, role, pause and oracle changes are read from `events` by name.
   - Amounts are `numeric(39, 0)` (an `i128` has at most 39 digits) and `bigint` in TypeScript; never floats.
7. **Rebuild:** a command truncates the folded tables and folds the archive again in `id` order. The result must equal the tables built live.
8. **Layout** as `docs/architecture.md`: `domain/` (the fold, pure), `ports/` (event source, store, clock), `adapters/` (Stellar RPC, Postgres), `main.ts`. Health endpoint and the lag alert from PRD section 13. Dependencies already accepted: `pg` 8.23.1, `kysely` 0.29.10, `zod` 4.6.7, `pino` 10.4.0.

## Consequences

- **Tests.**
  - The projection agrees with the contracts: a Rust test runs a full lifecycle (commit, reveal, clear, settle, repay, liquidate, redeem, transfer claims) and writes its events as XDR plus the contracts' final state; the TypeScript test folds those events and must reach the same state.
  - Folding twice, folding overlapping windows and rebuilding all give identical tables.
  - Attacks: an event from an unwatched contract, a forged `SeriesOpened` from a contract that is not our locker, an event outside the window, an undecodable event, a gap past the retention window, a changed network or contract set. Each is refused or stopped, never folded.
  - Tests run against a real Postgres 18, never a mock: a throwaway database per run, Homebrew or Docker locally, a pinned `postgres:18` service in CI. Preflight requires it.
- **Trust.** The indexer trusts its RPC for what happened. A lying RPC could show false history in the app, but cannot move funds: every money-moving action is simulated and checked against the chain by the browser. Checking against a second RPC is an open item.
- **Downtime.** If the indexer is down longer than the retention window (about seven days), the missed events cannot be read from the RPC. It stops and alerts rather than hiding the gap; backfilling from Stellar's public ledger archive (Galexie, the data lake) is an open item.
- **Storage** grows with every event and is never pruned; that is the point.

## Open items

- Cross-checking events against a second RPC provider.
- Backfill from the ledger archive after an outage longer than the retention window.
- Where Postgres and the indexer run (carried over from the foundation ADR).

## Built

21 Dec 2026:

- `contracts/auction/src/test/indexer.rs` runs a whole market across six auctions (cleared, liquidated, failed, cancelled, a sale left open after a restart, a series redeemed at a loss) and fails unless every one of the 33 market events fires. It writes the events and 133 values read back from the contracts' getters to `services/indexer/test/fixtures/lifecycle.json`.
- Folding those events matches every one of the 133 values. Fourteen planted faults in the fold each fail the tests, either at the comparison or at the fold's own consistency checks.
- On a real Postgres 18 the indexer reaches the same tables window by window and ledger by ledger, ignores a window it has stored, rebuilds identical tables from its archive, resumes after a restart, stores nothing from a window that fails part way, and stops on an unasked-for contract, an event outside its window, a gap past the retention window, or a different network or deployment. A forged `SeriesOpened` adds no claim token. Six planted faults in the store and the loop each fail these tests.
- Run against the live Testnet deployment, it stored and decoded all 20 events the contracts had emitted and followed the chain head.
- Event data fields from `stellar-js generate` are all typed optional; the decoder checks each one the contract declares and fills only optional ones with null, as the SDK documents.

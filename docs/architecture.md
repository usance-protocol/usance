# Architecture

Usance is one repository with three tiers. Each tier uses the pattern that fits what it does; one pattern is not forced on all of them.

```
usance/
├── contracts/     Soroban contracts and pure Rust libraries (Cargo workspace)
├── services/      keeper, indexer, read API (TypeScript)
├── packages/      sdk: contract bindings; store: the indexed tables (TypeScript)
├── apps/          web app, with the docs and whitepaper at /docs and /whitepaper (TypeScript)
├── docs/          PRD, ADRs, standards
└── scripts/       preflight and tooling
```

All of these folders exist today.

## Dependency direction

```
apps  ->  packages/sdk  ->  contract interfaces
services  ->  packages/sdk  ->  contract interfaces
indexer, api  ->  packages/store
```

Nothing in `contracts/` depends on TypeScript. Apps and services never talk to a contract except through `packages/sdk`. Services never import each other: the indexer writes the tables `packages/store` defines (schema, migrations, codecs) and the API reads them. The keeper asks the API over HTTP which vault offers are queued and who holds vault claims, and checks each answer on chain before it acts, so a wrong answer can cost at most a simulation.

Types that cross contracts live in `contracts/interfaces` (the auction's orders and auctions, the locker's series, the part of Blend's pool the vault calls). Blend's own Wasm, fetched from Testnet and checked by hash, is vendored in `contracts/lend_vault/blend` and used only by tests.

## Contracts: functional core, thin contract shell

A contract crate has four kinds of file, and the rules between them are strict.

```
contracts/<name>/src/
├── lib.rs         module list only
├── contract.rs    the public interface: auth, argument checks, orchestration, events
├── storage.rs     every storage key, read, write and lifetime extension
├── types.rs       stored and returned types
├── errors.rs      one #[contracterror] enum
├── events.rs      every event the contract emits
└── <domain>.rs    rules of the protocol, written as pure functions
```

- **Domain modules are pure.** They take values and return values or errors. They do not read storage, call other contracts or read the ledger clock; the shell passes those in. This is what lets clearing, margin and pricing be tested with plain unit and property tests.
- **Only `storage.rs` touches storage.** Keys are an enum. Lifetime extension lives next to the read or write it belongs to.
- **Only `contract.rs` calls other contracts**, and it follows checks, effects, interactions: validate, write our state, then call out.
- **Reusable algorithms are their own crates** under `contracts/libs/` (`clearing`, `fenwick`, `math`) with no Soroban storage in them, so they are tested exhaustively off chain.
- **One contract per responsibility**, sized to stay under the Wasm limit: auction, locker, claim token, oracle guard, rate feed, lend vault and timelock, plus the ML-DSA verifier for the governance accounts and the Testnet-only test value feed. They share types through a small `interfaces` crate, not by importing each other's internals.

This is the layout Blend v2 uses (`contract.rs`, `storage.rs`, `events.rs`, domain folders); the purity rule for domain modules is ours.

## SDK: generated clients, one hand-written helper per concern

```
packages/sdk/
├── src/generated/<contract>/   clients generated from each contract's Wasm, committed, never edited
├── src/commitment.ts           the sealed-bid hash, checked against a vector from the auction contract
├── src/preview.ts, amount.ts   a lend or borrow order's outcome and USDC amounts, shared by the Desk and the agent tools
├── src/index.ts                one export per contract client, plus the helpers
└── scripts/generate.mjs        regenerates the clients
```

- The clients are committed so the web app builds without Rust. CI and the full preflight regenerate them and fail if they differ.
- Rules that decide money stay in the contracts. The SDK reproduces a contract's computation only where a client must produce the same bytes, and then a shared test vector pins both sides.

## Agent tools: one package, two entry points

```
packages/agent-tools/src/
├── main.ts         the MCP server: serveStdio, a fresh server per connection, 2026-07-28 and 2025 clients
├── server.ts       registers each tool; results as text and structuredContent
├── tools.ts        the tools, their limits and summaries
├── api.ts          Usance's API, parsed with its published schema
├── chain.ts        builds and sends the auction, locker and vault calls
├── account.ts      signs as the agent through an OpenZeppelin smart account
├── agent.ts        finds the agent's rules on the account
├── setup.ts        creates an account and grants or revokes an agent
└── account-cli.ts  usance-agent-account, run with the owner's key
```

- Contract addresses come from the API's status and can be pinned; a mismatch stops the tools.
- An owner's limits (lowest rate, longest term, largest order) are checked in `tools.ts` before a transaction is built; the account's limits are checked on chain by OpenZeppelin's policies.
- The account and policy contracts are OpenZeppelin's, deployed unchanged by `scripts/testnet/agent-policies.sh` ([ADR](adr/ADR-2026-12-31-agent-account-from-openzeppelin.md)).

## Services: ports and adapters

The keeper and the indexer hold decisions that must be right regardless of where data comes from, so the decision code is kept apart from the network.

```
services/<name>/src/
├── domain/      rules: what is clearable, what is liquidatable, how an event changes a row
├── ports/       interfaces the domain needs: chain reader, transaction sender, store, clock
├── adapters/    Stellar RPC, Postgres, HTTP
├── <name>.ts    the loop that moves data between ports
└── main.ts      wiring
```

- The domain imports ports, never adapters.
- The indexer is a projection: it keeps every contract event in its own archive and folds them, in order, into tables. Every table can be rebuilt from that archive alone, without the network. A Rust test writes a whole market run and the contracts' final state; folding its events must reach that state.
- The keeper's jobs are idempotent. Running two copies, or the same job twice, changes nothing.
- The API's read side never signs and never holds a key that can move users' funds. Its read connections refuse writes (`default_transaction_read_only`) and cut off slow statements, and every answer is serialised through its published schema. The Testnet collateral faucet (`POST /v1/faucet`) is its one write path: a separate role that writes only `faucet.grants`, and a distributor key that can send stand-ins and approve tBENJI holders but cannot issue tokens.

## Web app: features over layers, atoms for the UI kit

```
apps/web/src/
├── app/                routes and layouts; thin, they compose features
├── features/<name>/    one folder per product area, imported only through index.ts
├── components/ui/      the UI kit: small, stateless primitives
├── hooks/              hooks used by two or more features
├── lib/                framework-free code used by two or more features
└── config/
```

- Imports point down: `app` -> `features` -> `components`, `hooks`, `lib`.
- A feature never imports another feature; the route composes them.
- Atomic design applies inside `components/ui` only (primitives and their compositions). Product screens are organised by feature, not by atom size.
- Chain reads and writes go through `packages/sdk`. Every transaction is simulated and explained before the wallet opens.

## Docs

Explanations that would otherwise become long comments live in the docs site (`apps/web`, content in `apps/web/content/docs`), one page per mechanism, each naming the reference it follows.

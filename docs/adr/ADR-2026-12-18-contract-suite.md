# ADR: Contract suite, shared crates and the OpenZeppelin dependency

- Status: Proposed
- Date: 2026-12-18
- Decided by: Signor1

## In plain words

The protocol is six small contracts instead of one large one. The hard maths (the order tree, the clearing rule, interest) is written as plain Rust libraries with no blockchain code in them, so it can be tested very heavily. For standard parts such as tokens and roles we use OpenZeppelin's library, at one fixed commit.

## Context

PRD sections 8 and 12. Two facts found while preparing this record change what the PRD assumed:

- OpenZeppelin stellar-contracts v0.8.0 cannot be used with soroban-sdk 30. Cargo builds both SDK 28 and SDK 30, and a call from our contract fails to compile: `expected soroban_sdk::env::Env, found Env ... two different versions of crate soroban_sdk are being used`. Tested on 18 Dec 2026 in a scratch project.
- Tag `v0.9.0-rc.1` still pins SDK 28. The `main` branch pins SDK 30.0.0. A scratch contract calling `fungible::Base::balance` and `math::i128_fixed_point::mul_div_ceil` from `main` at commit `c7e9cc84` compiles and builds to Wasm with SDK 30.0.0.

This closes PRD open item O-1. PRD open item O-8 is also answered: no file in that commit mentions `ml_dsa`, so the quantum-safe account contract will be ours.

## References read

| Source                                                                          | What we adopt                                                | What we change and why                                                   |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| OpenZeppelin stellar-contracts, `main` at `c7e9cc84`, `Cargo.toml` and packages | `stellar-tokens`, `stellar-access`, `stellar-contract-utils` | Pinned by commit, because no release supports SDK 30                     |
| Same, `packages/contract-utils/src/math/i128_fixed_point.rs`                    | The floor and ceil `mul_div` naming and behaviour            | Our own pure version without `Env`, so the maths crates stay ledger-free |
| Blend v2 pool crate layout                                                      | File roles per contract                                      | See `docs/architecture.md`                                               |
| Stellar resource limits (PRD section 7)                                         | 128 KiB Wasm limit drives the split into several contracts   | None                                                                     |

## Options

1. SDK 30 with OpenZeppelin `main` pinned to a commit.
2. SDK 28 with the audited OpenZeppelin v0.8.0.
3. SDK 30 and write tokens, roles and pausing ourselves.

## Decision

Option 1.

- Option 2 loses the Protocol 30 ML-DSA host functions that the post-quantum requirements (PRD 13A) depend on.
- Option 3 means rewriting standard code that exists and is maintained.
- The OpenZeppelin crates are git dependencies with `rev = "c7e9cc845ccffc21a4caf24fca02eb84727db66f"`, added by the change that first uses each one. The README states that this commit is unreleased and not covered by the v0.8.0 audit.

Crates:

```
contracts/
├── libs/
│   ├── math/        ACT/360 interest, mul_div floor and ceil, pro-rata. Pure, no Env.
│   ├── fenwick/     binary indexed tree over rate ticks, generic over a node store. Pure.
│   └── clearing/    the clearing rule, generic over two prefix-sum sources. Pure.
├── interfaces/      shared types and contract client traits
├── registry/        listings, parameters, roles
├── auction/         commit, reveal, clear, settle
├── claim_token/     one SEP-41 token per series
├── locker/          collateral, obligations, margin, liquidation, redemption
├── oracle_guard/    guarded SEP-40 price
└── rate_feed/       term rate from cleared auctions
```

Build order: `libs` first, then `auction`, `claim_token`, `registry`, `locker`, `oracle_guard`, `rate_feed`. Each contract gets its own ADR before its code.

Testing tools: `proptest` for property and differential tests, added when the first property test is written.

## Consequences

- We depend on unaudited upstream code for tokens and roles. The pin stops it changing under us; moving the pin is a reviewed change.
- The pure crates use plain `i128` checked arithmetic. An intermediate product that does not fit `i128` is an error, not a wider type. The bound on amounts that guarantees this is stated and tested in `libs/math`.
- Six deployments must be wired together, so deployment is scripted.

## Open items

- When OpenZeppelin publishes a release on SDK 30, replace the commit pin with it.

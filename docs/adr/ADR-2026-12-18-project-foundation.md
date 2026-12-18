# ADR: Project foundation

- Status: Proposed
- Date: 2026-12-18
- Decided by:

## In plain words

Usance lives in one repository that holds the contracts now and the services and apps later. Each part uses the structure that suits it. A small set of automatic checks runs on every commit and push so the code stays consistent from the first day.

## Context

The PRD (`docs/prd/repo-auction-market.md`, section 12) calls for contracts, a keeper, an indexer, an API, a web app and an SDK. They share types and must be built and tested together, and they may be split into separate repositories later.

## References read

| Source                                                                | What we adopt                                                                           | What we change and why                                                                                     |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `stellar contract init` output (Stellar CLI 30.0.1)                   | Cargo workspace at the root, one crate per contract under `contracts/`, release profile | SDK pinned to `=30.0.0` instead of the template's `29`: the PRD needs the Protocol 30 host functions       |
| Blend v2 pool crate layout (`contract.rs`, `storage.rs`, `events.rs`) | The same file roles per contract                                                        | Domain modules must be pure, so they can be property-tested without a ledger                               |
| An existing in-house frontend repository's governance files           | Directives, ADR before code, hooks, commit lint, comment check, preflight               | One `main` branch instead of three; one ADR file instead of a pair; comments allowed in three narrow cases |

## Options

1. One monorepo: pnpm workspaces for TypeScript beside a Cargo workspace for Rust.
2. A repository per tier from the start.

## Decision

Option 1.

- pnpm workspaces (`apps/*`, `services/*`, `packages/*`) and a Cargo workspace (`contracts/*`) at the same root. Tier folders are created by the change that first needs them.
- Contracts follow a functional core with a thin contract shell; services follow ports and adapters; the web app is organised by feature with atomic design limited to the UI kit. Details in `docs/architecture.md`.
- Tooling: Prettier, `cargo fmt`, `cargo clippy -D warnings`, a comment checker, commitlint, Lefthook hooks, one `preflight.sh`, GitHub Actions.
- Toolchain pinned: Rust 1.91.1 with `wasm32v1-none`, soroban-sdk 30.0.0, Node 24, pnpm 10.28.2. `Cargo.lock` is committed so builds are reproducible.
- Licence Apache-2.0.

## Consequences

- One pull request can change a contract and its callers together.
- Splitting later means moving a folder with its history; the dependency direction in `docs/architecture.md` keeps that possible.
- CI does not yet build Wasm, because the Stellar CLI's installation method for CI has not been verified. The full preflight builds it locally.

## Open items

- How to install the Stellar CLI in GitHub Actions at a pinned version.
- Whether OpenZeppelin stellar-contracts v0.8.0 (pinned to soroban-sdk 28) works with soroban-sdk 30. To be settled in the first contract ADR.

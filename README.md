# Usance

A repo auction market on Stellar. Borrowers lock tokenized collateral and borrow USDC for a fixed term at a fixed rate; the rate is set by a sealed-bid auction in which every matched borrower and lender gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: in development, Stellar Testnet only, not audited.** Nothing here is ready for real funds.

## What is built so far

| Part                                                               | State                                              |
| ------------------------------------------------------------------ | -------------------------------------------------- |
| Repository, tooling and standards                                  | Done                                               |
| Contract libraries: interest maths, order tree, clearing rule      | Done, tested                                       |
| Auction contract: commit, reveal, clear, settle, refund            | Done, tested; not deployed                         |
| Claim token, locker: repay, collateral, liquidation, redemption    | Done, tested; not deployed                         |
| Oracle guard: median of independent sources                        | Done, tested; tried on Testnet with live providers |
| Rate feed                                                          | Done, tested; not deployed                         |
| Post-quantum accounts: ML-DSA wallets work with no contract change | Tested with real signatures                        |
| Hybrid admin: ML-DSA verifier for OpenZeppelin smart accounts      | Done, tested; on Testnet, not audited              |
| Keeper, indexer, API                                               | Not started                                        |
| Web app and docs site                                              | Not started                                        |

This table is updated in the same change that moves a row.

## Requirements

| Tool        | Version                                      |
| ----------- | -------------------------------------------- |
| Rust        | pinned in `rust-toolchain.toml`              |
| Stellar CLI | 30.0.1                                       |
| Node.js     | 24 (see `.nvmrc`)                            |
| pnpm        | pinned in `package.json` (`corepack enable`) |

## Run it

```bash
pnpm install     # tooling and git hooks
pnpm test        # contract tests
pnpm build       # compile contracts to Wasm
./scripts/preflight.sh
```

## Layout

```
contracts/   Soroban contracts and pure Rust libraries (Cargo workspace)
docs/        product requirements, architecture, standards, decision records
scripts/     preflight and checks
```

Services, the SDK and the apps are added as they are built. See [`docs/architecture.md`](docs/architecture.md).

## How this is built

The design is in [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md); every mechanism names the production system it follows. Decisions are recorded in [`docs/adr/`](docs/adr/) and accepted by a maintainer before code is written.

AI coding tools are used under the rules in [`AGENTS.md`](AGENTS.md). Every change is reviewed, run and committed by a person.

## Licence

Apache-2.0. See [`LICENSE`](LICENSE).

# Usance

A repo auction market on Stellar. Borrowers lock tokenized collateral and borrow USDC for a fixed term at a fixed rate; the rate is set by a sealed-bid auction in which every matched borrower and lender gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: in development, Stellar Testnet only, not audited.** Nothing here is ready for real funds.

## What is built so far

| Part                                                               | State                                 |
| ------------------------------------------------------------------ | ------------------------------------- |
| Repository, tooling and standards                                  | Done                                  |
| Contract libraries: interest maths, order tree, clearing rule      | Done, tested                          |
| Auction contract: commit, reveal, clear, settle, refund            | Done, tested; on Testnet              |
| Claim token, locker: repay, collateral, liquidation, redemption    | Done, tested; on Testnet              |
| Oracle guard: median of independent sources                        | Done, tested; on Testnet              |
| Rate feed                                                          | Done, tested; on Testnet              |
| Post-quantum accounts: ML-DSA wallets work with no contract change | Tested with real signatures           |
| Hybrid admin: ML-DSA verifier for OpenZeppelin smart accounts      | Done, tested; on Testnet, not audited |
| Keeper, indexer, API                                               | Not started                           |
| Web app and docs site                                              | Not started                           |

This table is updated in the same change that moves a row.

## On Testnet

Deployed on 21 Dec 2026 by `scripts/testnet/deploy.sh`, after the fixes in [the contract audit](docs/adr/ADR-2026-12-21-contract-audit.md). Every Usance contract below matches the reviewed build by Wasm hash. A redeployment gives new IDs, and this table changes with it.

| Contract                              | ID                                                                                                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auction                               | [`CDHS2FCRZWTWKUH3BG2ECTDCS5GH6XFCYKDTR3YW6GCVOTSMJK5KEQBP`](https://stellar.expert/explorer/testnet/contract/CDHS2FCRZWTWKUH3BG2ECTDCS5GH6XFCYKDTR3YW6GCVOTSMJK5KEQBP) |
| Locker                                | [`CDA2RFSSKHW2AQL2ZEGGRW7ORN3SLFP2QDMRC3KUYN7VUCANTMHKKYKB`](https://stellar.expert/explorer/testnet/contract/CDA2RFSSKHW2AQL2ZEGGRW7ORN3SLFP2QDMRC3KUYN7VUCANTMHKKYKB) |
| Oracle guard                          | [`CCVK4Y7DFY4DGSUD3JXDTBX7PV436TEHLV4224GQ6UNU3WWBVX4F23ZC`](https://stellar.expert/explorer/testnet/contract/CCVK4Y7DFY4DGSUD3JXDTBX7PV436TEHLV4224GQ6UNU3WWBVX4F23ZC) |
| Rate feed                             | [`CDZCWRANMKJC62MYPF7X4JRKQ7SO6DEBSLHRYOEXRHBKPSVICOPLUDBX`](https://stellar.expert/explorer/testnet/contract/CDZCWRANMKJC62MYPF7X4JRKQ7SO6DEBSLHRYOEXRHBKPSVICOPLUDBX) |
| Admin account (Ed25519 and ML-DSA)    | [`CBPMWLJTZIN6PN6Y6JX4YPJURT3ZZG2ZMFVHFE2HZSG6PITMQ5MKUAXK`](https://stellar.expert/explorer/testnet/contract/CBPMWLJTZIN6PN6Y6JX4YPJURT3ZZG2ZMFVHFE2HZSG6PITMQ5MKUAXK) |
| Guardian account (Ed25519 and ML-DSA) | [`CBOQ3DLXBFYGCXTYDJOXL5BUIDZDWPBYL32WFMMERWZ5JJALG2BLWMDP`](https://stellar.expert/explorer/testnet/contract/CBOQ3DLXBFYGCXTYDJOXL5BUIDZDWPBYL32WFMMERWZ5JJALG2BLWMDP) |
| ML-DSA-65 verifier                    | [`CCN3RJS2TFU44UH6P74UWNA2SFCMOGUCIIYO57D63LLE2RLMKPQDSPC4`](https://stellar.expert/explorer/testnet/contract/CCN3RJS2TFU44UH6P74UWNA2SFCMOGUCIIYO57D63LLE2RLMKPQDSPC4) |
| Ed25519 verifier                      | [`CASV4LSMP2EJCUG7SX5WSVBWFT5UYQ5BVKNZ4KTJDRTE7QG6NOOUGRLU`](https://stellar.expert/explorer/testnet/contract/CASV4LSMP2EJCUG7SX5WSVBWFT5UYQ5BVKNZ4KTJDRTE7QG6NOOUGRLU) |

Each claim token is created by the locker when its auction clears.

Admin and guardian calls, each signed with an Ed25519 and an ML-DSA key:

- Admin sets the auction's locker: [`7172913621c2…`](https://stellar.expert/explorer/testnet/tx/7172913621c25b6db71456eb6205c81d77d4afe96a95108ebb4e3fdff49a5586)
- Guardian pauses the auction: [`f4232fc8cd89…`](https://stellar.expert/explorer/testnet/tx/f4232fc8cd8914cbaeb3465c8b108853836703d983d85cfec13a252529f91859)
- Guardian unpauses it: [`c9943c1e461b…`](https://stellar.expert/explorer/testnet/tx/c9943c1e461bd0ba3f66d5a34f2f4ca494f47e5777d267b2db29f735328420d1)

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

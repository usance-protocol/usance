# Usance

A repo auction market on Stellar. Borrowers lock tokenized collateral and borrow USDC for a fixed term at a fixed rate; the rate is set by a sealed-bid auction in which every matched borrower and lender gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: in development, Stellar Testnet only, not audited.** Nothing here is ready for real funds.

## What is built so far

| Part                                                                   | State                                 |
| ---------------------------------------------------------------------- | ------------------------------------- |
| Repository, tooling and standards                                      | Done                                  |
| Contract libraries: interest maths, order tree, clearing rule          | Done, tested                          |
| Auction contract: commit, reveal, clear, settle, refund                | Done, tested; on Testnet              |
| Claim token, locker: repay, collateral, liquidation, redemption        | Done, tested; on Testnet              |
| Oracle guard: median of independent sources                            | Done, tested; on Testnet              |
| Rate feed                                                              | Done, tested; on Testnet              |
| Post-quantum accounts: ML-DSA wallets work with no contract change     | Tested with real signatures           |
| Hybrid admin: ML-DSA verifier for OpenZeppelin smart accounts          | Done, tested; on Testnet, not audited |
| Timelock: admin changes wait, guardian can cancel                      | Done, tested; on Testnet, not audited |
| TypeScript SDK: generated contract clients, sealed-bid hashing         | Done, tested                          |
| Indexer: permanent event archive in Postgres, tables folded from it    | Done, tested; follows Testnet         |
| Keeper: clears, settles, refunds, records rates, liquidates, pays rent | Tested on a local network             |
| API                                                                    | Not started                           |
| Web app and docs site                                                  | Not started                           |

This table is updated in the same change that moves a row.

## On Testnet

Deployed on 21 Dec 2026 by `scripts/testnet/deploy.sh`. Every change by the admin goes through the timelock, which waits 120 ledgers (about ten minutes) on Testnet and two days on Mainnet; the guardian can cancel it meanwhile. The deployment paid to keep every contract live for 120 days, so no user call pays catch-up rent ([storage record](docs/adr/ADR-2026-12-21-storage-lifetime.md)). Every Usance contract below matches the reviewed build by Wasm hash. A redeployment gives new IDs, and this table changes with it. The auction deployed here predates calendars and the guard fixed at deployment; the next deployment adds them.

| Contract                                         | ID                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timelock (admin of the contracts below)          | [`CDR6EDU3NCFSPGVHPEXPACBPOJQIK7NZDQVBN6A7SVTON5MXHURVHK34`](https://stellar.expert/explorer/testnet/contract/CDR6EDU3NCFSPGVHPEXPACBPOJQIK7NZDQVBN6A7SVTON5MXHURVHK34) |
| Auction                                          | [`CAJ57UVYAU7UVZPHWYKQFXX4B46KFRBRT37TWUVWAYXRZ7IVZL3OU6RF`](https://stellar.expert/explorer/testnet/contract/CAJ57UVYAU7UVZPHWYKQFXX4B46KFRBRT37TWUVWAYXRZ7IVZL3OU6RF) |
| Locker                                           | [`CB3P34Q7HC62WHQHRTVGQMTLXUAQYPIAEE3VHOO36UYDOX4TWQHI4GXZ`](https://stellar.expert/explorer/testnet/contract/CB3P34Q7HC62WHQHRTVGQMTLXUAQYPIAEE3VHOO36UYDOX4TWQHI4GXZ) |
| Oracle guard                                     | [`CB6CMDOB4XKUQD2J3QO7HAPPS6LJTZTQMZSCA2LR7OSFWZQXA5RWADCR`](https://stellar.expert/explorer/testnet/contract/CB6CMDOB4XKUQD2J3QO7HAPPS6LJTZTQMZSCA2LR7OSFWZQXA5RWADCR) |
| Rate feed                                        | [`CBKLTBXWYHEBDZYRAYMZ4ZKUSAWLLF3RHDQFBUWMYDV6ZWC2KGXKCVWS`](https://stellar.expert/explorer/testnet/contract/CBKLTBXWYHEBDZYRAYMZ4ZKUSAWLLF3RHDQFBUWMYDV6ZWC2KGXKCVWS) |
| Admin account, proposer (Ed25519 and ML-DSA)     | [`CA6ZBB2XQAFOPQPXQER5J7GF5GHA2SJRH77XQCULRKQ3E2VJY5E3LHNE`](https://stellar.expert/explorer/testnet/contract/CA6ZBB2XQAFOPQPXQER5J7GF5GHA2SJRH77XQCULRKQ3E2VJY5E3LHNE) |
| Backup account, proposer (Ed25519 and ML-DSA)    | [`CDAASMLXZEOGJP43K7P4Z4XEFV4YNDGJ54DAHVRDMDI6KFY263FQXRFD`](https://stellar.expert/explorer/testnet/contract/CDAASMLXZEOGJP43K7P4Z4XEFV4YNDGJ54DAHVRDMDI6KFY263FQXRFD) |
| Guardian account, canceller (Ed25519 and ML-DSA) | [`CB57MAS6OE7LF3EWXTBLUYGGK6QJYIX3LY5MXNFZ52ZOTAPMLOUXGYWR`](https://stellar.expert/explorer/testnet/contract/CB57MAS6OE7LF3EWXTBLUYGGK6QJYIX3LY5MXNFZ52ZOTAPMLOUXGYWR) |
| ML-DSA-65 verifier                               | [`CAXMMC63YCPTT5HN4GEISD6AP3HME5VS7GRO4IK7PECDFM6NHYTAX43R`](https://stellar.expert/explorer/testnet/contract/CAXMMC63YCPTT5HN4GEISD6AP3HME5VS7GRO4IK7PECDFM6NHYTAX43R) |
| Ed25519 verifier                                 | [`CALQ4KM72IVT5S6EHUHVGC7HVHNBKHIWWGZQCZX7KIJ2VCPAIBIVY7TL`](https://stellar.expert/explorer/testnet/contract/CALQ4KM72IVT5S6EHUHVGC7HVHNBKHIWWGZQCZX7KIJ2VCPAIBIVY7TL) |

Each claim token is created by the locker when its auction clears.

Governance on Testnet, each proposal and cancellation signed with an Ed25519 and an ML-DSA key:

- Admin queues setting the auction's locker: [`ef6bd1124eb6…`](https://stellar.expert/explorer/testnet/tx/ef6bd1124eb6f3d30bf98fc194ea87edb2df3a4092d341978452c8ce922a998f)
- Guardian cancels a queued role grant: [`e1871db25bd7…`](https://stellar.expert/explorer/testnet/tx/e1871db25bd7169e7a2e94d2b5d757f174dc6dc448da1a3119f0a726f0070740)
- The locker is set after the delay: [`3d15a9f45271…`](https://stellar.expert/explorer/testnet/tx/3d15a9f45271103c11fe9e06e94ea8a2fb3662cc63079243ece50ab3d5d6ae77)
- Price sources are set after the delay: [`9adf4fd83c38…`](https://stellar.expert/explorer/testnet/tx/9adf4fd83c38ba9bbece6940617875b694b13fc01a2fd8faf0c974b738a68b3a)
- Guardian pauses at once: [`7f9c4129c53b…`](https://stellar.expert/explorer/testnet/tx/7f9c4129c53b497238c077a1d67dc44ad5ea83df0f320057093ea867bb45b4ae)

The flow is described in [the timelock record](docs/adr/ADR-2026-12-21-timelock.md).

## Requirements

| Tool        | Version                                                                   |
| ----------- | ------------------------------------------------------------------------- |
| Rust        | pinned in `rust-toolchain.toml`                                           |
| Stellar CLI | 30.0.1                                                                    |
| Node.js     | 26, the active long-term line (see `.nvmrc`)                              |
| pnpm        | 12, pinned in `package.json`; install any pnpm and it switches to the pin |
| PostgreSQL  | 18, for the indexer and its tests                                         |
| Docker      | for the keeper's local-network test in the full preflight                 |

## Run it

```bash
npm install -g pnpm   # once
pnpm install     # tooling and git hooks
pnpm test        # contract tests
pnpm -r test     # TypeScript tests (the indexer's need Postgres, see CONTRIBUTING)
pnpm build       # compile contracts to Wasm
./scripts/preflight.sh
```

## Layout

```
contracts/   Soroban contracts and pure Rust libraries (Cargo workspace)
packages/    the TypeScript SDK: generated contract clients and the sealed-bid hash
services/    the indexer and the keeper; the API follows
docs/        product requirements, architecture, standards, decision records
scripts/     preflight, checks and the Testnet scripts
```

The apps are added as they are built. See [`docs/architecture.md`](docs/architecture.md).

## How this is built

The design is in [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md); every mechanism names the production system it follows. Decisions are recorded in [`docs/adr/`](docs/adr/) and accepted by a maintainer before code is written.

AI coding tools are used under the rules in [`AGENTS.md`](AGENTS.md). Every change is reviewed, run and committed by a person.

## Licence

Apache-2.0. See [`LICENSE`](LICENSE).

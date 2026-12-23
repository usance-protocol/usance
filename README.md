# Usance

A repo auction market on Stellar. Borrowers lock tokenized collateral and borrow USDC for a fixed term at a fixed rate; the rate is set by a sealed-bid auction in which every matched borrower and lender gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: in development, Stellar Testnet only, not audited.** Nothing here is ready for real funds.

## What is built so far

| Part                                                                                     | State                                                   |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Repository, tooling and standards                                                        | Done                                                    |
| Contract libraries: interest maths, order tree, clearing rule                            | Done, tested                                            |
| Auction contract: commit, reveal, clear, settle, refund                                  | Done, tested; on Testnet                                |
| Claim token, locker: repay, collateral, liquidation, redemption                          | Done, tested; on Testnet                                |
| Oracle guard: median of independent sources                                              | Done, tested; on Testnet                                |
| Rate feed                                                                                | Done, tested; on Testnet                                |
| Post-quantum accounts: ML-DSA wallets work with no contract change                       | Tested with real signatures                             |
| Hybrid admin: ML-DSA verifier for OpenZeppelin smart accounts                            | Done, tested; on Testnet, not audited                   |
| Timelock: admin changes wait, guardian can cancel                                        | Done, tested; on Testnet, not audited                   |
| TypeScript SDK: generated contract clients, sealed-bid hashing                           | Done, tested                                            |
| Indexer: permanent event archive in Postgres, tables folded from it                      | Done, tested; follows Testnet                           |
| Keeper: clears, settles, refunds, records rates, liquidates, pays rent                   | Tested on a local network                               |
| API: read-only history of auctions, rates, accounts and sales                            | Done, tested                                            |
| Brand kit and design system ([`brand/`](brand/), [design system](docs/design-system.md)) | Done; ADR accepted                                      |
| Web app: landing page, How it works, status page and the Desk                            | In progress; landing on mock data, status reads Testnet |
| Docs site                                                                                | Not started                                             |

This table is updated in the same change that moves a row.

## On Testnet

Deployed on 22 Dec 2026 by `scripts/testnet/deploy.sh`, built with Stellar CLI 30.0.1. Every change by the admin goes through the timelock, which waits 120 ledgers (about ten minutes) on Testnet and two days on Mainnet; the guardian can cancel it meanwhile. Every contract that did not change since 21 Dec reuses the code uploaded then (the same Wasm hash), which stays live until about 19 Apr 2027; only the auction's code is new. It was made during a rent spike on Testnet on the afternoon of 22 Dec, when rent briefly cost several hundred times its usual level, so it skipped the 120-day keep-alive (`USANCE_KEEP_LEDGERS=0`) and the auction's code and instance were extended to 32 days instead (about 51,500 test XLM); by that evening rent had fallen back about 660-fold ([storage record](docs/adr/ADR-2026-12-21-storage-lifetime.md)). A redeployment gives new IDs, and this table changes with it.

| Contract                                         | ID                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timelock (admin of the contracts below)          | [`CBCLWCWCT6MZCRY3VUQOFJNBKJY44VPIVQV5CZM6HYCRUCVY4X7JQPGM`](https://stellar.expert/explorer/testnet/contract/CBCLWCWCT6MZCRY3VUQOFJNBKJY44VPIVQV5CZM6HYCRUCVY4X7JQPGM) |
| Auction                                          | [`CBSIH55C74QVX7PF2LFAVSXTEATHKDY2QN42E743NHCIZZ4AZGZHYQHH`](https://stellar.expert/explorer/testnet/contract/CBSIH55C74QVX7PF2LFAVSXTEATHKDY2QN42E743NHCIZZ4AZGZHYQHH) |
| Locker                                           | [`CBXEGVSEGTHUTPLHVRXHFLSQV5TXYC7H5QPAC6USFJUA6IC3NAQE42KU`](https://stellar.expert/explorer/testnet/contract/CBXEGVSEGTHUTPLHVRXHFLSQV5TXYC7H5QPAC6USFJUA6IC3NAQE42KU) |
| Oracle guard                                     | [`CDVTARPJ5SD7CKKUK5JHQD6FJVVMA6QOBEETHA3H5KFHTRLH3NLKEXCB`](https://stellar.expert/explorer/testnet/contract/CDVTARPJ5SD7CKKUK5JHQD6FJVVMA6QOBEETHA3H5KFHTRLH3NLKEXCB) |
| Rate feed                                        | [`CBL5XL2SWHQUGL4UJGODYD5Q6EUEQJS6KDJRUW2BJAWCUAKVAD55TRZ7`](https://stellar.expert/explorer/testnet/contract/CBL5XL2SWHQUGL4UJGODYD5Q6EUEQJS6KDJRUW2BJAWCUAKVAD55TRZ7) |
| Admin account, proposer (Ed25519 and ML-DSA)     | [`CBSEQFRW7WB43PEWEEYFLEMCLV3YSYSFS5QJ4KSUZSX62GG6PDB6KTCT`](https://stellar.expert/explorer/testnet/contract/CBSEQFRW7WB43PEWEEYFLEMCLV3YSYSFS5QJ4KSUZSX62GG6PDB6KTCT) |
| Backup account, proposer (Ed25519 and ML-DSA)    | [`CBBL45HJWXGEMETTSMS7OTE3L7QDGNXLSXDESDE4U5SFH24TGU25WEDP`](https://stellar.expert/explorer/testnet/contract/CBBL45HJWXGEMETTSMS7OTE3L7QDGNXLSXDESDE4U5SFH24TGU25WEDP) |
| Guardian account, canceller (Ed25519 and ML-DSA) | [`CD5PE5DQKIZQBEESUSZGKMRRAQCSXQYFMURNE7CU5IY6LN476ZTOBRW2`](https://stellar.expert/explorer/testnet/contract/CD5PE5DQKIZQBEESUSZGKMRRAQCSXQYFMURNE7CU5IY6LN476ZTOBRW2) |
| ML-DSA-65 verifier                               | [`CD6PKJRMB6YVFKIC3T3LIOSXKRCP4JPWMMIK3QQTS6E3FNNGRPLPKHMN`](https://stellar.expert/explorer/testnet/contract/CD6PKJRMB6YVFKIC3T3LIOSXKRCP4JPWMMIK3QQTS6E3FNNGRPLPKHMN) |
| Ed25519 verifier                                 | [`CCMLNR7YN4SDDVA4QY7YFES7VJBRUAJ5RHRWILIBYSLG4ZZKPBQKDNJA`](https://stellar.expert/explorer/testnet/contract/CCMLNR7YN4SDDVA4QY7YFES7VJBRUAJ5RHRWILIBYSLG4ZZKPBQKDNJA) |

Each claim token is created by the locker when its auction clears.

Governance on Testnet, each proposal and cancellation signed with an Ed25519 and an ML-DSA key:

- Admin queues setting the auction's locker: [`828a17add380…`](https://stellar.expert/explorer/testnet/tx/828a17add3809225e4880de41b70aa98b3d1fde00f2d71a73e85a1572a29c1c2)
- Guardian cancels a queued role grant: [`8f344567fa3c…`](https://stellar.expert/explorer/testnet/tx/8f344567fa3cdfb34112685ea40f567bc0fd5cbe252f5cbb60edd8ee54102db9)
- The locker is set after the delay: [`b2a654b652a1…`](https://stellar.expert/explorer/testnet/tx/b2a654b652a16cb3adbf0b22857c7cfef1ab1d7af44a828e6b8a1f63af24614e)
- Price sources are set after the delay: [`aa656c17d680…`](https://stellar.expert/explorer/testnet/tx/aa656c17d680b77ed8c4096fb5506ac84eecf929404320c799008e586bb4753e), [`593af8edfbff…`](https://stellar.expert/explorer/testnet/tx/593af8edfbffaae43da76553d9e868c5420ec1eca5ec44933da07d0dda1d5427)
- Guardian pauses at once: [`6ddb98136aca…`](https://stellar.expert/explorer/testnet/tx/6ddb98136aca93aab96151a885a506685239722b0338c6b4aeaafa6e94dd952b)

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
packages/    the TypeScript SDK (contract clients, the sealed-bid hash) and the store (the indexed tables)
services/    the indexer, the keeper and the read-only API
docs/        product requirements, architecture, standards, decision records
scripts/     preflight, checks and the Testnet scripts
```

The apps are added as they are built. See [`docs/architecture.md`](docs/architecture.md).

## How this is built

The design is in [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md); every mechanism names the production system it follows. Decisions are recorded in [`docs/adr/`](docs/adr/) and accepted by a maintainer before code is written.

AI coding tools are used under the rules in [`AGENTS.md`](AGENTS.md). Every change is reviewed, run and committed by a person.

## Licence

Apache-2.0. See [`LICENSE`](LICENSE).

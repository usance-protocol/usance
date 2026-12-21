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
| Timelock: admin changes wait, guardian can cancel                  | Done, tested; on Testnet, not audited |
| Keeper, indexer, API                                               | Not started                           |
| Web app and docs site                                              | Not started                           |

This table is updated in the same change that moves a row.

## On Testnet

Deployed on 21 Dec 2026 by `scripts/testnet/deploy.sh`. Every change by the admin goes through the timelock, which waits 120 ledgers (about ten minutes) on Testnet and two days on Mainnet; the guardian can cancel it meanwhile. Every Usance contract below matches the reviewed build by Wasm hash. A redeployment gives new IDs, and this table changes with it.

| Contract                                         | ID                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timelock (admin of the contracts below)          | [`CB3JTBSOV7Y3T3SCXBKIA7736TDCRGF4L4MGIAUZQR5W26DX6IAIQUPD`](https://stellar.expert/explorer/testnet/contract/CB3JTBSOV7Y3T3SCXBKIA7736TDCRGF4L4MGIAUZQR5W26DX6IAIQUPD) |
| Auction                                          | [`CC6XIOFVFZR4AS6DKSCW3HPGMAPRIB4VF3SQJ52FNJWXYZ5QXV22XP7U`](https://stellar.expert/explorer/testnet/contract/CC6XIOFVFZR4AS6DKSCW3HPGMAPRIB4VF3SQJ52FNJWXYZ5QXV22XP7U) |
| Locker                                           | [`CCRN4J2PYG4UYFFLELNV7TISE7MYCQL464TMUTBQ72ECIIJYW2NIGX3B`](https://stellar.expert/explorer/testnet/contract/CCRN4J2PYG4UYFFLELNV7TISE7MYCQL464TMUTBQ72ECIIJYW2NIGX3B) |
| Oracle guard                                     | [`CBNYCJ4FJQ5W6LQPGIJIZNOKOYZO4ZDFPLFBQHONY3ZUPOJFRFUTIIPP`](https://stellar.expert/explorer/testnet/contract/CBNYCJ4FJQ5W6LQPGIJIZNOKOYZO4ZDFPLFBQHONY3ZUPOJFRFUTIIPP) |
| Rate feed                                        | [`CDRW7FRC26U4HICOGBA2F75YN67HUBNX3VJDIA4KWIVJE6OYQL5RSEXE`](https://stellar.expert/explorer/testnet/contract/CDRW7FRC26U4HICOGBA2F75YN67HUBNX3VJDIA4KWIVJE6OYQL5RSEXE) |
| Admin account, proposer (Ed25519 and ML-DSA)     | [`CAJ7F3ZTNJ6RIK63NKHINVXHD4YL5Q46S54DAM3HRQDN74AYEZ64JQVN`](https://stellar.expert/explorer/testnet/contract/CAJ7F3ZTNJ6RIK63NKHINVXHD4YL5Q46S54DAM3HRQDN74AYEZ64JQVN) |
| Backup account, proposer (Ed25519 and ML-DSA)    | [`CB7KQGXFFYZYWFD6F2YO46S4HRVQFEOZZNCIJZZGUNWHYMOF3ZQ73FMT`](https://stellar.expert/explorer/testnet/contract/CB7KQGXFFYZYWFD6F2YO46S4HRVQFEOZZNCIJZZGUNWHYMOF3ZQ73FMT) |
| Guardian account, canceller (Ed25519 and ML-DSA) | [`CBYGMA6X6TJ7WIIG77AMFCFUDQNBV6UBRVTJS3DOLZGVSZ2AJYBIH2UO`](https://stellar.expert/explorer/testnet/contract/CBYGMA6X6TJ7WIIG77AMFCFUDQNBV6UBRVTJS3DOLZGVSZ2AJYBIH2UO) |
| ML-DSA-65 verifier                               | [`CCBD3OOGY3NRTYLSQU2DUM5HIZ3RY5M6A5RHWHZO6XGFECSLZSWWQHVO`](https://stellar.expert/explorer/testnet/contract/CCBD3OOGY3NRTYLSQU2DUM5HIZ3RY5M6A5RHWHZO6XGFECSLZSWWQHVO) |
| Ed25519 verifier                                 | [`CDUFKHD53TW256UIVYBNITBEMARAQRN7Y6P7CQQ3O563UHRNYFXP2WPE`](https://stellar.expert/explorer/testnet/contract/CDUFKHD53TW256UIVYBNITBEMARAQRN7Y6P7CQQ3O563UHRNYFXP2WPE) |

Each claim token is created by the locker when its auction clears.

Governance on Testnet, each proposal and cancellation signed with an Ed25519 and an ML-DSA key:

- Admin queues setting the auction's locker: [`2b63ed8323fa…`](https://stellar.expert/explorer/testnet/tx/2b63ed8323fa799f0dd63174ae2993ed3bd0cdb845a96a54f897ffb68ff076ff)
- Guardian cancels a queued role grant: [`1daaade92140…`](https://stellar.expert/explorer/testnet/tx/1daaade9214042e058aa9c3dd2e38e9d0caa145457a58443aae1ec4a45862289)
- The locker is set after the delay: [`882d1ece6c33…`](https://stellar.expert/explorer/testnet/tx/882d1ece6c33141d329a4bffa6ab5abe332f997f3eed292ae0b4089427e195b9)
- Price sources are set after the delay: [`d6f48e6f6777…`](https://stellar.expert/explorer/testnet/tx/d6f48e6f6777fb8cdd6a10153a2b96f45705c1a01ab088ec09de715df08fd3bc)
- Guardian pauses at once: [`5fdbcc86be1a…`](https://stellar.expert/explorer/testnet/tx/5fdbcc86be1a01a215c0b636225283cbd676433c219da4138da539ac315ce8d2)

The full list is in [the timelock record](docs/adr/ADR-2026-12-21-timelock.md).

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

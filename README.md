# Usance

A repo auction market on Stellar. Borrowers lock tokenized collateral and borrow USDC for a fixed term at a fixed rate; the rate is set by a sealed-bid auction in which every matched borrower and lender gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: in development, Stellar Testnet only, not audited.** Nothing here is ready for real funds.

## What is built so far

| Part                                                                                                         | State                                                                        |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Repository, tooling and standards                                                                            | Done                                                                         |
| Contract libraries: interest maths, order tree, clearing rule                                                | Done, tested                                                                 |
| Auction contract: commit, reveal, clear, settle, refund                                                      | Done, tested; on Testnet                                                     |
| Sealed rates for future slots, automatic reveal by drand timelock                                            | Done, tested; checked against drand's own `tle`                              |
| Daily 7-day auctions, calendars up to 183 days ahead                                                         | Done, tested                                                                 |
| Lend vault: lender cash earns in Blend between auctions, BLND passed through per lender                      | Done, tested against Blend's Testnet code; not audited                       |
| Testnet stand-ins for USDY, USDM1 and BENJI, priced by a Testnet-only value feed                             | Done, tested                                                                 |
| Claim token, locker: repay, collateral, liquidation, redemption                                              | Done, tested; on Testnet                                                     |
| Oracle guard: median of independent sources                                                                  | Done, tested; on Testnet                                                     |
| Rate feed                                                                                                    | Done, tested; on Testnet                                                     |
| Post-quantum accounts: ML-DSA wallets work with no contract change                                           | Tested with real signatures                                                  |
| Hybrid admin: ML-DSA verifier for OpenZeppelin smart accounts                                                | Done, tested; on Testnet, not audited                                        |
| Timelock: admin changes wait, guardian can cancel                                                            | Done, tested; on Testnet, not audited                                        |
| TypeScript SDK: generated contract clients, sealed-bid hashing, timelock-sealed rates                        | Done, tested                                                                 |
| Indexer: permanent event archive in Postgres, tables folded from it                                          | Done, tested; follows Testnet                                                |
| Keeper: clears, settles, refunds, records rates, liquidates, pays rent, reveals sealed rates, runs the vault | Tested on a local network                                                    |
| API: read-only history of auctions, rates, accounts, sales and vault positions                               | Done, tested                                                                 |
| Brand kit and design system ([`brand/`](brand/), [design system](docs/design-system.md))                     | Done; ADR accepted                                                           |
| Web app: landing page, How it works, status page and the Desk                                                | In progress; landing on mock data, status reads Testnet                      |
| Whitepaper at `/whitepaper`; docs site at `/docs` (Fumadocs, static search)                                  | Whitepaper Draft 0.1 published; docs framework in place, pages being written |

This table is updated in the same change that moves a row.

## On Testnet

Deployed on 25 Dec 2026 by `scripts/testnet/deploy.sh`, `deploy-vault.sh`, `stand-ins.sh`, `rate-feed.sh` and `markets.sh`, built with Stellar CLI 30.0.1, and every instance and code entry extended 120 days ahead. Every change by the admin goes through the timelock, which waits 120 ledgers (about ten minutes) on Testnet and two days on the live network; the guardian can cancel it meanwhile. Usance's Testnet USDC is Blend's test USDC, which Blend's faucet hands out ([decision](docs/adr/ADR-2026-12-25-testnet-blend-pool.md)). Twelve markets run: CETES, tUSDY, tBENJI and tUSDM1, each for 7 days (an auction every day) and 28 and 91 days (every week). A redeployment gives new IDs, and these tables change with it.

| Contract                                         | ID                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timelock (owner of the contracts below)          | [`CBVI7WXITAYFMXEHMLRHWDYXNLWLPUK47WXMFMMB2Q2C5PIAD3ZGQVJH`](https://stellar.expert/explorer/testnet/contract/CBVI7WXITAYFMXEHMLRHWDYXNLWLPUK47WXMFMMB2Q2C5PIAD3ZGQVJH) |
| Auction                                          | [`CCPAQ23BPHP5V4SQFOSEORRAUTQ4SBJ2V4TK3IU34GIIG3FEZK22GPOI`](https://stellar.expert/explorer/testnet/contract/CCPAQ23BPHP5V4SQFOSEORRAUTQ4SBJ2V4TK3IU34GIIG3FEZK22GPOI) |
| Locker                                           | [`CCIQWZVITWHURS5P5ZU52A3DM5ZMAEWAUGASDY32MAL6X3PHPN735OAK`](https://stellar.expert/explorer/testnet/contract/CCIQWZVITWHURS5P5ZU52A3DM5ZMAEWAUGASDY32MAL6X3PHPN735OAK) |
| Oracle guard                                     | [`CBJEZ5WLXKGVCMNMKURUCXDGB6ENFJMHUXWQGHYLHJJQUCL2TZKEX7XL`](https://stellar.expert/explorer/testnet/contract/CBJEZ5WLXKGVCMNMKURUCXDGB6ENFJMHUXWQGHYLHJJQUCL2TZKEX7XL) |
| Rate feed                                        | [`CC4SBYFK5GTHV3VJEQ3TWIMTECVG3VVIZZDQAN46UF7SSEEYFRQGHWY7`](https://stellar.expert/explorer/testnet/contract/CC4SBYFK5GTHV3VJEQ3TWIMTECVG3VVIZZDQAN46UF7SSEEYFRQGHWY7) |
| Lend vault (on Blend's Testnet v2.1 pool)        | [`CAJS62TRH2D6IBCKXHZK4N22PTE7PEQMNTXATWGOTV2OW7LCBSNTRVHZ`](https://stellar.expert/explorer/testnet/contract/CAJS62TRH2D6IBCKXHZK4N22PTE7PEQMNTXATWGOTV2OW7LCBSNTRVHZ) |
| Test value feed (Testnet stand-ins only)         | [`CABPCZ76L4E4XXVKYH27V76SEYJA2ABKGYF2N3RLCIPEU6SNRCQADL7V`](https://stellar.expert/explorer/testnet/contract/CABPCZ76L4E4XXVKYH27V76SEYJA2ABKGYF2N3RLCIPEU6SNRCQADL7V) |
| Admin account, proposer (Ed25519 and ML-DSA)     | [`CCRQPSFGZ22CHIX7YFMCPOIORPJAURPGQOHKBQPCOC4T3ZH6JCTCL7AL`](https://stellar.expert/explorer/testnet/contract/CCRQPSFGZ22CHIX7YFMCPOIORPJAURPGQOHKBQPCOC4T3ZH6JCTCL7AL) |
| Backup account, proposer (Ed25519 and ML-DSA)    | [`CCSCPBVX3CLGGOU3A4DXZSEGXBLLZBFTVQTCZDWCIJENQFQ7YHYK7VZG`](https://stellar.expert/explorer/testnet/contract/CCSCPBVX3CLGGOU3A4DXZSEGXBLLZBFTVQTCZDWCIJENQFQ7YHYK7VZG) |
| Guardian account, canceller (Ed25519 and ML-DSA) | [`CB4YUBMCSWDAPVHAOHGK5CMHE2UC3BQPAJWXEESLQK2VZ4QAJGA33EFK`](https://stellar.expert/explorer/testnet/contract/CB4YUBMCSWDAPVHAOHGK5CMHE2UC3BQPAJWXEESLQK2VZ4QAJGA33EFK) |
| ML-DSA-65 verifier                               | [`CBMR3HMGD6AQ6RLTPC5LXGNYVIX2YPPDMUCCZCPRRJ3S6P5SJEUGRO7Q`](https://stellar.expert/explorer/testnet/contract/CBMR3HMGD6AQ6RLTPC5LXGNYVIX2YPPDMUCCZCPRRJ3S6P5SJEUGRO7Q) |
| Ed25519 verifier                                 | [`CC25FA2GAUVCXC7N56GCF3RDK3XN2XWCMO7RV5HWDG2UABBJBDKWL657`](https://stellar.expert/explorer/testnet/contract/CC25FA2GAUVCXC7N56GCF3RDK3XN2XWCMO7RV5HWDG2UABBJBDKWL657) |

| Asset or pool                        | ID                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| USDC (Blend's test issuer)           | [`CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU`](https://stellar.expert/explorer/testnet/contract/CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU) |
| tUSDY stand-in (revocable, clawback) | [`CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN`](https://stellar.expert/explorer/testnet/contract/CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN) |
| tBENJI stand-in (approval required)  | [`CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A`](https://stellar.expert/explorer/testnet/contract/CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A) |
| tUSDM1 stand-in (no issuer flags)    | [`CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB`](https://stellar.expert/explorer/testnet/contract/CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB) |
| Blend Testnet v2.1 pool              | [`CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q`](https://stellar.expert/explorer/testnet/contract/CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q) |

Each claim token is created by the locker when its auction clears.

Governance on Testnet, each proposal and cancellation signed with an Ed25519 and an ML-DSA key:

- Admin queues setting the auction's locker: [`5afc8a396df6…`](https://stellar.expert/explorer/testnet/tx/5afc8a396df67e0c0365dabe0a9974f2ce51cd1a28242d497a5141a0d0dcebae)
- Guardian cancels a queued role grant: [`4160f7dce6f7…`](https://stellar.expert/explorer/testnet/tx/4160f7dce6f7de14751b7ad73ac08f8abcc406a8df372b3c4ed47361e4c556b2)
- The locker is set after the delay: [`ae4c1d4742aa…`](https://stellar.expert/explorer/testnet/tx/ae4c1d4742aa552c5e07a5e351ac9a544deeb2c6f8b2a955045fa313211186b2)
- Price sources are set after the delay: [`e888a23087bb…`](https://stellar.expert/explorer/testnet/tx/e888a23087bbc04e78bcf1650db8d701271094dbf7a5a2cda50df45848f740d9), [`ac5e526cbc5a…`](https://stellar.expert/explorer/testnet/tx/ac5e526cbc5ab4d6014d904b48616fd3f20523226f8d930d89e744296b4b75c3)
- The vault's cap is raised after the delay: [`09c0db15cfa5…`](https://stellar.expert/explorer/testnet/tx/09c0db15cfa545c425e5c8aebf64d410240a911829138a31c989dc235e06f520)
- Guardian pauses at once: [`4963bc876a33…`](https://stellar.expert/explorer/testnet/tx/4963bc876a33896c6b074b53680e9320e998687380225ef672a3928f58125239)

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

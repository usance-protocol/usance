# Usance

A repo auction market on Stellar. Borrowers lock tokenized collateral and borrow USDC for a fixed term at a fixed rate; the rate is set by a sealed-bid auction in which every matched borrower and lender gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: in development, Stellar Testnet only, not audited.** Nothing here is ready for real funds.

## What is built so far

| Part                                                                                                                                                                                                                                 | State                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository, tooling and standards                                                                                                                                                                                                    | Done                                                                                                                                                                                         |
| Contract libraries: interest maths, order tree, clearing rule                                                                                                                                                                        | Done, tested                                                                                                                                                                                 |
| Auction contract: commit, reveal, clear, settle, refund                                                                                                                                                                              | Done, tested; on Testnet                                                                                                                                                                     |
| Sealed rates for future slots, automatic reveal by drand timelock                                                                                                                                                                    | Done, tested; checked against drand's own `tle`                                                                                                                                              |
| Daily 7-day auctions, calendars up to 183 days ahead                                                                                                                                                                                 | Done, tested                                                                                                                                                                                 |
| Lend vault: lender cash earns in Blend between auctions, BLND passed through per lender                                                                                                                                              | Done, tested against Blend's Testnet code; not audited                                                                                                                                       |
| Testnet stand-ins for USDY, USDM1 and BENJI, priced by a Testnet-only value feed                                                                                                                                                     | Done, tested                                                                                                                                                                                 |
| Claim token, locker: repay, collateral, liquidation, redemption                                                                                                                                                                      | Done, tested; on Testnet                                                                                                                                                                     |
| Oracle guard: median of independent sources                                                                                                                                                                                          | Done, tested; on Testnet                                                                                                                                                                     |
| Rate feed                                                                                                                                                                                                                            | Done, tested; on Testnet                                                                                                                                                                     |
| Post-quantum accounts: ML-DSA wallets work with no contract change                                                                                                                                                                   | Tested with real signatures                                                                                                                                                                  |
| Hybrid admin: ML-DSA verifier for OpenZeppelin smart accounts                                                                                                                                                                        | Done, tested; on Testnet, not audited                                                                                                                                                        |
| Timelock: admin changes wait, guardian can cancel                                                                                                                                                                                    | Done, tested; on Testnet, not audited                                                                                                                                                        |
| TypeScript SDK: generated contract clients, sealed-bid hashing, timelock-sealed rates                                                                                                                                                | Done, tested                                                                                                                                                                                 |
| Indexer: permanent event archive in Postgres, tables folded from it                                                                                                                                                                  | Running on the OVH server, following Testnet                                                                                                                                                 |
| Keeper: clears, settles, refunds, records rates, liquidates, pays rent, reveals sealed rates, runs the vault                                                                                                                         | Running on the OVH server against Testnet                                                                                                                                                    |
| API: read-only history of auctions, rates, accounts, sales and vault positions                                                                                                                                                       | Running at https://148.113.179.65/v1                                                                                                                                                         |
| Brand kit and design system ([`brand/`](brand/), [design system](docs/design-system.md))                                                                                                                                             | Done; ADR accepted                                                                                                                                                                           |
| Web app: landing, How it works, Institutions, Security, Auctions, Rates, Liquidations, Accounts, What is live (with live contract state), Brand kit, legal drafts and the Desk (wallets, orders, loans, vault, tracked transactions) | In progress; landing, institutions, how it works and What is live read Testnet; the auction, rate, liquidation and account pages read the history API; the Desk signs with the user's wallet |
| Whitepaper at `/whitepaper`; docs site at `/docs` (Fumadocs, static search)                                                                                                                                                          | Whitepaper Draft 0.2 published; concept and security pages written                                                                                                                           |

This table is updated in the same change that moves a row.

## On Testnet

Deployed on 25 Dec 2026 by `scripts/testnet/deploy.sh`, `deploy-vault.sh`, `stand-ins.sh`, `rate-feed.sh` and `markets.sh`, built with Stellar CLI 30.1.0, and every instance and code entry extended 120 days ahead. Every change by the admin goes through the timelock, which waits 120 ledgers (about ten minutes) on Testnet and two days on the live network; the guardian can cancel it meanwhile. Usance's Testnet USDC is Blend's test USDC, which Blend's faucet hands out ([decision](docs/adr/ADR-2026-12-25-testnet-blend-pool.md)). Testers get 1,000 each of the tUSDY, tBENJI and tUSDM1 stand-ins from the Desk's Testnet guide, once a day, through the API's faucet ([decision](docs/adr/ADR-2026-12-26-testnet-faucet.md)); the docs list every contract and token under [Testnet](apps/web/content/docs/testnet). Twelve markets run: CETES, tUSDY, tBENJI and tUSDM1, each for 7 days (an auction every day) and 28 and 91 days (every week). A redeployment gives new IDs, and these tables change with it.

| Contract                                         | ID                                                                                                                                                                      |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timelock (owner of the contracts below)          | [`CBXFO2ZI77HNB6UILC6JQBCCJONRJUVV7TBUO2L6QZFMXSEBWD5XXPR7`](https://stellar.expert/explorer/testnet/contract/CBXFO2ZI77HNB6UILC6JQBCCJONRJUVV7TBUO2L6QZFMXSEBWD5XXPR7) |
| Auction                                          | [`CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73`](https://stellar.expert/explorer/testnet/contract/CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73) |
| Locker                                           | [`CAUI3AJHARAWWUUMQUNDRACNPJSQMIP3GDE7YI2SFMQV6KX2JE7GINIW`](https://stellar.expert/explorer/testnet/contract/CAUI3AJHARAWWUUMQUNDRACNPJSQMIP3GDE7YI2SFMQV6KX2JE7GINIW) |
| Oracle guard                                     | [`CD2JKSJNYIVGEIH7RXIXD5OD7U2HMVWD55ZB7UYJUGOWYN3EQUASYZL5`](https://stellar.expert/explorer/testnet/contract/CD2JKSJNYIVGEIH7RXIXD5OD7U2HMVWD55ZB7UYJUGOWYN3EQUASYZL5) |
| Rate feed                                        | [`CA7ENY2S5RJGZKUN65NDWD5SOMQSQZ6NTLODTAIUA35AEZS67SIR2GRP`](https://stellar.expert/explorer/testnet/contract/CA7ENY2S5RJGZKUN65NDWD5SOMQSQZ6NTLODTAIUA35AEZS67SIR2GRP) |
| Lend vault (on Blend's Testnet v2.1 pool)        | [`CBGYIUF3TVPFI47POLFTDZ6TDBAWKL74GVE7BST6VBV5SZZXRNBHYFG7`](https://stellar.expert/explorer/testnet/contract/CBGYIUF3TVPFI47POLFTDZ6TDBAWKL74GVE7BST6VBV5SZZXRNBHYFG7) |
| Test value feed (Testnet stand-ins only)         | [`CBX2ILIAOFLVKMMLJZD63CETOOZNTXKDG3D23WEAAZ6T7Z77JLLZHEQK`](https://stellar.expert/explorer/testnet/contract/CBX2ILIAOFLVKMMLJZD63CETOOZNTXKDG3D23WEAAZ6T7Z77JLLZHEQK) |
| Admin account, proposer (Ed25519 and ML-DSA)     | [`CDFN45MJKGHNFNQ4FEZDC2QVICJEME3I6UWEYPT7L3NN5BUNMGUP2XOM`](https://stellar.expert/explorer/testnet/contract/CDFN45MJKGHNFNQ4FEZDC2QVICJEME3I6UWEYPT7L3NN5BUNMGUP2XOM) |
| Backup account, proposer (Ed25519 and ML-DSA)    | [`CBANODTDCTHJUHNFV367HQK6EYSFCU223SAM47CNDC363OUHB64SOE2P`](https://stellar.expert/explorer/testnet/contract/CBANODTDCTHJUHNFV367HQK6EYSFCU223SAM47CNDC363OUHB64SOE2P) |
| Guardian account, canceller (Ed25519 and ML-DSA) | [`CDUIVMWPNELITKEG7ZQNWDP7I6IPRAFVMJZJATQNZUYLZ5KFMVU22LJR`](https://stellar.expert/explorer/testnet/contract/CDUIVMWPNELITKEG7ZQNWDP7I6IPRAFVMJZJATQNZUYLZ5KFMVU22LJR) |
| ML-DSA-65 verifier                               | [`CBW5IHUAIMPWBJHUJZZJ6LTHZEAKRFFWKJZAZX3AHBKLWVSDRHYHQNO2`](https://stellar.expert/explorer/testnet/contract/CBW5IHUAIMPWBJHUJZZJ6LTHZEAKRFFWKJZAZX3AHBKLWVSDRHYHQNO2) |
| Ed25519 verifier                                 | [`CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB`](https://stellar.expert/explorer/testnet/contract/CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB) |

| Asset or pool                        | ID                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| USDC (Blend's test issuer)           | [`CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU`](https://stellar.expert/explorer/testnet/contract/CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU) |
| tUSDY stand-in (revocable, clawback) | [`CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN`](https://stellar.expert/explorer/testnet/contract/CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN) |
| tBENJI stand-in (approval required)  | [`CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A`](https://stellar.expert/explorer/testnet/contract/CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A) |
| tUSDM1 stand-in (no issuer flags)    | [`CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB`](https://stellar.expert/explorer/testnet/contract/CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB) |
| Blend Testnet v2.1 pool              | [`CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q`](https://stellar.expert/explorer/testnet/contract/CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q) |

Each claim token is created by the locker when its auction clears.

Governance on Testnet, each proposal and cancellation signed with an Ed25519 and an ML-DSA key:

- Admin queues setting the auction's locker: [`4cbce5981414…`](https://stellar.expert/explorer/testnet/tx/4cbce59814144679c9cec05b61c9dbc576df5f226d9e9a9bfddadf35a61d7739)
- Guardian cancels a queued role grant: [`b13281af99af…`](https://stellar.expert/explorer/testnet/tx/b13281af99afd2e60a0b338991d05536d57265ae5eab04a255511eb69bc6a41d)
- The locker is set after the delay: [`e5a1d01dd323…`](https://stellar.expert/explorer/testnet/tx/e5a1d01dd32319b1a6539f88a66f84ecf5bfe6b370b19e84e9609bbdeb94a944)
- Price sources are set after the delay: [`a8d64a3981ec…`](https://stellar.expert/explorer/testnet/tx/a8d64a3981ec02061b223e7fa17a2b0e68c2de5a636f59e3c6f92c103481457a), [`db25617bbc4f…`](https://stellar.expert/explorer/testnet/tx/db25617bbc4fb4e15ec45dd6fbe8917e2a9b18e0e477e04dfddf6faecba3e8db)
- The vault's cap is raised after the delay: [`28d953f5a444…`](https://stellar.expert/explorer/testnet/tx/28d953f5a444392cb355175b54bf9167fcb37e9d9b409afdd29446a61c5a7618)
- Guardian pauses at once: [`5b85d3d16da2…`](https://stellar.expert/explorer/testnet/tx/5b85d3d16da2ca95ab2acccca8b294886830c09cb1fd0e3ee57dc80bb3e13a6a)

## Requirements

| Tool        | Version                                                                   |
| ----------- | ------------------------------------------------------------------------- |
| Rust        | pinned in `rust-toolchain.toml`                                           |
| Stellar CLI | 30.1.0                                                                    |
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
deploy/ovh/  Docker images and compose for running them on the server
docs/        product requirements, architecture, standards, decision records
scripts/     preflight, checks and the Testnet scripts
```

The apps are added as they are built. See [`docs/architecture.md`](docs/architecture.md).

## How this is built

The design is in [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md); every mechanism names the production system it follows. Decisions are recorded in [`docs/adr/`](docs/adr/) and accepted by a maintainer before code is written.

AI coding tools are used under the rules in [`AGENTS.md`](AGENTS.md). Every change is reviewed, run and committed by a person.

## Licence

Apache-2.0. See [`LICENSE`](LICENSE).

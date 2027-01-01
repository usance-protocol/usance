<div align="center">

<pre>
██╗   ██╗███████╗ █████╗ ███╗   ██╗ ██████╗███████╗
██║   ██║██╔════╝██╔══██╗████╗  ██║██╔════╝██╔════╝
██║   ██║███████╗███████║██╔██╗ ██║██║     █████╗  
██║   ██║╚════██║██╔══██║██║╚██╗██║██║     ██╔══╝  
╚██████╔╝███████║██║  ██║██║ ╚████║╚██████╗███████╗
 ╚═════╝ ╚══════╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝╚══════╝
</pre>

<strong>Fixed-rate, fixed-term repo auctions on Stellar.</strong><br>
Borrow USDC against tokenized treasuries at one rate, set by a sealed-bid auction.

</div>

[![CI](https://github.com/usance-protocol/usance/actions/workflows/ci.yml/badge.svg)](https://github.com/usance-protocol/usance/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)
[![Network: Stellar Testnet](https://img.shields.io/badge/Network-Stellar%20Testnet-2F5BFF)](https://stellar.expert/explorer/testnet)
[![Not audited](https://img.shields.io/badge/Audit-not%20yet-B42F18)](./SECURITY.md)

[![Stellar Soroban](https://img.shields.io/badge/Stellar-Soroban%20SDK%2030.1-000000?logo=stellar&logoColor=white)](https://developers.stellar.org/docs/build/smart-contracts/overview)
[![Rust](https://img.shields.io/badge/Rust-1.91-000000?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![Node.js](https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)

Usance is a fixed-rate, fixed-term lending market on Stellar, built as a repo: a borrower hands over tokenized collateral, receives USDC, and buys the collateral back at a fixed price on a fixed date. The rate is not quoted by anyone. It comes out of a sealed-bid auction in which every matched lender and borrower gets the same rate.

In trade finance, usance is the agreed time allowed to pay a bill.

> **Status: Stellar Testnet only, not audited.** Every token is a test token; nothing here uses real money.

## What Usance does

Lending protocols on Stellar today offer floating rates: the cost of a loan, and the return on a deposit, can change at any moment. Usance offers the other kind of loan, the one treasuries and money markets run on: a known rate for a known term.

- **Borrowers** hold tokenized real-world assets and want USDC for a set period without selling them. They lock the asset as collateral and owe a fixed amount at maturity.
- **Lenders** hold USDC and want a set return for a set period. They receive claim tokens that redeem for principal plus interest once the 24-hour repurchase window after maturity closes, and can hold or transfer them meanwhile.
- **Auctions** set the rate. Orders are sealed, so no one can see a rate and bid around it. After bidding closes the rates are revealed, and the contract clears the single rate at which the most lending and borrowing match. Everyone matched, on both sides, gets that rate.
- **Safeguards** protect lenders. Collateral is held by a contract, priced through an oracle guard, and kept above a maintenance margin. A loan that falls below it, or is not repaid in time, has its collateral sold in a falling-price auction, and the proceeds repay the lenders.
- **AI agents** can lend too. Usance's agent tools let an agent such as Claude read the markets and place sealed lend orders, and an agent lender account lets it lend a treasury's USDC on its own, within limits the owner sets and the network enforces.
- **USDC from other chains** reaches the Desk through Circle's CCTP: a lender on Ethereum, Base, Arbitrum and ten other chains moves USDC to their Stellar address from the Bring USDC page.
- **A public term rate** comes out of the auctions. The rate feed records every cleared auction and publishes a term rate for each length that any contract or app can read.

On Testnet, 13 markets run: CETES, tUSDY, tBENJI and tUSDM1 as collateral, each for 7 days (an auction every day) and for 28 and 91 days (an auction every week), plus a 1-day tUSDM1 market used for testing. Every market lends Blend's test USDC.

**Try it:** the **[Desk](https://usance-p.vercel.app/desk)** connects a Stellar wallet, lends and borrows in the live Testnet auctions, and shows the whole market. The **[Testnet guide](https://usance-p.vercel.app/desk/testnet)** hands out test XLM, USDC and collateral.

**Read:** the **[docs](https://usance-p.vercel.app/docs)** (every [contract](https://usance-p.vercel.app/docs/testnet/contracts) and [token](https://usance-p.vercel.app/docs/testnet/tokens) on Testnet), the **[whitepaper](https://usance-p.vercel.app/whitepaper)** and the history **[API](https://148.113.179.65/openapi.json)**.

**Watch:** [the Usance pitch](https://youtu.be/TJd7nxrwE2A), [how Usance works](https://youtu.be/zIJgMmz6_nE) and the [technical overview](https://youtu.be/eR_4JE4F9Wk).

## Who it's for

- **Holders of tokenized real-world assets** (treasury funds, T-bills, money market funds) who need USDC for a set period without selling, and want to know the cost of that loan before they take it.
- **USDC holders** who want a set return for a set term, instead of a rate that moves with every deposit and withdrawal in a pool.
- **Teams that run AI agents** and want them to put idle USDC to work at a fixed rate without handing them the money: the agent's key can only lend through Usance, up to a limit, until a date.
- **Builders on Stellar** who need a term rate to price anything else: the rate feed publishes one from real cleared auctions, and any contract or app can read it.

## How a loan works

1. **Commit.** Lenders and borrowers send sealed orders: an amount and a hidden rate. Borrowers lock collateral against the auction's rate cap, and every order posts a small reveal bond.
2. **Reveal.** After bidding closes, each rate is revealed. An order sealed to the drand time beacon is revealed by the keeper, so its owner need not return.
3. **Clear.** The contract finds the single rate where lending and borrowing meet, and fills orders at that rate.
4. **Settle.** Borrowers receive USDC. Lenders receive SEP-41 claim tokens.
5. **Repay.** Borrowers repay before the repurchase window closes and take their collateral back. A loan below its maintenance margin, or not repaid, is closed by a falling-price sale of its collateral.

Each cleared auction is recorded by the rate feed, which publishes a public term rate for 7, 28 and 91 days.

## Architecture

```mermaid
flowchart LR
    subgraph WEB["Web · Next.js on Vercel"]
        SITE["Site, docs, whitepaper"]
        DESK["Desk<br/>Stellar Wallets Kit"]
    end
    subgraph CHAIN["Stellar Testnet · Soroban"]
        AUC["Auction"]
        LOCK["Locker<br/>claim tokens"]
        ORA["Oracle guard"]
        FEED["Rate feed"]
        VAULT["Lend vault"]
        TL["Timelock<br/>guardian"]
        BLEND["Blend pool"]
    end
    subgraph SVC["Services · OVH, Docker"]
        IDX["Indexer"]
        PG[("Postgres")]
        API["API<br/>history, faucet"]
        KEEP["Keeper"]
    end
    DESK -- "signed by the user's wallet" --> AUC
    DESK --> LOCK
    DESK --> VAULT
    DESK --> API
    SITE --> API
    AUC --> LOCK
    LOCK --> ORA
    FEED -- "reads cleared auctions" --> AUC
    VAULT --> BLEND
    VAULT --> AUC
    TL -. "owns" .-> AUC
    IDX -- "events" --> PG
    API --> PG
    KEEP -- "opens, reveals, clears, settles, liquidates" --> AUC
    KEEP --> LOCK
    KEEP -- "records rates" --> FEED
    CHAIN -. "events" .-> IDX
```

The contracts are written in Rust with the Soroban SDK. The indexer keeps every contract event in Postgres, because public RPC nodes keep events for about a week. The API serves that history and runs the Testnet collateral faucet. The keeper calls the permissionless functions on time. None of the services holds users' funds. See [`docs/architecture.md`](docs/architecture.md).

## What works today

Everything below is implemented, tested and running on Stellar Testnet. None of it has been independently audited.

### Contracts (Soroban, Rust)

| Contract            | What it does                                                                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Auction             | Takes sealed orders with a reveal bond, reveals them, clears one uniform rate, settles fills and refunds the rest. Runs one-off auctions and fixed calendars per market.                                                                                                                   |
| Locker              | Holds collateral, opens a loan series for each cleared auction and mints its SEP-41 claim token. Handles repayment, adding and withdrawing collateral, redemption at maturity, and falling-price collateral sales.                                                                         |
| Oracle guard        | Prices each token from its configured sources (SEP-40 and Chainlink feeds), requires a quorum, drops stale or diverging readings and bounds the price with a cap or a band. On Testnet, USDC uses two sources with a quorum of two; CETES uses one; the stand-ins use the test value feed. |
| Rate feed           | Records each cleared auction and publishes a volume-weighted term rate per loan length. It has no owner.                                                                                                                                                                                   |
| Lend vault          | Keeps lenders' waiting USDC in Blend's Testnet pool, queues their sealed offers for coming auctions and passes Blend's BLND rewards through to each lender.                                                                                                                                |
| Timelock            | Owns the auction, locker, oracle guard and lend vault; the rate feed has no owner. Each privileged change waits 120 ledgers on Testnet, and a guardian can cancel it or pause at once.                                                                                                     |
| Governance accounts | The proposer, backup and guardian are smart accounts that need both an Ed25519 and an ML-DSA-65 signature for every action.                                                                                                                                                                |
| Test value feed     | Prices the Testnet stand-ins, set by the deployer's key. It refuses to run on any other network.                                                                                                                                                                                           |

### Sealed bids

- A commitment is a SHA-256 hash of the rate and a salt, bound to the owner, the auction, the contract and the network, so a copied or replayed commitment is worthless.
- An order can carry its rate time-locked to the drand quicknet round at the close; the keeper reveals it then, so the owner need not return. This is checked against drand's own `tle` tool.
- Wallets that sign with ML-DSA work with no contract change; a test takes one through a whole loan.

### Services (TypeScript, on an OVH server in Docker)

| Service | What it does                                                                                                                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Indexer | Archives every contract event in Postgres and folds the tables the API serves.                                                                                                                                         |
| API     | Serves auctions, orders, rates, sales, accounts and vault positions at [`https://148.113.179.65/v1`](https://148.113.179.65/openapi.json), and runs the Testnet collateral faucet (`POST /v1/faucet`).                 |
| Keeper  | Opens calendar auctions, reveals time-locked orders, clears, settles, refunds, records rates, starts and restarts collateral sales, runs the vault and extends contract storage, all through permissionless functions. |

None of the services holds users' funds. The database is backed up every night, encrypted, and test-restored every week.

### Agents (TypeScript, `packages/agent-tools`)

- **Usance agent tools:** a Model Context Protocol server (`usance-agent-tools`) that an agent runs on its own machine. It serves the 2026-07-28 protocol and older 2025 clients. Read tools: markets, term rates, auctions taking orders, one auction, an account's orders, claims, loans and vault position, and a lend preview from the contracts' own arithmetic. Action tools: prepare a sealed lend order (its rate time-locked and revealed by the keeper, so the agent never has to come back), cancel an order, redeem claims, deposit in the Lend vault, and send a transaction its owner signed. There are no borrowing tools. Contract addresses come from the API and can be pinned, and an owner's limits (lowest rate, longest term, largest order) are checked before anything reaches the chain.
- **Agent lender account:** OpenZeppelin's smart account with its spending-limit and recipient-guard policies, deployed as OpenZeppelin publishes them. `usance-agent-account` creates one and grants an agent key four rules, each with an end date: the auction, the claims locker, the Lend vault, and USDC capped at a limit per period and payable only to the auction and the vault. The owner keeps the account's own rule and can withdraw, change the limits or remove the agent at any time. With the account set, the agent tools sign as the agent through it and send the transaction themselves. Details: [Usance for AI agents](https://usance-p.vercel.app/docs/testnet/agents).

### Web app (Next.js, on Vercel)

- **Desk:** connects xBull, LOBSTR, Albedo, Hana, Varial, Ledger and MetaMask through the Stellar Wallets Kit (Freighter connects through Varial). Separate Lend and Borrow flows place sealed orders with a live preview computed from the contracts' own arithmetic. It manages loans (repay, add or withdraw collateral), redeems claims, runs the lend vault, buys collateral from open sales, and adds missing assets to the wallet. Every transaction shows seven tracked steps, from preparation to its record in the indexer. A Schedule page shows every market's calendar: what is taking orders now, when each market opens next (7-day auctions daily, 28- and 91-day auctions every Friday, from 18:00 UTC), each auction's order and reveal windows for the week, your own repayment and redemption dates, and a button that adds any of them to Google Calendar. Market pages show live activity, auction history, term rates and liquidations.
- **Browser notifications:** switched on from the Desk's account menu or the Positions card. While a Desk tab is open, even in the background, the browser shows a notice when the account's rate is revealed, a hand-revealed order's window opens or nears its end, an auction clears (matched in full, in part, or not) or fails, a loan's repayment window is 24 hours or 1 hour from closing, claims can be redeemed, a sale starts on the account's collateral, or a transaction finishes in a hidden tab. The Desk works these out in the browser from the API and the chain every 60 seconds; nothing is sent to a server, and notices carry no amounts or addresses. With the tab in view, the same events appear as on-page notices. Details: [Desk notifications](https://usance-p.vercel.app/docs/testnet/notifications).
- **Bring USDC (coming soon on Testnet):** a Desk page that moves USDC from thirteen Testnet chains (Ethereum, Base, Arbitrum, OP, Arc, Avalanche, Polygon, Unichain, World Chain, Ink, Monad, Sei and Linea) to the user's Stellar address with Circle's CCTP: connect an Ethereum wallet, pick the chain and amount, see Circle's live fee and what arrives, add Circle's USDC trustline, approve and burn, wait for Circle's attestation, then sign the Stellar mint through Circle's `CctpForwarder`. The user pays the fees on both chains; no Usance server is involved. The transfer itself works on Testnet today ([proven below](#proven-end-to-end-on-testnet), from Arc and from Base). What is coming soon is lending what arrives: CCTP delivers Circle's test USDC, while Usance's Testnet markets lend Blend's test USDC, because the Lend vault earns in Blend's Testnet pool and that pool only takes Blend's token. So the page keeps its burn step closed on Testnet, and it opens on its own once the markets' USDC is the one CCTP mints, as on Stellar's live network. Every step before the burn works today, and a transfer started elsewhere can be finished from the page. Details: [Bring USDC from another chain](https://usance-p.vercel.app/docs/testnet/bring-usdc).
- **Testnet guide:** test XLM from Friendbot, test USDC from Blend, and 1,000 each of tUSDY, tBENJI and tUSDM1 from the faucet, once every 24 hours per address and per IP address.
- **Site:** how it works, institutions, security, the public auction, rate and liquidation record, and What is live, all reading Testnet or the API.
- **Docs and whitepaper:** concepts, security, agents, bringing USDC from another chain, and every Testnet contract and token.

### Proven end to end on Testnet

Test runs drive the real contracts with the Desk's own code, and check every balance to the unit:

- Sealed lending and borrowing orders, cancellation, automatic reveal by the keeper, an owner revealing their own order, clearing and settlement.
- Adding and withdrawing collateral, partial and full repayment with the collateral returned.
- Vault deposit, queued and cancelled offers, withdrawal and the BLND claim.
- Buying collateral from an open sale.
- A new account taking test collateral from the faucet.
- An AI agent lending through the agent tools (`USANCE_AGENT_E2E=1`): it found auction 39, committed a sealed order [`7799a5320bf8…`](https://stellar.expert/explorer/testnet/tx/7799a5320bf8521429e2412630c11e4a8871ea83f2b9230251081e0ac864ec73), saw Usance's API record it, cancelled it [`041ad70ab85b…`](https://stellar.expert/explorer/testnet/tx/041ad70ab85bce9fa4a61ab4776cd8f5f4c91ca33a2431311052d7a9920029ef), and committed a second one [`13caaebc5711…`](https://stellar.expert/explorer/testnet/tx/13caaebc5711ceecfbf31cd521431899ad06560ed3208467493bd3cf6620df9b) left for the keeper to reveal.
- An agent lender account on its limits: account [`CA27WE46…QPTZ`](https://stellar.expert/explorer/testnet/contract/CA27WE46EXLN7BMZ4FT33SESA4IP4444H25T7W6HVCU3SLCOWCOXQPTZ) created [`2f8e770f7435…`](https://stellar.expert/explorer/testnet/tx/2f8e770f743585140718feb290e7b3732ebfb01502f30483d4124ca10b6e6391), funded with 100 USDC [`3d67f0bef203…`](https://stellar.expert/explorer/testnet/tx/3d67f0bef2036f2211e83408ef4717c159742d8c646340b605d2e76588b52e42), and given an agent key with a 30 USDC daily limit [`7427ffa1d780…`](https://stellar.expert/explorer/testnet/tx/7427ffa1d78034c731e066fc58bc868ec29c710dd057e1f4ce254f4dbd7138b4). The agent lent 10 USDC through `usance_prepare_lend_order`, signed as the account [`8cdbbbb2bd05…`](https://stellar.expert/explorer/testnet/tx/8cdbbbb2bd055174883788055ebdb1b5778697731d714570ef1383f61922f07d). The account refused everything outside its rules, each refusal failing on chain with OpenZeppelin's error code: USDC sent to the owner instead of the auction or vault, #3245 [`a50cf89c8e21…`](https://stellar.expert/explorer/testnet/tx/a50cf89c8e215215276be1364c358cabc7d7a4fe7482c0fcf13ee3fa670e3793); 31 USDC, over the limit, #3221 [`7381c173f13e…`](https://stellar.expert/explorer/testnet/tx/7381c173f13ea9c15f8e8fba30a4a658b606eb72281b319ee6f4f01f411e2b73); removing its own USDC rule, #3002 [`75d71600dbf1…`](https://stellar.expert/explorer/testnet/tx/75d71600dbf13028fc340884bcd3ae777908c24d3bdec397c5fe0321440c6b2f); and moving XLM, a token it has no rule for, #3002 [`360f7015617e…`](https://stellar.expert/explorer/testnet/tx/360f7015617e5943b86a8a0fbff5d8a7124d1ba909a7ec61ac12068354bbe018). Those four were sent on purpose so the refusals are on the ledger. The Testnet run (`USANCE_AGENT_ACCOUNT_E2E=1`, [`account.testnet.test.ts`](packages/agent-tools/test/account.testnet.test.ts)) checks the same refusals, and a second order past the daily limit (#3221), by simulation before sending.
- Bringing USDC to Stellar with Circle's CCTP, through the Desk's own transfer code (`pnpm --filter @usance/web e2e:testnet bridge`), to [`GDNDOQ…PAQQ`](https://stellar.expert/explorer/testnet/account/GDNDOQ5ZNNHKOSGHAFJCQ7NPHB3UYEDOTWCXR4QBH5EUTPLNMSINPAQQ), which received exactly what was burned (Circle's standard transfer fee to Stellar is 0):

  | Route                   | Approve                                                                                                                | Burn (Circle `TokenMessengerV2`)                                                                                       | Delivered on Stellar (`CctpForwarder.mint_and_forward`)                                                                    | Amount    |
  | ----------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------- |
  | Arc Testnet to Stellar  | [`0x51b6aa5d…`](https://explorer.testnet.arc.io/tx/0x51b6aa5dba075ef97e890cac10363fa7a725551c901fcd6953e9ce5aa665dbb5) | [`0xc2dea7d8…`](https://explorer.testnet.arc.io/tx/0xc2dea7d85f043efd21f92b3f8edd21b36a67909280bb26863a677747e526faac) | [`0acede99…`](https://stellar.expert/explorer/testnet/tx/0acede997130c180852f2aea5199d7e815e0b3d6da3dacb964135a687bfe5eaa) | 19.9 USDC |
  | Base Sepolia to Stellar | [`0x2c81a44a…`](https://sepolia.basescan.org/tx/0x2c81a44a4e1c5572ef329e3ea95e95b2d0531e39f354c554ec4a08acb694c0d1)    | [`0x7e18b39d…`](https://sepolia.basescan.org/tx/0x7e18b39d6f2d73c35c76a8c90cbddd285778ef879f51450a6cff1da6830fed3d)    | [`0abd4808…`](https://stellar.expert/explorer/testnet/tx/0abd4808f3a37c843bf1851fea923b3601438df96078c08e0ea79c012b1b48e6) | 20 USDC   |

  Circle confirmed the Arc burn within seconds and the Base burn about 17 minutes after Base finalized it. The USDC that arrived is Circle's test USDC, which is why lending it is still coming soon (see [Web app](#web-app-nextjs-on-vercel)).

## On Testnet

Deployed by `scripts/testnet/deploy.sh`, `deploy-vault.sh`, `stand-ins.sh`, `rate-feed.sh` and `markets.sh`, built with Stellar CLI 30.1.0, and every instance and code entry extended 120 days ahead. Every change by the admin goes through the timelock, which waits 120 ledgers (about ten minutes) on Testnet and two days on the live network; the guardian can cancel it meanwhile. Usance's Testnet USDC is Blend's test USDC, which Blend's faucet hands out ([decision](docs/adr/ADR-2026-12-25-testnet-blend-pool.md)). Testers get 1,000 each of the tUSDY, tBENJI and tUSDM1 stand-ins from the Desk's Testnet guide, once every 24 hours, through the API's faucet ([decision](docs/adr/ADR-2026-12-26-testnet-faucet.md)); the docs list every contract and token under [Testnet](apps/web/content/docs/testnet). Thirteen markets run: CETES, tUSDY, tBENJI and tUSDM1, each for 7 days (an auction every day) and 28 and 91 days (every week), and a 1-day tUSDM1 market for testing. A redeployment gives new IDs, and these tables change with it.

| Contract                                                             | ID                                                                                                                                                                      |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Timelock (owner of the auction, locker, oracle guard and lend vault) | [`CBXFO2ZI77HNB6UILC6JQBCCJONRJUVV7TBUO2L6QZFMXSEBWD5XXPR7`](https://stellar.expert/explorer/testnet/contract/CBXFO2ZI77HNB6UILC6JQBCCJONRJUVV7TBUO2L6QZFMXSEBWD5XXPR7) |
| Auction                                                              | [`CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73`](https://stellar.expert/explorer/testnet/contract/CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73) |
| Locker                                                               | [`CAUI3AJHARAWWUUMQUNDRACNPJSQMIP3GDE7YI2SFMQV6KX2JE7GINIW`](https://stellar.expert/explorer/testnet/contract/CAUI3AJHARAWWUUMQUNDRACNPJSQMIP3GDE7YI2SFMQV6KX2JE7GINIW) |
| Oracle guard                                                         | [`CD2JKSJNYIVGEIH7RXIXD5OD7U2HMVWD55ZB7UYJUGOWYN3EQUASYZL5`](https://stellar.expert/explorer/testnet/contract/CD2JKSJNYIVGEIH7RXIXD5OD7U2HMVWD55ZB7UYJUGOWYN3EQUASYZL5) |
| Rate feed                                                            | [`CA7ENY2S5RJGZKUN65NDWD5SOMQSQZ6NTLODTAIUA35AEZS67SIR2GRP`](https://stellar.expert/explorer/testnet/contract/CA7ENY2S5RJGZKUN65NDWD5SOMQSQZ6NTLODTAIUA35AEZS67SIR2GRP) |
| Lend vault (on Blend's Testnet v2.1 pool)                            | [`CBGYIUF3TVPFI47POLFTDZ6TDBAWKL74GVE7BST6VBV5SZZXRNBHYFG7`](https://stellar.expert/explorer/testnet/contract/CBGYIUF3TVPFI47POLFTDZ6TDBAWKL74GVE7BST6VBV5SZZXRNBHYFG7) |
| Test value feed (Testnet stand-ins only)                             | [`CBX2ILIAOFLVKMMLJZD63CETOOZNTXKDG3D23WEAAZ6T7Z77JLLZHEQK`](https://stellar.expert/explorer/testnet/contract/CBX2ILIAOFLVKMMLJZD63CETOOZNTXKDG3D23WEAAZ6T7Z77JLLZHEQK) |
| Admin account, proposer (Ed25519 and ML-DSA)                         | [`CDFN45MJKGHNFNQ4FEZDC2QVICJEME3I6UWEYPT7L3NN5BUNMGUP2XOM`](https://stellar.expert/explorer/testnet/contract/CDFN45MJKGHNFNQ4FEZDC2QVICJEME3I6UWEYPT7L3NN5BUNMGUP2XOM) |
| Backup account, proposer (Ed25519 and ML-DSA)                        | [`CBANODTDCTHJUHNFV367HQK6EYSFCU223SAM47CNDC363OUHB64SOE2P`](https://stellar.expert/explorer/testnet/contract/CBANODTDCTHJUHNFV367HQK6EYSFCU223SAM47CNDC363OUHB64SOE2P) |
| Guardian account, canceller (Ed25519 and ML-DSA)                     | [`CDUIVMWPNELITKEG7ZQNWDP7I6IPRAFVMJZJATQNZUYLZ5KFMVU22LJR`](https://stellar.expert/explorer/testnet/contract/CDUIVMWPNELITKEG7ZQNWDP7I6IPRAFVMJZJATQNZUYLZ5KFMVU22LJR) |
| ML-DSA-65 verifier                                                   | [`CBW5IHUAIMPWBJHUJZZJ6LTHZEAKRFFWKJZAZX3AHBKLWVSDRHYHQNO2`](https://stellar.expert/explorer/testnet/contract/CBW5IHUAIMPWBJHUJZZJ6LTHZEAKRFFWKJZAZX3AHBKLWVSDRHYHQNO2) |
| Ed25519 verifier                                                     | [`CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB`](https://stellar.expert/explorer/testnet/contract/CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB) |

| Asset or pool                        | ID                                                                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| USDC (Blend's test issuer)           | [`CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU`](https://stellar.expert/explorer/testnet/contract/CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU) |
| tUSDY stand-in (revocable, clawback) | [`CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN`](https://stellar.expert/explorer/testnet/contract/CBTWVCZPMCWF4GKC67TVT2MTBHSUVFMDSOA5QKJSGMXIBOVOEBISFRZN) |
| tBENJI stand-in (approval required)  | [`CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A`](https://stellar.expert/explorer/testnet/contract/CCJ7LX2BTTWI35YHCAGIBUSTWK36MUHS3KW4KO6Z4OG3M6CDC3ZVUJ4A) |
| tUSDM1 stand-in (no issuer flags)    | [`CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB`](https://stellar.expert/explorer/testnet/contract/CDJZQAJLMHN7SQO7KKEXQTG7OIY72DUV6ZTC2WECUB4G6HIYNTTPXIWB) |
| Blend Testnet v2.1 pool              | [`CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q`](https://stellar.expert/explorer/testnet/contract/CB3447A446DY3USGWPIDXTNQHF5EX24XDQA2EN6TAZP62JTPBTNOA52Q) |

Each claim token is created by the locker when its auction clears.

Agent lender accounts, built by `scripts/testnet/agent-policies.sh` from OpenZeppelin's pinned commit and extended 120 days ahead:

| Contract or code                                | ID                                                                                                                                                                      |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent account code (OpenZeppelin smart account) | `d22b66a35c616a3420455e0e3fd503a53dd5c3e4131684f4c0adc69ad203bec2`                                                                                                      |
| Spending limit policy                           | [`CAFWDREHTSURLZYMMBTDNWWOQPDKZ24Y7ZA3A2M4SMRSLF25EISGJH3U`](https://stellar.expert/explorer/testnet/contract/CAFWDREHTSURLZYMMBTDNWWOQPDKZ24Y7ZA3A2M4SMRSLF25EISGJH3U) |
| Recipient guard policy                          | [`CBUMABMC4GUT66CJUSEVNLCFSSP23ZFQVEOBBZ72JXG5HUGTN5AISAAT`](https://stellar.expert/explorer/testnet/contract/CBUMABMC4GUT66CJUSEVNLCFSSP23ZFQVEOBBZ72JXG5HUGTN5AISAAT) |

Governance on Testnet, each proposal and cancellation signed with an Ed25519 and an ML-DSA key:

- Admin queues setting the auction's locker: [`4cbce5981414…`](https://stellar.expert/explorer/testnet/tx/4cbce59814144679c9cec05b61c9dbc576df5f226d9e9a9bfddadf35a61d7739)
- Guardian cancels a queued role grant: [`b13281af99af…`](https://stellar.expert/explorer/testnet/tx/b13281af99afd2e60a0b338991d05536d57265ae5eab04a255511eb69bc6a41d)
- The locker is set after the delay: [`e5a1d01dd323…`](https://stellar.expert/explorer/testnet/tx/e5a1d01dd32319b1a6539f88a66f84ecf5bfe6b370b19e84e9609bbdeb94a944)
- Price sources are set after the delay: [`a8d64a3981ec…`](https://stellar.expert/explorer/testnet/tx/a8d64a3981ec02061b223e7fa17a2b0e68c2de5a636f59e3c6f92c103481457a), [`db25617bbc4f…`](https://stellar.expert/explorer/testnet/tx/db25617bbc4fb4e15ec45dd6fbe8917e2a9b18e0e477e04dfddf6faecba3e8db)
- The vault's cap is raised after the delay: [`28d953f5a444…`](https://stellar.expert/explorer/testnet/tx/28d953f5a444392cb355175b54bf9167fcb37e9d9b409afdd29446a61c5a7618)
- Guardian pauses at once: [`5b85d3d16da2…`](https://stellar.expert/explorer/testnet/tx/5b85d3d16da2ca95ab2acccca8b294886830c09cb1fd0e3ee57dc80bb3e13a6a)

## Repository layout

```
apps/web/    the site, the docs, the whitepaper and the Desk (Next.js)
contracts/   Soroban contracts and pure Rust libraries (Cargo workspace)
packages/    the TypeScript SDK (contract clients, sealed-bid hashing, loan arithmetic), the agent tools and the indexed store
services/    the indexer, the keeper and the API
deploy/ovh/  Docker images and compose for running the services
brand/       logo, tokens, fonts, films and the YouTube kit
docs/        product requirements, architecture, standards and decision records
scripts/     preflight, checks and the Testnet scripts
```

## What is finished, and what is not

- **Finished and running on Testnet:** everything under [What works today](#what-works-today). Each item in [Proven end to end on Testnet](#proven-end-to-end-on-testnet) is checked by a test run against the deployed contracts.
- **Mocked for Testnet:** tUSDY, tBENJI and tUSDM1 are stand-ins we issue for Ondo's USDY, Franklin Templeton's BENJI and the Marshall Islands' USDM1, and a test value feed set by the deployer's key prices them. It refuses to run on any other network. USDC is Blend's test USDC. CETES is Etherfuse's real test token, priced by Reflector, but its Testnet market is too thin to fund a loan, so the faucet cannot hand it out.
- **Not done yet:**
  - An independent security audit, which comes before Stellar's live network.
  - Mobile wallets through WalletConnect, which need a project ID we have not set up.
  - Notifications while every Desk tab is closed; today they work only while a Desk tab is open.
  - A domain name for the API, which is served from the server's IP address.
  - Lending USDC brought by CCTP on Testnet: the transfer works and is proven above, but the Bring USDC page keeps its burn step closed until the markets lend Circle's USDC, which CCTP delivers, rather than Blend's test USDC.
  - An audit of the smart-account client tooling: OpenZeppelin's account contracts are its own, but the agent signing in `packages/agent-tools` is ours and unaudited, so agent accounts should stay on Testnet and at small amounts.

## How to run

**Without installing anything:** open the [Desk](https://usance-p.vercel.app/desk), get test XLM, USDC and collateral from the [Testnet guide](https://usance-p.vercel.app/desk/testnet), and lend or borrow in a live Testnet auction. Each day's 7-day auctions take orders until 14:00 UTC, reveal until 18:00 UTC and clear at 18:00 UTC.

**The web app on your machine,** against the live Testnet contracts and the hosted API:

```bash
git clone https://github.com/usance-protocol/usance && cd usance
npm install -g pnpm && pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm --filter @usance/web dev   # http://localhost:3000
```

| Variable                         | Value in `.env.example`               | What it is                                        |
| -------------------------------- | ------------------------------------- | ------------------------------------------------- |
| `USANCE_SITE_URL`                | `http://localhost:3000`               | The site's own address, for links and metadata    |
| `USANCE_RPC_URL`                 | `https://soroban-testnet.stellar.org` | Stellar RPC used on the server                    |
| `NEXT_PUBLIC_USANCE_API_URL`     | `https://148.113.179.65`              | The history API and faucet                        |
| `NEXT_PUBLIC_USANCE_RPC_URL`     | `https://soroban-testnet.stellar.org` | Stellar RPC used by the Desk in the browser       |
| `NEXT_PUBLIC_USANCE_HORIZON_URL` | `https://horizon-testnet.stellar.org` | Horizon, for the CETES quote on the Testnet guide |

None of them is a secret. The hosted API only accepts browser requests from `http://localhost:3000` and the live site, so keep the port.

**Check a real loan on chain.** Auction 19 (tUSDM1, 7 days) ran on Testnet from start to finish:

| Step                                | Transaction                                                                                                                                                                                                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Opened from the market's calendar   | [`4f8b5654a2c9…`](https://stellar.expert/explorer/testnet/tx/4f8b5654a2c95526b0669a9e76ae35d0c7f9f5c5048aef3a45c1c22adc405e12)                                                                                                                                 |
| Sealed lending and borrowing orders | [`8402c205d203…`](https://stellar.expert/explorer/testnet/tx/8402c205d20349f6c979c57ccbb51c667fc532c400e3b20e7e7f03d5b695dfd0), [`ad42e611b20b…`](https://stellar.expert/explorer/testnet/tx/ad42e611b20be56db7b379224f9bede0084e0fc99662ba5c1a9233836ec62f1b) |
| Both rates revealed by the keeper   | [`071fe6081c36…`](https://stellar.expert/explorer/testnet/tx/071fe6081c362b38acf1f6724a134040c822aaaa1ee2d9573028efe3f0c06fd9), [`6dad37c532bd…`](https://stellar.expert/explorer/testnet/tx/6dad37c532bd2a00300af79461e82094bf883fe8c5956168e60fbd51b42b2b6b) |
| Cleared at 5.00%                    | [`8d029dd30060…`](https://stellar.expert/explorer/testnet/tx/8d029dd30060ec676386df6962c9c0f09a7a7f31cd951f9aade03a75f51a63e7)                                                                                                                                 |
| Both orders settled                 | [`714fa028516d…`](https://stellar.expert/explorer/testnet/tx/714fa028516dbe1613ff2ff008613984543d71473cc9e417a16a323cc2236e2e), [`5ab67d1c569b…`](https://stellar.expert/explorer/testnet/tx/5ab67d1c569bf407817bf21892bfef045812ace82f46e0c63372c7e99246ea27) |

Every order and step of it is also on the [auction's page](https://usance-p.vercel.app/desk/history/19).

**What is a stand-in.** tUSDY, tBENJI and tUSDM1 are Testnet tokens we issue to stand in for Ondo's USDY, Franklin Templeton's BENJI and the Marshall Islands' USDM1, and they are priced by a test value feed set by the deployer's key. CETES is Etherfuse's real test token, priced by Reflector.

### Everything else

#### Prerequisites

| Tool        | Version                                                                   |
| ----------- | ------------------------------------------------------------------------- |
| Rust        | pinned in `rust-toolchain.toml`                                           |
| Stellar CLI | 30.1.0                                                                    |
| Node.js     | 26, the active long-term line (see `.nvmrc`)                              |
| pnpm        | 12, pinned in `package.json`; install any pnpm and it switches to the pin |
| PostgreSQL  | 18, for the indexer and its tests                                         |
| Docker      | for the keeper's local-network test in the full preflight                 |

#### Commands

```bash
npm install -g pnpm   # once; it switches to the pinned version
pnpm install          # tooling and git hooks
pnpm test             # contract tests
pnpm -r test          # TypeScript tests (the indexer's need Postgres, see CONTRIBUTING)
pnpm build            # compile contracts to Wasm
pnpm --filter @usance/web dev   # the web app on http://localhost:3000
./scripts/preflight.sh          # every gate, as CI runs it
```

**Give an AI agent the Usance tools.** Build them once, then add the server to the agent's MCP settings (Claude Desktop shown):

```bash
pnpm --filter @usance/agent-tools build
```

```json
{
  "mcpServers": {
    "usance": {
      "command": "node",
      "args": ["/ABSOLUTE/PATH/TO/usance/packages/agent-tools/dist/main.js"]
    }
  }
}
```

With no other settings the action tools return unsigned transactions for a person to sign. For an agent lender account, create and grant it with `USANCE_OWNER_SECRET=… node packages/agent-tools/dist/account-cli.js create`, then `grant --account C… --agent G… --limit 500`, and give the server `USANCE_AGENT_ACCOUNT` and `USANCE_AGENT_SECRET` in its `env`. Every setting is in [Usance for AI agents](https://usance-p.vercel.app/docs/testnet/agents).

[`CONTRIBUTING.md`](CONTRIBUTING.md) covers the Testnet end-to-end runs, the services and the deploy.

## Documentation

- [Docs](https://usance-p.vercel.app/docs): concepts, security, agents, bringing USDC, and the Testnet contracts and tokens
- [Whitepaper](https://usance-p.vercel.app/whitepaper): every mechanism, with formulas and assumptions
- [Product requirements](docs/prd/repo-auction-market.md), [architecture](docs/architecture.md), [engineering standards](docs/engineering-standards.md)
- [Decision records](docs/adr/), each accepted by a maintainer before code is written
- [Security policy](SECURITY.md)

## How this is built

The design is in [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md); every mechanism names the production system it follows. AI coding tools are used under the rules in [`AGENTS.md`](AGENTS.md). Every change is reviewed, run and committed by a person.

## Licence

Apache-2.0. See [`LICENSE`](LICENSE).

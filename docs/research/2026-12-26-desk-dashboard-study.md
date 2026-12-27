# How lending dashboards are built: a study for the Desk

Date: 26 Dec 2026. Purpose: the evidence for the Desk rebuild ADR (the screens where a connected wallet lends, borrows, repays and buys collateral).

## What was read

| Source                                                                                                                                                                     | How                                 | What it gave                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Term Finance app (app.term.finance), the closest product: fixed-rate, sealed-bid repo auctions                                                                             | Opened live, no wallet, 26 Dec 2026 | Navigation, the auctions list and its filters, the empty state                                                                           |
| Term Finance docs (docs.term.finance: auction timeline, Terminal 1 overview)                                                                                               | Read                                | Fields users see for an auction; "review route inputs/outputs, fees… confirm approval scope". The docs do not describe the app's screens |
| Aave app (app.aave.com), Markets and Dashboard                                                                                                                             | Opened live, no wallet              | The dashboard's header figures, the disconnected state, the markets table                                                                |
| Morpho app (app.morpho.org), Vaults                                                                                                                                        | Opened live, no wallet              | Navigation by job, a filterable table with native and USD amounts                                                                        |
| Blend app (mainnet.blend.capital), the Stellar reference                                                                                                                   | Opened live, no wallet              | Navigation, the disconnected banner, a terms gate on first visit                                                                         |
| Blend UI source (github.com/blend-capital/blend-ui, `src/pages`, `src/contexts/wallet.tsx`, `LendAnvil.tsx`, `BorrowAnvil.tsx`, `TxOverview.tsx`, `txSim.tsx`)             | Read the code                       | One page per action, the preview fields, the wallets it enables, simulation and restore handling                                         |
| ethereum.org "DEX design best practice" and "Heuristics for Web3"; Aave and DeFi Saver guides; NN/g-derived dashboard guidance (progressive disclosure, top-left scanning) | Read through search results         | Preview, blocked-button and network rules; hierarchy                                                                                     |

Third-party guides and mirror sites were used only where they agree with the live apps.

## What the apps have in common

1. **Navigation names the job, not the contract.** Aave: Dashboard, Markets, Savings. Morpho: Vaults, Variable Rate Markets, Portfolio. Blend: Markets, Dashboard, Backstop. Term: Order Markets, Auctions, Portfolio. Every one has a "your positions" page (Dashboard or Portfolio) separate from the "what you can enter" pages.
2. **Top navigation, one wallet button top right.** All four put the product's few sections in a top bar and a single Connect button at the right. None uses a left sidebar for the main sections; Term uses a left column only for list filters.
3. **The positions page opens with a few account figures.** Aave: Net worth, Net APY, then Health factor once connected. Blend: Net APY, Borrow capacity, a claim action. The figures sit above two lists: what you supplied (lent) and what you borrowed, each row with its own actions.
4. **Disconnected is a designed state, not a blank.** Aave keeps the header with dashes and shows one centred card: "No Wallet Connected. Connect your wallet to see your supplies, borrowings, and open positions." Blend shows a banner across the top. Market lists stay readable without a wallet everywhere.
5. **Lists are tables with filters, native amount first and dollars under it.** Term filters auctions by network, loan term, supply or borrow, collateral and auction status, with an illustrated "No auctions found" and "Clear all filters". Morpho and Aave put search and filters above the table and a details action on each row.
6. **Each action is its own screen with a live preview.** Blend has a page per action (`supply`, `borrow`, `repay`, `withdraw`, `backstop-deposit`, `auction`). The form shows the amount, the network fee taken from the simulation, and before-and-after values: "Your total supplied", "Borrow capacity", "Borrow limit". The button says why it is blocked. When simulation reports archived storage, Blend offers a **Restore** step first (`rpc.Api.isSimulationRestore`), which is particular to Soroban.
7. **Risk is explained, not only shown.** Aave puts the health factor behind "Risk details" with what liquidation means; the ethereum.org heuristics and the DeFi-dashboard essays ask for the consequence beside the number and warn against false reassurance.
8. **Wallets on Stellar: Stellar Wallets Kit.** Blend ships `@creit.tech/stellar-wallets-kit` 2.8.0 (the version in our approved stack) with xBull, Varial, LOBSTR, Albedo, Hana, Ledger, WalletConnect, HOT Wallet and MetaMask, plus Freighter through `@stellar/freighter-api`.

## What this means for the Desk

Usance differs from these apps in one way that shapes everything: a position starts as a **sealed order in a timed auction**, not an instant deposit. So the Desk needs states the others do not: sealed, waiting for reveal, revealed, cleared or refunded, then a running loan or a claim.

A structure that follows the shared patterns and fits that difference:

- **Desk home (`/desk`), "Your positions":** header figures (open orders, USDC lent, USDC owed, nearest action due with a countdown); then **Orders** (each with its phase and the one action it needs now: reveal, cancel, settle), **Lending** (claims, face value, maturity, redeem) and **Borrowing** (debt, collateral, safety margin explained in words, add collateral, repay). Disconnected: the same header with dashes and one card that explains what appears after connecting, as Aave does.
- **Auctions to enter:** the open auctions as a filterable table (loan length, collateral, phase, time left), which the public `/auctions` page already draws; each row opens an order screen.
- **One screen per action**, Blend's model: Lend, Borrow, Reveal, Repay, Add collateral, Redeem, Buy collateral. Each shows the inputs, a simulated preview (amounts, fee, bond, the before-and-after of what changes), a button that names any blocker (connect, wrong network, not enough USDC, archived storage needing restore), then the wallet.
- **Navigation:** a top bar for the Desk's few sections and the wallet button at the right, matching every reference; the current left sidebar with two links would go.
- **Reuse:** the public pages' tables, tags, countdown and toast already exist; the Desk adds the connected view and the forms.
- **Wallets:** Stellar Wallets Kit 2.8.0 is already the approved library and the one Blend uses; the open decision is only which wallets to switch on (Blend's set above is a tested starting point on the live network).

## Not verified

- The screens behind a connected wallet on Term, Aave and Morpho were not seen; their connected layouts here come from their docs and guides.
- Term's order form and portfolio are not documented publicly; the order-screen design draws on Blend's code and the ethereum.org guidance instead.

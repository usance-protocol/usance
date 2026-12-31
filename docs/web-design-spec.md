# Usance web design specification

How the public site is laid out and what each page shows. It applies the [design system](design-system.md) and follows from the [web study](research/2026-12-23-web-study.md).

## 1. Position

Usance is a DeFi protocol for fixed-rate USDC loans on Stellar. The site speaks to lenders, borrowers and treasury desks first, integrators second. It is calm and exact: a term sheet, not a token launch.

## 2. Data

- The marquee shows only real data: each listed asset's supply and holders, read from Stellar.
- Every other section reads Testnet or the API. There is no sample data: a section with nothing on chain yet says so.
- The announcement bar, the hero and the footer say the protocol runs on Stellar Testnet. Sections carry no other data label.

## 3. Navigation

- **Protocol:** How it works, Markets, Term rate, Security.
- **Developers:** Documentation, What is live, GitHub.
- **Resources:** Testnet guide, Video guides, Questions.
- Right side: GitHub, theme switch, **Launch app** (the Desk).
- From 1024 px, each group opens one shared panel: links with notes, a feature card and a footer line. Below 1024 px a full-screen menu lists every link.

## 4. Home page, in order

| #   | Section         | Shows                                                                                       |
| --- | --------------- | ------------------------------------------------------------------------------------------- |
| 1   | Hero            | Headline, one sentence, two actions, the explainer video in a popup, and the Usance mark    |
| 2   | Marquee         | Listed assets on Stellar, with supply, holders and issuer                                   |
| 3   | Loan flow       | A simulated auction: sealed bids arrive, open, clear at one rate, fund, and repay on day 91 |
| 4   | Markets         | Rate by loan length, the next auction, and a worked loan                                    |
| 5   | Assets          | The collateral catalogue and each asset's listing status                                    |
| 6   | Anatomy         | One auction, bid by bid, in the page's dark band                                            |
| 7   | Borrow and lend | A quote for each side, worked with the contract's own maths                                 |
| 8   | Term rate       | The benchmark by loan length and how it is computed                                         |
| 9   | Security        | Cover ratio, sealed bids, prices, fair sales, the timelock, post-quantum keys               |
| 10  | Questions       | Twenty-three answers in six topics                                                          |
| 11  | Close           | A loan ticket and the two actions                                                           |

## 5. Other pages

- **How it works:** a loan from first bid to last payment in seven chapters: the market and its calendar, the auction (Anatomy, the page's dark band), sealed bids, the clearing simulator and its rules, the term with a worked loan, collateral sales with live margins and pricing, and the term rate chart. Then the video guides, eight questions and the closing band.
- **Security:** where it stands (Testnet, not yet audited, no upgrades, the change delay), what can never be paused, the timelock and guardian band, the attacks the tests try and the internal review's fixed findings, what is still open, quantum-resistant keys, five questions and the closing band.
- **What is live** (`/live`, which replaced `/status`): the protocol's state read live from Testnet on each visit (latest ledger, whether auctions, the lend vault and collateral sales are open, the timelock delay, each collateral's oracle price, limit and sources), then every contract with its address, the services, what this site reads and what comes before the live network, each marked live, built but not running, or not yet. The counts come from the list, and a test keeps it in step with the Testnet config.
- **Auctions** (`/auctions`, `/auctions/[id]`), **Rates** (`/rates`, `/rates/[termDays]`), **Liquidations** (`/liquidations`) and **Accounts** (`/accounts/[address]`, not indexed), under a Markets menu ([ADR-2026-12-26-web-reads-history-api](adr/ADR-2026-12-26-web-reads-history-api.md)). History comes from the API; the term rate, its rule and the sale breaker from the chain. Auctions lists the open ones with a countdown, then every past outcome; each auction has its timeline, terms, revealed totals, every order with its revealed rate, every transaction and its loan totals. Rates shows each length's published term rate (or the rule it still needs to meet) and every cleared rate, with a step chart and CSV and JSON per length. Liquidations shows whether sales are allowed, open sales with a price that steps down every second, ended sales with their outcome, and sales per loan. Open auctions refresh every 30 seconds and sales every 15, only while the tab is visible; each history section says the ledger it is current to. "Lend", "Borrow" and "Buy on the Desk" open the matching Desk screen.
- **Brand kit:** the mark on its grid, the mark, lockup and wordmark as SVG in six colourways (generated from the same geometry as the site's logo and tested byte for byte against `brand/logo`), colour, type and usage rules.
- **Risk Statement** at `/legal/risks`: a draft beside the Terms of Use and Privacy Notice.
- **Desk** ([ADR-2026-12-26-desk](adr/ADR-2026-12-26-desk.md)): a sidebar grouped as Overview (Positions, Activity), Lend (Lend USDC, Lend vault, Bring USDC with a Soon tag), Borrow (Borrow USDC) and Market (Market activity, Auction history, Term rates, Liquidations), pinned on large screens and sliding in on phones, a sticky top bar with the page title and address, a Testnet strip, the Stellar Wallets Kit modal themed with the role tokens, and an account menu with balances. **Positions** shows the account's figures and next deadline, then Orders (each with the one step it needs: cancel, reveal, or a status), Lending (claims, maturity, redeem), Borrowing (debt, collateral and the safety margin as a bar and in words) and the vault; disconnected, the same header with dashes and one card. **Lend** and **Borrow** are separate pages: each explains its flow in three steps, shows what the account can lend or the collateral it holds (with an Add button for a missing asset) and lists the auctions taking orders; each order screen serves one side, with amount, rate and collateral inputs, automatic or manual reveal, a live preview from the contracts' arithmetic and the transaction panel. **Loan**, **Vault** and **Sale** screens follow the same pattern; the Sale screen shows what a purchase gets and pays under the locker's rules. **Market activity**, **Auction history** (with a page per auction), **Term rates** and **Liquidations** show the whole market inside the Desk. Every transaction runs through one pipeline with seven visible steps (prepare, check, review, sign, send, confirm, record), a matching toast and a log on **Activity** that resumes after a reload; each blocked button says why. **Bring USDC** ([ADR-2026-12-31-bring-usdc-from-other-chains](adr/ADR-2026-12-31-bring-usdc-from-other-chains.md)): one column of numbered step panels (Ethereum wallet, chain and amount, Stellar wallet, move, receive) with a Done tag as each completes, a Coming soon panel explaining the Testnet USDC split, a burn button that names its blocker, a live attestation wait with an elapsed timer, the decoded recipient and amount before the Stellar mint, and a collapsible field to finish a transfer started elsewhere. **Browser notifications** ([ADR-2026-12-28-desk-notifications](adr/ADR-2026-12-28-desk-notifications.md)): a switch in the account menu and a dismissible card on Positions; notices for reveals, clearing, repayment deadlines, redeemable claims, sales on the account's collateral and transactions finished in a hidden tab, shown by the browser while a Desk tab is open and as on-page notices in the toast style when the tab is in view.

## 6. Visual rules

- Square corners everywhere. Light and dark themes are both complete.
- One dark band per page.
- Display type is Mona Sans. Martian Mono only for machine values: amounts, hashes, countdowns.
- Money is held in integer base units, never floats.
- Motion explains the protocol: bids arrive, rates clear, loans run to term. Looping animations pause off screen, and every animation has a reduced-motion state.
- Every page works from 320 px to 1920 px.

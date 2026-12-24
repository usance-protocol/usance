# Usance web design specification

How the public site is laid out and what each page shows. It applies the [design system](design-system.md) and follows from the [web study](research/2026-12-23-web-study.md).

## 1. Position

Usance is a DeFi protocol for fixed-rate USDC loans on Stellar. The site speaks to lenders, borrowers and treasury desks first, integrators second. It is calm and exact: a term sheet, not a token launch.

## 2. Data

- The marquee shows only real data: each listed asset's supply and holders, read from Stellar.
- Every other section runs on mock data shaped like Testnet data, and switches to Testnet data once the API is wired.
- The announcement bar, the hero and the footer say the protocol runs on Stellar Testnet. Sections carry no other data label.

## 3. Navigation

- **Protocol:** How it works, Markets, Term rate, Security.
- **Developers:** Contracts and status, GitHub.
- **Resources:** Testnet guide, Video guides, Questions.
- Right side: GitHub, theme switch, **Launch app** (the Desk).
- From 1024 px, each group opens one shared panel: links with notes, a feature card and a footer line. Below 1024 px a full-screen menu lists every link.

## 4. Home page, in order

| #   | Section         | Shows                                                                                       |
| --- | --------------- | ------------------------------------------------------------------------------------------- |
| 1   | Hero            | Headline, one sentence, two actions, the explainer video in a popup, and the Usance mark    |
| 2   | Marquee         | Listed assets on Stellar, with supply, holders and issuer                                   |
| 3   | Loan flow       | A simulated auction: sealed bids arrive, open, clear at one rate, fund, and repay on day 90 |
| 4   | Markets         | Rate by loan length, the next auction, and a worked loan                                    |
| 5   | Assets          | The collateral catalogue and each asset's listing status                                    |
| 6   | Anatomy         | One auction, bid by bid, in the page's dark band                                            |
| 7   | Borrow and lend | A quote for each side, worked with the contract's own maths                                 |
| 8   | Term rate       | The benchmark by loan length and how it is computed                                         |
| 9   | Security        | Cover ratio, sealed bids, prices, fair sales, the timelock, post-quantum keys               |
| 10  | Questions       | Twelve answers in four topics                                                               |
| 11  | Close           | A loan ticket and the two actions                                                           |

## 5. Other pages

- **How it works:** the auction step by step, the clearing simulator, the term, and the video guides.
- **Contracts and status:** contract state read from Testnet.
- **Desk:** markets and the Testnet guide. Wallet connection comes later.

## 6. Visual rules

- Square corners everywhere. Light and dark themes are both complete.
- One dark band per page.
- Display type is Mona Sans. Martian Mono only for machine values: amounts, hashes, countdowns.
- Money is held in integer base units, never floats.
- Motion explains the protocol: bids arrive, rates clear, loans run to term. Looping animations pause off screen, and every animation has a reduced-motion state.
- Every page works from 320 px to 1920 px.

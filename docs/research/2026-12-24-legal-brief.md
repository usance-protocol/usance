# Brief for counsel: Usance

- Date: 24 Dec 2026
- Purpose: to let a lawyer assess PRD open item O-7 ("Legal position of offering repo, even on Testnet, is not assessed"). This brief is facts and questions, not legal advice.

## What Usance is

- A set of smart contracts on Stellar (Soroban) and a website that talks to them. Today it runs only on Stellar Testnet, with test assets that have no value.
- Borrowers lock tokenized bonds or fund shares and borrow USDC for a fixed term (7, 28 or 91 days).
- Lenders lock USDC and receive a transferable claim token. It pays the loan amount plus interest at maturity.
- **The rate:** each auction finds one rate from sealed bids. Everyone matched pays or earns that rate.
- **A loan that falls below its margin** has its collateral sold by falling-price auction to anyone the token's issuer allows to hold it.

## Who holds what

- **Funds:** collateral and USDC are held by the contracts, not by a company. The order of events decides who may take them out; no person decides.
- **Admin:** a multisig acting only through a timelock with a public delay.
  - It can set market terms and calendars, set price sources within limits, and withdraw the protocol reserve.
  - It cannot move user funds.
- **Guardian:**
  - It can pause new auctions, commits and new liquidations, and cancel a timelocked proposal or an auction before it clears.
  - It cannot move funds.
  - Repaying, adding collateral, redeeming, revealing and refunding can never be paused.
- **Keepers:** any account may call the automatic steps. Usance runs one, and runs no order book or matching service off chain.
- **Lend vault** (proposed, `ADR-2026-12-24-lend-vault.md`): it supplies lenders' idle USDC to a Blend pool and commits each lender's own sealed offers. No one sets rates for others.
- **Automatic reveal** (proposed, `ADR-2026-12-24-timelock-reveal.md`): a bid's rate is encrypted so that anyone can open it only when the reveal window starts. Usance never sees it earlier.

## Money Usance receives

- A servicing fee, 0.30% a year on each loan, deducted from what the borrower receives.
- Part of each liquidation penalty.
- Forfeited reveal bonds.
- All of it goes to a protocol reserve held by the contracts. Only the admin can withdraw it, through the timelock.

## Assets involved

- **USDC** (Circle).
- **Candidate collateral:**
  - USDY (Ondo): issuer can freeze and claw back.
  - BENJI (Franklin Templeton): issuer approval needed for every holder; freeze and clawback.
  - USDM1 (the Marshall Islands, "under NY law" per its stellar.toml): no controls today.
  - CETES and USTRY (Etherfuse).
- **Each issuer has its own transfer terms and eligibility rules.** Some restrict US persons. The contracts enforce whatever the token itself enforces, and nothing more.

## Questions for counsel

1. Does running the website, the keeper, or the contracts' admin and guardian roles make Usance or its people a broker, dealer, exchange, lender, money transmitter or investment adviser in the jurisdictions where its team and users are? On Testnet only? On the live network?
2. Is the lender's claim token a security, a loan participation or something else? Does its transferability change the answer?
3. Do the repo characteristics (a sale and repurchase in substance, fixed term, margin, liquidation) bring Usance under any repo, securities-lending or collateral regime?
4. Do Ondo's, Franklin Templeton's, the Marshall Islands' and Etherfuse's terms allow their tokens to be held by a lending contract and sold to third parties on default?
5. Which user restrictions does Usance need: geographic blocking, sanctions screening, KYC for any role? Where must they sit: website, contracts, issuer allowlists?
6. Does supplying lenders' idle USDC to Blend (a third-party protocol) create obligations: disclosure, suitability, custody?
7. Is the published term rate a financial benchmark under any regime, such as the EU Benchmarks Regulation or IOSCO principles?
8. What may the website say? For example "fixed rate", "secured", "earn", and the Testnet labels.

## Documents to share with counsel

`docs/prd/repo-auction-market.md`, `docs/architecture.md`, the ADRs in `docs/adr/` (especially the timelock, hybrid admin, RWA collateral, lend vault and timelock reveal records), and `SECURITY.md`.

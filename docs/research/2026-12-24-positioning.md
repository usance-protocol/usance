# Positioning: open repo infrastructure on Stellar

- Date: 24 Dec 2026
- Basis: the business review of 24 Dec 2026 and `2026-12-24-market-gaps-study.md`. Figures are from DefiLlama, Horizon and issuers' own announcements, on the dates given.

## The line

Usance is an open repo market on Stellar: fixed-rate, fixed-term USDC loans against tokenized government bonds, priced by sealed-bid auction, with a public term rate.

## Who it is for, in order

1. **Holders of tokenized bonds and funds who need USDC for a known period.** They want to borrow without selling. This means issuers, funds, market makers and treasuries holding USDY, USDM1, BENJI, CETES or USTRY.
2. **USDC holders who want a fixed return for a fixed time.** Through the lend vault they earn Blend's variable rate while they wait.
3. **Builders who need a public fixed-rate benchmark on Stellar.** The term rate is readable on chain.

Retail borrowing comes after these groups, not first. Term Finance's lending fell from $68.3M to about $0.01M. It had no idle-cash answer and leaned on retail flows.

## Evidence the need exists

- **Tokenized assets on Stellar are large:**
  - USDY: about 470M units (Horizon, 24 Dec 2026).
  - BENJI: about 1.07B units.
  - Stellar's real-world assets total about $4.0B (August 2026).
- **Borrowing against them is tiny:**
  - All borrowing on Stellar is about $22M, Blend and Templar together (DefiLlama, 24 Dec 2026).
  - RedStone (October 2026) puts real-world assets used as loan collateral on Stellar at about 0.1%.
- **Institutions have already done repo on Stellar:**
  - Ascend and M1X ran 72 hourly rolls of a repo against USDM1, from 16 to 19 Oct 2026, at SOFR plus 10 basis points with a 2% haircut (their release, 23 Oct 2026).
  - Broadridge's on-chain repo platform averages about $350B to $370B a day in 2026, on another network.

## What Usance adds that others on Stellar do not

- **A fixed rate and a fixed term,** set in public. Blend and Templar are variable and pooled.
- **Issuer controls are handled, not ignored:** freeze, clawback and approved buyers (`ADR-2026-12-20-rwa-collateral.md`).
- **Prices come from net asset value inside a band,** never a thin exchange price. This is the failure behind the February 2026 YieldBlox loss.
- **No token voting.** Changes are timelocked and a guardian can cancel them. Term lost about $8.5M through governance.

## What must be true before launch on the live network

- **Signed intent from lenders and borrowers.** This is deferred by the maintainer for the hackathon phase.
- **A legal assessment** (`2026-12-24-legal-brief.md`).
- **An external audit** covering the lend vault and the reveal change.
- **Issuer terms and value feeds** for each real collateral token.

## Revenue, stated plainly

- The servicing fee is 0.30% a year on outstanding loans, plus a share of liquidation penalties and forfeited bonds.
- At $20M outstanding that is about $60,000 a year. Reaching $1M a year needs about $333M outstanding.
- The business works only at institutional size. That is why the positioning above puts institutions first.

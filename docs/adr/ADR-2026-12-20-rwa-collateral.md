# ADR: Tokenized real-world assets as collateral

- Status: Proposed
- Date: 2026-12-20
- Decided by: Signor1

## In plain words

A borrower may come with a tokenized asset such as a government bill or a fund share. These tokens look like any other, but the issuer keeps powers over them: it can decide who may hold them, freeze a holder, or take tokens back. A lending contract that ignores this can lock everyone's money. We tested ours against such a token, and two things broke. This record fixes both, and decides how these assets are priced and sold.

## Context

### What issuers can do

From Stellar's documentation (https://developers.stellar.org/docs/tokens/control-asset-access): with _authorization required_ a holder, including a contract, must be approved before it can receive the token; with _authorization revocable_ the issuer can freeze a holder; with _clawback_ it can take tokens back.

Genuine tokens on Mainnet, read from the chain on 20 Dec 2026:

| Token                        | Issuer             | Approval needed | Freeze or block               | Take back            |
| ---------------------------- | ------------------ | --------------- | ----------------------------- | -------------------- |
| BENJI                        | Franklin Templeton | Yes             | Yes                           | Yes                  |
| USTRY, CETES, TESOURO, GILTS | Etherfuse          | No              | Yes                           | Yes                  |
| USDY                         | Ondo               | No              | Yes                           | Yes                  |
| deJTRSY, deJAAA              | Centrifuge         | No              | Block list, pause, upgradable | Not in its interface |
| XAUM                         | Matrixdock         | No              | Block list, upgradable        | `forced_transfer`    |

Names prove nothing. Horizon lists many tokens called USTRY, CETES, BENJI, USDY and XAUM from unrelated issuers, some on domains that imitate real institutions. Collateral is identified by contract address only.

### What we tested

The merged contracts, with a token that can be frozen and clawed back:

| Case                                                   | Result                                                                                                            |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Locker not approved, or auction frozen, after clearing | **Broken.** The borrower's order can be neither settled nor refunded, so no lender in that series can ever redeem |
| Issuer takes back half the collateral                  | **Broken.** The loan still looks fully backed, and a borrower who repays in full is owed twice what is left       |
| Buyer in a sale is not approved                        | Safe. The purchase is undone and the buyer keeps the USDC                                                         |

### What others do

- **Blend v2** lets anyone fill a liquidation, but the seized token then sits inside the pool if the filler is not approved. The Overdose project reproduced this on Testnet (https://github.com/EternalZaeron/overdose).
- **Aave Horizon** (`docs/Horizon/Aave_Horizon_overview.md`) relies on the token's own rules: a liquidation is an ordinary transfer, so only approved holders can liquidate. It priced its launch assets with Chainlink's NAV feeds.
- **Term** moves collateral into its locker when the bid is placed (`auctionLockCollateral`).
- **RedStone's October 2026 report** (https://www.redstone.finance/research/next-phase-rwa-stellar-2026/) says about 0.1% of real-world assets on Stellar are used as loan collateral, and names the causes: unapproved liquidators, freezes, clawback and slow redemption. It recommends auctions among buyers the issuer has approved.

## Decision

### 1. Collateral goes to the locker when the bid is placed

Today the auction contract holds it until settlement. The transfer between our own two contracts is the step that can be blocked. With this change it does not exist: if the locker cannot hold the token, the bid itself fails and the borrower keeps everything. The issuer also has one address to approve instead of two.

`settle` then only records the debt. `refund` and `cancel_commit` ask the locker to release the collateral, through a function only the auction can call. This reverses one line of `ADR-2026-12-18-auction-contract.md`.

### 2. A clawback is seen, and shared fairly

The locker counts the collateral it should hold per token and compares it with its balance. If some is missing:

- new bids and withdrawals in that token are refused,
- each recorded unit counts as `balance / recorded`, in margin checks, sale lots and everything paid back.

Every borrower in that token loses the same share. Without this, the first to leave would take all and the last nothing. Tokens sent to the locker by accident never raise the ratio above one.

The loss is shared across all loans in the same token, even if the issuer was acting against one borrower. Separate vaults per loan would avoid that, but each would need the issuer's approval.

### 3. Who can buy in a sale

Anyone the token accepts. We add no list of our own, as in Horizon. For a token that needs approval, listing requires at least one buyer the issuer has approved, and our keeper must be approved too. That is an operating rule; the contract cannot check it.

### 4. Price: the net asset value, inside a band

A fund has a published value. Its price on a thin exchange is not a second opinion: in February 2026 such a price took a treasury token from about 1.06 to 107 dollars and emptied a pool. So a real-world asset is priced by its value feed, and never by an exchange feed.

Usually only one such feed exists, so the median rule cannot apply. The guard gets a second mode for these tokens: one source is allowed, if it is marked as a value feed and has a band.

- Upper edge: last confirmed value, growing at a maximum yearly rate, plus a tolerance.
- Lower edge: last confirmed value less a maximum discount.
- Outside the band: no price, until the admin confirms a new value.

The limits are the same kind Horizon's parameter registry holds (`maxExpectedApy`, upper and lower tolerance, `maxDiscount`). A token with three market sources keeps using the median.

### 5. Larger numbers

Centrifuge's tokens have 18 decimals. Amount times price then overflows 128 bits at about 1.6 million tokens, and a loan that fitted when it was made could stop fitting when the price rises, leaving it unsellable. `mul_div` will use a 256-bit intermediate result.

### What each network gets

| Collateral                    | Where                                      | Price                               |
| ----------------------------- | ------------------------------------------ | ----------------------------------- |
| CETES (Mexican bills)         | Testnet: Etherfuse's own sandbox token     | RedStone's Testnet feed, value mode |
| A fund share like BENJI       | Testnet: our test token, same three powers | Our test value feed, labelled       |
| USTRY, CETES, deJTRSY, deJAAA | Mainnet candidates                         | RedStone, value mode                |
| BENJI                         | Mainnet only with its issuer's approval    | To be found                         |

CETES is real in the sense that matters for a test: Etherfuse issues it, 829 Testnet accounts hold it, and on 20 Dec 2026 it traded on Testnet's exchange against the same USDC this project uses (0.0600, with RedStone at 0.0596). Its dollar price also moves with the peso, so its band must be wider than a dollar fund's.

## Tests planned

Each row of the test table above, with the fixed result. Frozen at every step: after the bid, after clearing, during a sale, at repayment. A clawback of part and of all, with three borrowers leaving in any order: equal shares, and no payment above the balance. A value feed at each edge of its band. A loan of 10 million tokens with 18 decimals. The random conservation test gains freezes and clawbacks. Then one full loan and one sale on Testnet with CETES.

## Found while building (20 Dec 2026)

Choices made in code that add to the decision above:

- **A sale whose collateral is gone can be written off.** After a full clawback a sale has nothing to sell, so it could never close, and while a sale is open no lender can redeem. `write_off` closes such a sale with its whole debt as shortfall. Anyone may call it, and the guardian's breaker at level 3 stops it, for the case where the issuer has promised to return the tokens.
- **A loan with nothing left can be sold without a price.** Its value is zero at any price, so `start_liquidation` does not ask the guard. Otherwise a dead token's feed would block its loans for ever.
- **Adding collateral is refused while a token is short.** Letting someone add tokens at the reduced value would hand them a large share of anything the issuer later returns, at the cost of the borrowers already there. A borrower who needs to restore margin can repay instead.
- **A token is either lent or pledged, never both.** The auction records the role of each token the first time it is used and refuses an auction that would swap it. Otherwise the cash the locker holds for lenders in that token would hide missing collateral.
- **Collateral that cannot be paid stays recorded for its owner.** If the owner cannot receive it, or it is worth nothing at that moment, it is held, not burned, and `withdraw_held` pays what it is worth when collected. A borrower who repaid during a full clawback gets the tokens if the issuer returns them.
- **A token that delivers less than was sent is refused.** After each deposit the locker checks that its balance still covers everything recorded.
- **Payouts round down and purchases round up in units.** A buyer who takes part of a lot uses up the units rounded up, so every payment leaves the rest worth at least as much per unit as before.
- `mul_div` falls back to a 256-bit product only when the 128-bit product overflows, by binary long division. It is tested against the Soroban host's own 256-bit integers at every size. One old test expected an overflow where the true result fits; it now checks the exact result.
- A value feed's band is set with the sources, in the same call. Setting them again is how the admin confirms a new value.
- New views: `backing` on the locker shows what is recorded and what is held for a token.

On Testnet (20 Dec 2026), with Etherfuse's CETES as collateral, guard `CCNE6NTLNFOG7IPUR7WDBD5ADDRKBX42TDHSJ6YTBQMXC4TDQSY34F3L`, auction `CAPHQ64ODBKULM4OLK3G5UFEH7J6LUTMY5YQSSSZUCKLMC573J2RPNFT` and locker `CAPEXZVWBSG5HV7Q7ZKEUIXQ3VAUULFA7SFCYYRWKGQ6JGFBF2BUJN32`:

- The guard priced CETES from its RedStone value feed inside the band.
- The borrowers' CETES went to the locker when they bid; the auction held none. The auction cleared and all three orders settled.
- One borrower repaid 1.0001112 USDC and got all 30 CETES back. The locker's backing then showed recorded and balance equal.
- A withdrawal past the margin was refused. A borrower left at exactly the margin was not sold within 90 minutes, because the price did not move against the loan. The margin sale on a real token is covered by the tests, not by this run.

The record said "frozen at every step". The tests freeze the locker after a bid, before clearing, before settlement, at repayment and during a sale, and a buyer during a sale.

## Risks that remain

- A full clawback leaves the lenders with nothing behind the loan. No contract can prevent it.
- If an issuer pauses its token, no sale can deliver until it resumes.
- If no approved buyer turns up, the sale keeps restarting and lenders wait. Letting lenders take the collateral in kind is a later record, and not every lender may hold such a token.
- Upgradable tokens can change their rules after listing.
- During a full clawback, anyone can write off a sale before the issuer returns the tokens, unless the guardian stops sales first. The lenders then lose what was returned.
- An issuer that borrows against its own token can take the collateral back after it has been lent the cash. Listing such a token is trusting its issuer.

## Open items

- Band limits per token: Testnet proposals, not a risk review.
- How BENJI pays its yield, and whether those payments would reach a borrower whose tokens sit in the locker.
- Whether Etherfuse, Ondo or Centrifuge restrict contracts from holding their tokens in their terms. This is a legal question, not answered here.

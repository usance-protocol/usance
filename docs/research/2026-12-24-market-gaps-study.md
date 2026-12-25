# Market gaps study: idle lender cash, reveal, auction frequency and collateral

- Date: 24 Dec 2026
- Feeds: `ADR-2026-12-24-lend-vault.md`, `ADR-2026-12-24-timelock-reveal.md`, `ADR-2026-12-24-auction-frequency.md`, `ADR-2026-12-24-collateral-expansion.md`

## Why this study exists

The business review on 24 Dec 2026 found four gaps between Usance and the fixed-rate protocols that kept their users:

1. A lender's USDC earns nothing between auctions.
2. Revealing a bid takes a second transaction, and missing it costs the bond.
3. A borrower who needs cash waits for the next weekly auction.
4. The collateral list lacks the assets that have scale on Stellar.

Term Finance was the closest design to ours. Its lending product fell from a peak of $68.3M (17 Dec 2024) to about $0.01M (DefiLlama, 24 Dec 2026). Morpho Midnight, which keeps unmatched lender money earning, reached about $225M within five months of its 22 Jul 2026 launch. Every source below was read at the commit given.

## 1. Idle lender cash

### Morpho Midnight (`morpho-org/midnight` at `b0a79e7`)

- `README.md`: offers "do not lock capital and source liquidity only at settlement".
- `src/periphery/blue-buy-callback/BlueBuyCallback.sol` `onBuy`:
  - A lender's offer names a callback that holds a Morpho Blue supply position.
  - When a borrower takes the offer, the callback withdraws exactly `buyerAssets` from Blue and approves Midnight.
  - If Blue lacks liquidity, the take reverts.
  - `buyerAssetsBound` caps a take at the smallest of the position, the market's liquidity and Blue's token balance.
- **Lesson:** the money earns until the moment it is needed, and the pull happens in the same transaction as the match.
- **Why we cannot copy the timing:** Midnight matches one taker against one offer. Our auction clears every order at once, so a failed pull would break clearing for everyone. Our USDC must already be in hand when the order is committed.

### Term Finance strategy vault (`term-finance/yearn-v3-term-vault` at `a85bb14`)

- `src/Strategy.sol` `submitAuctionOffer` (`onlyManagement`) → `_submitOffer`:
  - The vault keeps its cash in a Yearn v3 vault (`YEARN_VAULT`).
  - It withdraws only the offer amount (`_withdrawAsset(offerDebit)`) at the moment it locks an offer into an auction.
  - When an offer shrinks, it deposits the excess back.
- **Guards applied on every offer:**
  - `requiredReserveRatio`: liquid cash over total value.
  - `timeToMaturityThreshold`: weighted time to maturity.
  - Concentration limits per repo token.
- `_redeemRepoTokens`: redeems matured repo tokens and puts the cash back into Yearn.
- **Lesson:** this is the shape that fits a sealed auction. Withdraw at commit, return unfilled cash and matured loans to the yield source.
- **Warning:** one manager sets the rate for every depositor. In August 2026 an attacker took about $8.5M from Term's vaults through their governance wrapper (PRD section 13). A vault in which one party sets everyone's rate is the thing to avoid.

### Blend v2 (`blend-capital/blend-contracts-v2` at `0bf9b74`), the yield source on Stellar

- `pool/src/pool/actions.rs` `apply_withdraw`:
  - Calls `reserve.require_utilization_below_100`.
  - Panics with `InvalidUtilRate` (1207) when every unit is lent out.
  - A withdrawal can therefore fail for as long as the pool is fully borrowed.
- `pool/src/pool/pool.rs` `require_action_allowed`:
  - Withdrawals are allowed at every pool status.
  - Supply is refused once a pool is frozen (status above 3).
  - Borrowing is refused once a pool is not active.
- `pool/src/pool/status.rs` `execute_set_pool_status`:
  - The admin may set On-Ice (2) with no backstop.
  - Active (0) needs the backstop threshold.
- `blend-capital/blend-utils` `testnet.contracts.json`:
  - Blend's Testnet pools lend Blend's own mock USDC (`CAQCFV…`), not the Circle Testnet USDC that Usance uses.
  - A Testnet demonstration needs a pool of our own, made through `poolFactoryV2`.
- **Exploit history:** the YieldBlox pool on Blend lost about $10.2M to $10.97M in February 2026 through a thin oracle (PRD section 1). Which pool the vault uses is a governance decision with a cap.

### DeFindex (`paltalabs/defindex` at `a0fcabf`)

- `apps/contracts/strategies/blend/src/blend_pool.rs` `supply`, `withdraw`: a Soroban contract that supplies to and withdraws from a Blend pool through `submit`, measuring b-tokens before and after.
- **Lesson:** this is the Soroban reference for a contract holding a Blend position.

### Share accounting (`OpenZeppelin/stellar-contracts` at `bb10b0a`)

- `packages/tokens/src/vault/storage.rs`:
  - Shares convert with `Rounding::Floor` toward the user.
  - A configurable decimals offset adds virtual shares and assets.
  - The comments explain why this only raises the cost of the first-depositor inflation attack rather than removing it.
- **Lesson:** adopt floor rounding against the caller and a virtual offset. Also add a minimum first deposit.

## 2. Reveal

### Term Finance (`term-finance/term-finance-contracts` at `83584db`)

- `contracts/TermAuctionOfferLocker.sol` `revealOffers`:
  - Callable by anyone during the reveal window (`onlyWhileAuctionRevealing`).
  - The check is `keccak256(abi.encode(price, nonce)) == offerPriceHash` (line 573).
  - The hash binds neither the auction nor the owner. Ours binds network, contract, auction, owner and side (`contracts/auction/src/commitment.rs`).
- **Who reveals:**
  - A secondary source (blocmates, "Term Finance: Introducing collateralized fixed-rate auctions on-chain") says protocol keepers reveal on users' behalf. That means users hand Term their price and nonce.
  - This was not confirmed in Term's own code, so it is recorded as an open item.

### Usance today

- `contracts/auction/src/contract.rs` `reveal`: anyone holding the rate and salt may reveal. Reveal is never pausable.
- PRD section 11 step 5 allows handing the reveal to our service at commit time, "sharing the rate with the service". It has not been built.

### drand timelock encryption

- **drand quicknet**, read from `https://api.drand.sh/52db9ba7…/info` on 24 Dec 2026:
  - period 3 seconds
  - genesis 1692803367
  - scheme `bls-unchained-g1-rfc9380`
  - beacon id `quicknet`
- **`drand/tlock` at `11afe7e`, `README.md` "Security considerations":**
  - Security rests on Boneh and Franklin identity-based encryption, threshold BLS, age (ChaCha20-Poly1305) and the threshold network producing signatures on time.
  - It is not quantum resistant. The README claims a horizon of at least five years.
- **`drand/tlock-js` at `17d817e`:**
  - `timelockEncrypt`, `timelockDecrypt` and `roundForTime`.
  - `src/drand/defaults.ts` targets quicknet.
  - Package 0.9.0, last published 30 Jul 2025. The repository's last commit is March 2024.
  - That is a maintenance risk for a dependency we would pin.
- **Lesson:**
  - A rate encrypted to the drand round at the start of the reveal window can be opened by anyone from that round on, and by no one before it.
  - The reveal stays permissionless, and no Usance service ever sees a rate early.
  - The rate must stay secret for at most a day. The quantum caveat therefore does not reach it in practice, but it is still recorded.

## 3. Auction frequency

- **Current calendar** (`ADR-2026-12-22-auction-calendar.md`): weekly auctions, a 20-hour commit window and a 4-hour reveal window.
- **Slot limit** (`contracts/auction/src/contract.rs` `add_schedule`): `slots ≤ MAX_SLOTS` (26). That is half a year when weekly, but only 26 days when daily.
- **Real repo markets run daily or faster:**
  - The New York Fed's standing repo operations run twice each business day (FAQ, 10 Dec 2025, from search results; the page was not opened, so this is an open item).
  - The Ascend and M1X repo on Stellar rolled hourly, 72 times, from 16 to 19 Oct 2026 (Business Wire release, 23 Oct 2026).
- **Lesson:** a 7-day term auction every day matches how repo is used. Pooling standing lender orders (section 1) keeps daily auctions from thinning out liquidity.

## 4. Collateral

Read from Horizon on 24 Dec 2026. Each issuer was checked against its `stellar.toml`. Many imitation issuers use the same codes.

| Token | Genuine issuer (home domain)                                                | Approval needed | Freeze | Clawback | Supply on Stellar                          | Holders |
| ----- | --------------------------------------------------------------------------- | --------------- | ------ | -------- | ------------------------------------------ | ------- |
| USDY  | `GAJMPX5N…DAZ6` (ondo.finance)                                              | No              | Yes    | Yes      | 466.49M in accounts, 3.22M in contracts    | 3,477   |
| BENJI | `GBHNGLLI…ZIW5` (franklintempleton.com)                                     | Yes             | Yes    | Yes      | 1,068.70M units in accounts                | 1,417   |
| USDM1 | `GDM5QWWX…C5RK` (usdm1.com, "Republic of the Marshall Islands" in its toml) | No              | No     | No       | 74,635 in accounts, 1,000,476 in contracts | 86      |

- **USDM1:**
  - Its toml says it is "secured 1:1 by short-dated US Treasuries under NY law" and "eligible collateral for derivatives and repo".
  - Its issuer has no flags, so it cannot freeze or claw back today. An issuer can still set revocation later, because the flags are not immutable.
  - The issuer account has one signer and zero thresholds.
  - An imitation issuer (`GD6W2QML…`, usdm1bond.com, whose toml does not load) shows 3.88 billion units.
- **BENJI:** it needs the issuer's approval for every holder, including our locker. Without Franklin Templeton's approval it cannot be collateral at all (`ADR-2026-12-20-rwa-collateral.md`).
- **USDY:** any contract may hold it. Ondo can freeze and claw back, which the locker already handles.

## Open items

- How Term's keepers obtained users' prices for reveal.
- The New York Fed operation times, confirmed on the Fed's own page.
- A value feed for USDY, BENJI and USDM1 on Stellar Testnet (RedStone or Chainlink), or a labelled Usance test feed.
- Whether Ondo's, Franklin Templeton's or the Marshall Islands' terms let a lending contract hold their token. This is a legal question (see `2026-12-24-legal-brief.md`).
- Creating a Blend v2 pool with Circle Testnet USDC through `poolFactoryV2`, and whether it can reach Active with a Testnet backstop or stays On-Ice (supply only, no yield).

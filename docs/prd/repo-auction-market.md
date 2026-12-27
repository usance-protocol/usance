# Usance: product requirements

Version 0.1, 18 December 2026. Status: draft for review. Target: Stellar Hacks: Full Orbit, deadline 29 December 2026 20:00 UTC.

How to read this document: every external fact carries a tag. [V] means it was checked on 18 Dec 2026 against the primary source listed in section 19. [S] means it comes from a secondary source or a search snippet and must be re-checked before it is repeated in public. Anything not yet proven is listed in section 18 and is not stated as fact anywhere else. Design choices that are ours are written as decisions, not as facts.

## 1. Summary

An open market where a borrower locks tokenized collateral and borrows USDC for a fixed term (7, 28 or 91 days) at a fixed rate. The rate is set by a sealed-bid, uniform-price auction: every matched borrower and lender in one auction gets the same rate. Lenders receive a transferable claim token redeemable for principal plus interest after maturity. Collateral is margined against a guarded oracle price and liquidated by a falling-price auction when margin fails or the loan is not repaid. Every cleared auction is published on chain as a reference term rate that other contracts can read.

## 2. Problem and evidence

- Tokenized real-world assets on Stellar are about $3.5B to $4.1B and about 0.1% is used as DeFi collateral [S: RedStone figures via OneBullEx and Crypto Briefing].
- Lending on Stellar is floating-rate and pooled (Blend, Templar). No live fixed-term lending or zero-coupon market was found; the only prior attempt (Polaris, SCF #21) is dormant [S: DeFi map research, 18 Dec].
- An institutional repo was demonstrated on Stellar on 23 Oct 2026 (USDM1 collateral, USDC borrowed, 72 hourly rolls) between named institutions [S]. It was bilateral and permissioned. Nothing open exists.
- The YieldBlox pool on Blend lost about $10.2M to $10.97M on 22 Feb 2026 when one thin trade moved the oracle price of a treasury token from about $1.06 to about $107 [V for mechanism: BlockSec; amounts vary by source]. Any design that accepts treasury tokens must cap price moves.
- Honest counter-evidence: Term Finance, the closest design on other chains, holds only about $5M [S: DefiLlama]. On-chain demand for auction repo is not proven. The case here rests on Stellar's asset mix and the institutional signal, not on Term's traction.

## 3. Goals and non-goals

Goals

- G1. A complete repo lifecycle on Stellar Testnet: auction, settlement, margining, repayment, redemption, liquidation and shortfall handling, all through the web app and all verifiable from contract IDs and transaction hashes.
- G2. Clearing that is deterministic, permissionless and independent of who calls it or how many orders exist.
- G3. Collateral valuation that would have rejected the YieldBlox price move.
- G4. A published on-chain term rate per tenor.
- G5. Code that a reviewer can clone, build, test and run from the README without help.

Non-goals for this version

- Mainnet deployment and real funds.
- Permissioned collateral that requires issuer allowlisting (auth-required assets).
- Collateral substitution, rehypothecation, tri-party agents.
- A secondary market venue for claim tokens (they are standard tokens and can trade anywhere).
- Token-vote governance. Control is a multisig behind a timelock with a guardian veto (section 13).
- Private amounts. Only the rate is sealed.

## 4. Users

- Borrower: holds tokenized treasuries or EURC, needs USDC for a known period, wants a fixed cost.
- Lender: holds USDC, wants a fixed return for a known period against collateral.
- Liquidator: buys collateral at a discount in falling-price auctions.
- Keeper: any account that calls permissionless functions (clear, settle, liquidate). We run one; the protocol must work if ours is down and anyone else calls.
- Integrator: another contract or app that reads the term rate.

## 5. Definitions

- Purchase price P: the USDC the borrower receives (before fees).
- Repurchase price: `P × (1 + r × d / 360)`, where r is the annual rate and d is actual days. This is the actual/360 convention ICMA specifies for USD [V: ICMA ERCC Repo Margining Best Practices].
- Haircut: the percentage deducted from market value to get the purchase price. Initial margin: market value as a percentage of purchase price [V: ICMA FAQ 21]. `P = MV / IM` or `P = MV × (1 − haircut)` [V: same best-practices paper].
- Series: one market, identified by (collateral asset, purchase asset, tenor, maturity timestamp).
- Tick: one rate level. 1 tick = 1 basis point = 0.01% a year.
- Claim token: a fungible token per series whose face value is USDC due after maturity.

## 6. Protocol design

### 6.1 Auction lifecycle

Phases, each bounded by ledger timestamps: Announced, Commit, Reveal, Clearable, Cleared or Failed.

- Timestamps on Stellar are whole seconds and consecutive ledgers can share one, so every phase test uses `>=` or `<` on timestamps and never assumes a ledger is later in time than the previous one [V: CAP-88].
- Commit. A borrower submits (amount of USDC wanted, commitment hash) and locks collateral. A lender submits (amount of USDC offered, commitment hash) and locks that USDC. Both lock a reveal bond in USDC.
- Borrower collateral locked at commit is sized against the auction's public rate cap, not the hidden limit, so the lock reveals nothing: `collateral value >= IM × amount × (1 + rate_cap × d / 360)`.
- Reveal. The owner (or anyone holding the secret) reveals (rate tick, salt). The contract recomputes the hash. A valid reveal adds the order's amount to its tick. A borrower order whose collateral no longer meets initial margin at its own limit rate is voided at reveal and fully refunded.
- Unrevealed orders are excluded and refunded minus the bond. They never block clearing. This is a deliberate difference from Term Finance, where one unrevealed tender blocks completion for non-admin callers [V: Term contracts].
- Clear. Anyone calls `clear(auction_id)` once the reveal window has ended. The result does not depend on the caller.
- Failed. If matched volume is below the minimum funding threshold, the auction fails and everything is refunded including bonds.

### 6.2 Sealed commitment

`commitment = sha256("usance.commit.v2" ‖ network_id ‖ contract_address ‖ key ‖ bidder ‖ side ‖ rate_tick ‖ salt)`, salt 256 bits (see PQ-3). `key` is `0 ‖ auction_id` for a one-off auction and `1 ‖ schedule_id ‖ slot` for a calendar auction, so a rate can be sealed for a slot before its auction exists (`ADR-2026-12-24-lend-vault.md`).

- Decision: unlike Term, whose hash is `keccak256(price, nonce)` only [V], we bind bidder, auction, contract and network so a commitment cannot be replayed or copied by another bidder.
- `sha256` and `keccak256` are both available in soroban-sdk 30 and return a 32-byte hash [V].
- What stays public: amounts and sides. Only the rate is hidden.
- Automatic reveal (`ADR-2026-12-24-timelock-reveal.md`). At commit the app may attach `sealed`, the rate and salt encrypted with drand quicknet timelock encryption to the first round at or after the commit window ends. The contract stores it until the reveal window ends and publishes it in the `Committed` event, but never reads it. Once that round is published anyone can decrypt it; the keeper does, recomputes the commitment, and reveals only a pair that matches. No one, Usance included, can read the rate before the round. Manual reveal always remains.

### 6.3 Clearing rule

Notation: borrowers bid a maximum rate, lenders offer a minimum rate. For a rate tick r, demand `D(r)` is the total of bids with limit `>= r`, and supply `S(r)` is the total of offers with minimum `<= r`. D falls as r rises; S rises.

1. Matched volume `V* = max over r of min(D(r), S(r))`. This is the standard uniform-price double-auction rule, the same objective Term's `_calculateClearingPrice` maximises [V].
2. Find `r1`, the lowest tick where `S(r) >= D(r)`, by binary search. Then `V* = max(D(r1), S(r1 − 1))`.
3. Let `[r_lo, r_hi]` be the full range of ticks that achieve `V*`. The clearing rate is `floor((r_lo + r_hi) / 2)`. Decision: a fixed midpoint rule splits the surplus between both sides and is deterministic. Term also takes a midpoint of the marginal bid and offer rates [V]; the US Treasury uses the stop-out rate instead [V: 31 CFR 356.20].
4. Rationing. Orders strictly better than the margin fill in full. Orders at the marginal tick of the long side are pro-rated by one stored ratio. Pro-rata at the margin is the rule in Term [V] and in US Treasury auctions [V].
5. If `V* = 0` or `V* < min_funding`, the auction fails. A minimum funding threshold with refunds follows Gnosis EasyAuction [V].

### 6.4 Settlement

Settlement is pull-based per order, as in EasyAuction [V], and permissionless: anyone may call `settle(auction_id, key)`, where `key` is the order's owner and commitment.

- Lender order: receives claim tokens with face `filled × (1 + r* × d / 360)` rounded down, plus refund of the unfilled USDC and the bond.
- Borrower order: receives `filled − servicing_fee`, where `servicing_fee = filled × fee_rate × d / 360` deducted up front (Term's convention [V]). Collateral above initial margin at the clearing rate is released. An obligation is opened for the repurchase price, rounded up.
- The obligation exists from the moment of clearing. Margin rules apply even before the borrower's own order is settled, because any account can settle it.

### 6.5 Term, repayment and redemption

- Repay. The borrower may repay part or all at any time up to the end of the repurchase window. The full repurchase price is always due: this is a fixed-term, simple-interest loan with no early-repayment discount.
- Repurchase window: a fixed period after maturity (default 24 hours, following Term [V]). After it closes, unpaid obligations are in default and open to liquidation in full.
- Redeem. After the window closes, a claim-token holder redeems `face × min(1, collected / total_face)`. On a shortfall every holder takes the same percentage loss. This is Term's redemption rule [V].
- Rollover. A borrower may elect, before maturity, to roll into the next auction of the same collateral whose settlement falls inside the repurchase window; the existing collateral is credited to the new bid. If the new bid does not fill, the borrower must repay or be liquidated (Term's rule [V]).

### 6.6 Margin

- Initial margin ratio = collateral value / purchase price. Maintenance ratio = collateral value / outstanding repurchase price. Term defines them the same way [V].
- Health = `collateral value / (maintenance ratio × outstanding repurchase price)`. Liquidatable when health < 1. This has the same form as Aave's health factor, the threshold-weighted collateral value over debt, liquidatable below 1 [V: aave-v3-origin].
- The borrower can add collateral at any time and withdraw collateral down to the initial margin.

### 6.7 Liquidation

Decision: a falling-price auction modelled on MakerDAO Liquidations 2.0, because it finds a price without trusting the oracle to be exactly right.

- Start price `top = guarded oracle price × buf` [V: clip.sol].
- Price curve: stairstep exponential, `price = top × cut^(elapsed / step)` [V: abaci.sol].
- Reset: an auction must be restarted when `elapsed > tail` or `price / top < cusp` [V: clip.sol].
- Partial purchases are allowed but may not leave debt below a dust floor [V: clip.sol].
- Penalty `chop` is added to the debt to be raised. The account that starts a sale earns a share of the penalty (`starter_share_bps`, 20% on Testnet), paid after the lenders.
- A global and a per-collateral cap limit total debt under liquidation at once (`Hole`, `hole`) [V: dog.sol].
- Four breaker levels: 0 none; 1 no new auctions; 2 no new auctions or resets; 3 no new auctions, resets or purchases [V: clip.sol].
- A liquidation, for a margin breach or a default, sells collateral until the debt plus the penalty is raised; partial liquidation is not supported. Surplus collateral returns to the borrower.

### 6.8 Collateral valuation and oracle guard

Every price read passes through one guard contract.

- Sources: one to five independent providers per token (Reflector, Chainlink, RedStone), combined by a median with a majority quorum and a limit on disagreement. A capped token needs a quorum of at least two; a banded token can use one source. On Testnet, USDC has two sources and CETES one. See `docs/adr/ADR-2026-12-20-median-price.md`.
- Quote: USDC is priced by its own sources, not assumed to be one dollar.
- Staleness: leave out a source older than its own configured maximum age.
- Decimals: where a provider reports its decimals, leave it out when they differ from the stored value, on every read. Lesson from Term's April 2025 incident, where a decimals mismatch after an oracle update caused wrongful liquidations [S].
- Growth cap for yield-bearing tokens, taken from Aave's capped price adapter: `max_ratio = snapshot_ratio + max_growth_per_second × (now − snapshot_time)`; if the current ratio is above the cap, the cap is used. A snapshot must be older than a minimum delay [V: PriceCapAdapterBase.sol]. With this, a $1.06 to $107 move is clamped to the capped value.
- No downward breaker: the median absorbs one false crash, and in a real one it would stop liquidations when lenders need them. The guardian can still pause a token.

### 6.9 Reference term rate

- After each cleared auction the contract stores (tenor, clearing rate, matched volume, timestamp).
- `term_rate(tenor)` returns the volume-weighted median of cleared auctions in a lookback window: the rate at the 50th percentile of volume. This is the method the New York Fed uses for SOFR [V].
- It returns nothing when total volume in the window is below a minimum, and callers can read the last value with its age. Rounded to one basis point, as SOFR is [V].

### 6.11 Lend vault

Lender cash earns in a Blend v2 pool between auctions (`ADR-2026-12-24-lend-vault.md`, reference: Term Finance's Yearn vault strategy).

- `deposit` supplies USDC to Blend and records the exact b-tokens minted to the lender; there are no vault shares, so no share price to inflate.
- `queue_offer` leaves a sealed offer for a calendar slot. `commit_queued` (anyone) burns that lender's b-tokens for the amount plus bond, withdraws from Blend and commits with the vault as owner.
- `collect` (anyone) books a settled or refunded order from the auction's own views: cash back into Blend, claim tokens on the lender's record. `redeem_matured` (anyone) redeems matured claims back into Blend. `take_claims` hands claim tokens to the lender.
- BLND emissions are passed through per lender by a running index; claims from Blend are best effort and never block an exit.
- Withdraw, collect, redeem, take claims and claim BLND are never pausable. A Blend loss reduces vault lenders' balances, and at full utilisation withdrawals wait for Blend borrowers.

### 6.10 Fees

- Servicing fee on the purchase price, actual/360, deducted from borrower proceeds.
- Liquidation penalty, split between the keeper incentive and the protocol reserve.
- Forfeited reveal bonds go to the protocol reserve.

## 7. Algorithms and data structures adopted

- Uniform-price sealed-bid double auction with midpoint pricing and pro-rata at the margin. Sources: Term Finance contracts, 31 CFR 356.
- Commit-reveal with a domain-separated hash and a forfeitable bond.
- Fenwick tree (binary indexed tree) over rate ticks, one tree per side, for prefix sums and index search in O(log n). Pattern from Ajna, whose tree has `SIZE = 8192` and exposes `unscaledAdd`, `unscaledRemove`, `prefixSum` and `findIndexOfSum` [V: Deposits.sol]. With 1 bp ticks, 8,192 ticks cover 0% to 81.91%.
- Consequence: a reveal writes about 13 tree nodes; clearing is a binary search over ticks with two prefix sums per step and never iterates over orders. This fits Soroban's per-transaction limits of 400M instructions, 200 disk reads and 200 writes [V].
- Pull-based claims per order, from Gnosis EasyAuction.
- Stairstep exponential falling-price auction with reset rule, dust rule and keeper incentives, from MakerDAO.
- Capped-growth price adapter, from Aave.
- Volume-weighted median reference rate, from SOFR.
- Simple-interest actual/360 accrual. No interest index is needed for a fixed-term loan.
- Rounding rule everywhere: round against the user and for the protocol's solvency. Debt rounds up, claims and refunds round down. This is the direction ERC-4626 fixes for its four operations [V: ERC4626.sol].

## 8. Functional requirements

Contracts (Rust, soroban-sdk 30)

- FR-1 `registry`: collateral listings (asset, feed, decimals, initial and maintenance ratios, growth cap, liquidation parameters, issuer flags recorded at listing), tenors, fee rates, caps, role addresses.
- FR-2 `auction`: `create_auction`, `commit_bid`, `commit_offer` (each with an optional `sealed` ciphertext of at most 1,024 bytes), `cancel_commit` (commit phase only), `reveal`, `clear`, `settle`, `refund_unrevealed`, views for auction state, tick totals after reveal, and order status.
- FR-3 `locker`: `repay`, `add_collateral`, `withdraw_collateral`, `elect_rollover`, `health`, `start_liquidation`, `take`, `redo`, `redeem`, views for obligations and series totals.
- FR-4 `claim_token`: one SEP-41 token per series, minted only by settlement, burned on redemption. SEP-41 `transfer` takes a `MuxedAddress` as recipient [V].
- FR-5 `oracle_guard`: `price(asset)` returning the guarded price or a typed error (unavailable, deviated, paused).
- FR-6 `rate_feed`: `term_rate(tenor)`, `last_auction(tenor)`.
- FR-7 Events for every state change, with enough data to rebuild all state off chain.
- FR-8 Every amount is an integer in token base units. Decimals are read from the token and the feed, never hardcoded.
- FR-9 No function iterates over an unbounded set.
- FR-10 Deadlines are stored values compared with the ledger timestamp. Storage expiry is never used as a deadline, because any account can extend any entry [V: state archival docs].
- FR-11 Order, obligation and series data live in persistent storage (archived and restorable on expiry, never deleted) and extend their lifetime when touched. Temporary storage, which is deleted for good on expiry, is not used for anything of value [V]. The only temporary entry is the `sealed` ciphertext, a copy of what the `Committed` event already published; losing it only means a manual reveal.
- FR-11A `lend_vault`: section 6.11. One vault per purchase token and Blend pool, both fixed at construction; supply cap set through the timelock.
- FR-11B `test_value_feed`: a SEP-40 feed whose admin publishes values for Testnet stand-in collateral. Its constructor refuses any network but Testnet.

Off chain

- FR-12 Keeper service: clears auctions, settles orders, starts and resets liquidations, watches margin, reveals sealed rates once their drand round is out (two relays must agree and the commitment must match), commits queued vault offers, collects vault orders and redeems matured vault claims. Idempotent; safe to run several copies.
- FR-13 Indexer: reads contract events continuously into Postgres. RPC event retention is short (about 7 days [S]), so history must be stored by us.
- FR-14 Read-only HTTP API over the indexed data for the app's history and charts. All live values and all writes go to the chain directly from the browser.
- FR-15 Web app (section 11).

## 9. State machines

- Auction: Announced → Commit → Reveal → Clearable → Cleared | Failed. Cancel by guardian is allowed only before Cleared and refunds everything.
- Order: Committed → Revealed | Unrevealed | Voided → Settled | Refunded.
- Obligation: Open → Repaid | InLiquidation → Closed (with or without shortfall).
- Series: Open → Matured → WindowClosed → Redeemable.
- Liquidation auction: Active → NeedsRedo → Active … → Done.

## 10. Parameters

All values below are proposed Testnet defaults, to be confirmed in a risk review before any real use.

- Tenors: 7, 28, 91 days. The 7-day tenor opens daily; 28 and 91 days weekly. A calendar may reach at most 183 days ahead. Commit window 20 hours, reveal window 4 hours (Testnet demo auctions also exist with minute-scale windows, clearly labelled).
- Tick size 1 bp; rate cap 50%.
- Minimum order size; maximum orders per auction; per-auction notional cap; per-collateral exposure cap.
- Reveal bond: 0.5% of order amount.
- Per collateral: initial margin, maintenance margin, growth cap, staleness limit, `buf`, `cut`, `step`, `tail`, `cusp`, `chop`, `tip`, `chip`, dust.
- Repurchase window 24 hours. Servicing fee 0.30% a year.

## 11. User experience

General rules: every transaction is simulated first and the app shows exactly what will move before the wallet opens; every async action has loading, success and error states; all figures show units and time zone; keyboard access and WCAG AA contrast; works at 390 px and desktop, light and dark.

Lender flow

1. Connect a wallet through Stellar Wallets Kit.
2. Auctions page lists open auctions with collateral, tenor, phase and time left.
3. Enter USDC amount and minimum rate. The app shows interest earned at that rate, the bond, and what happens if the order is not revealed.
4. Sign the commit. The app stores the salt and rate locally, offers an encrypted backup file, and shows the reveal window with an add-to-calendar link.
5. In the reveal window, one click reveals. By default the commit also carries the sealed rate, so the reveal happens automatically when the window opens; the app states that the rate opens to everyone at that moment and to no one before.
   5A. Or lend through the vault: deposit once, earn Blend's rate, and queue sealed offers for coming slots; everything after the queue happens without the lender.
6. After clearing: filled amount, clearing rate, claim tokens to collect, refund.
7. Portfolio shows each claim, its face value, maturity and redemption status. Redeem after the window closes.

Borrower flow

1. Choose an auction, enter USDC wanted and maximum rate; the app shows collateral required, the worst-case repurchase price and the liquidation price.
2. Commit, back up, reveal as above.
3. After clearing: USDC received, fee, repurchase price, due date, collateral released.
4. Position page: health with a clear threshold, add or withdraw collateral, repay, elect rollover.
5. Warnings before maturity and when health nears 1.

Liquidator flow: a page of live liquidation auctions with current price, time to next step and a buy box with the dust rule enforced in the form.

Observer: a rate page showing the term rate per tenor with history, each auction's result with its transaction hash, and a What is live page listing contract IDs, parameters, pause state and oracle state.

Honesty requirements in the interface: Testnet label on every page, test assets labelled as test assets, and a "what is live" page that separates what is wired on chain from what is not.

## 12. Architecture

- Monorepo: `contracts/` (Rust workspace), `services/keeper`, `services/indexer`, `services/api`, `apps/web` (Next.js), `packages/sdk` (TypeScript client generated from contract bindings plus helpers for commitment hashing).
- Contracts reuse OpenZeppelin stellar-contracts v0.8.0 where a module exists: fungible token for claim tokens, access control and roles, pausable, upgradeable, timelock, and fixed-point `mul_div_floor` / `mul_div_ceil` [V: module list at tag v0.8.0]. v0.8.0 pins soroban-sdk 28 and its README still says the software is experimental [V]; see open item O-1.
- Soroban refuses re-entry into a contract already on the call stack [V], which removes classic re-entrancy. Read-only inconsistency across contracts is still possible, so state is written before external calls.
- Contract Wasm must stay under 128 KiB each [V]; logic is split across contracts for that reason.
- Deployment is scripted and reproducible: one command deploys, configures and prints all IDs.

## 13. Security and control

- Roles: admin (multisig) acting only through a timelock; guardian that can pause and can cancel queued timelock actions; permissionless keepers. No token voting. In August 2026 an attacker took about $8.5M from Term's vaults by gaining a majority in a near-empty governance token with no absolute quorum and no veto [S: BlockSec, Credora].
- Pausable: new auctions, commits, new liquidations (by breaker level). Never pausable: reveal, clear, settle, refund, repay, add collateral, redeem.
- Oracle changes go through the timelock and assert decimals and a sanity band against the previous feed.
- Asset risk shown to users: testnet USDC's issuer can freeze a contract's balance (issuer flag `auth_revocable` is set); a frozen balance cannot be sent or received [V: SAC docs and live Horizon flags]. Collateral issuers with clawback enabled can claw back from the contract [V]. Listings record these flags.
- Known game: a bidder can decline to reveal after seeing others reveal. The bond is the price of that option and is a tunable parameter.
- Threats to test explicitly: commitment replay, reveal with wrong data, clearing called twice, settlement called twice, stale or capped oracle at each step, liquidation with dust, non-reveal of the whole long side, auction with one side empty, issuer freeze during a series.

## 13A. Post-quantum readiness

What is true today

- Protocol 30 added host functions that verify ML-DSA signatures (CAP-87), exposed in soroban-sdk 30 as `ml_dsa_44_verify`, `ml_dsa_65_verify` and `ml_dsa_87_verify` [V].
- Ordinary Stellar accounts, validators and oracle nodes still sign with Ed25519, which is not quantum-safe. The protocol cannot change that.
- This protocol contains no elliptic-curve cryptography of its own: no signatures are verified inside it and there are no zero-knowledge proofs. Its only cryptography is the SHA-256 commitment.

Requirements

- PQ-1. Every permission check uses `require_auth` on an `Address`. No function assumes a classic account or checks an Ed25519 key. A user whose account is a contract account that verifies ML-DSA can therefore use every function with no change to the protocol.
- PQ-2. Admin and guardian roles are held by a hybrid account that needs an ML-DSA-65 and an Ed25519 signature together, as SDF's Quantum Preparedness Update (4 Dec 2026) advises. It comes from an existing account framework, chosen in the deployment record. Role changes go through the timelock.
- PQ-3. Commitment salts are 256 bits, not 128, so a quantum search of the salt space is still out of reach.
- PQ-4. Usance does not write its own ML-DSA account; wallets do. The contract tests run the full lender and borrower flows with an ML-DSA account signing real authorisation entries, and the web app accepts contract-account (`C...`) wallets. See `docs/adr/ADR-2026-12-21-post-quantum-accounts.md`.
- PQ-5. Acceptance: Testnet transaction hashes showing a commit, reveal and settle authorised by an existing ML-DSA account, and an admin action authorised by the hybrid admin account.

What may be claimed in public: "works with quantum-safe accounts". That its admin keys need a quantum-safe signature, only once the hybrid admin is deployed. Not "the protocol is quantum-safe", because the network, the fee-paying account and the oracle are not.

Open items

- O-8. Closed on 21 Dec 2026: Usance writes no account contract. SDF lists DeFi protocols that use `require_auth` as already compatible, and accounts as the work of wallets.
- O-9. Closed on 21 Dec 2026: the source account and fee payer are `G...` accounts that sign with Ed25519, and unless the contract account lists one as a signer they cannot authorise anything on it (SDF docs, Quantum Readiness, "What an ML-DSA signer protects"). Their own balances are only as safe as Ed25519.
- O-10. Transaction size and cost with an ML-DSA-65 signature (3,309 bytes) in the authorisation entry: measured in the contract test, then on Testnet.

## 14. Invariants and testing

Invariants (fuzzed and asserted in tests)

- Total matched bids equals total matched offers in every cleared auction.
- Sum of claim-token face is at most the sum of repurchase obligations at clearing.
- No order fills at a rate worse than its limit.
- Clearing output is identical for any caller and any reveal order.
- Contract balances are at least recorded liabilities for every asset.
- Pro-rata dust is bounded and stays with the protocol.
- From every state, a permissionless path returns each user's funds or records a defined loss.

Testing

- Unit tests per function, including every error path.
- Property tests for the Fenwick tree against a naive array model.
- Differential test: the on-chain clearing against a simple reference implementation over random order sets.
- Scenario tests for the full lifecycle, default with shortfall, rollover, breaker levels.
- End-to-end tests of the web app against Testnet.
- CI runs format, lint, tests and builds; the README states exact tool versions.

## 15. Operations

- Keeper and indexer expose health endpoints and alert on: auction clearable but not cleared, obligation liquidatable for more than N ledgers, oracle stale, indexer lag.
- Runbook for each breaker level and for a paused collateral.

## 16. Acceptance criteria for submission

- Public repository with all work dated inside the hackathon window, licence, README with run steps.
- Contracts deployed on Testnet, IDs listed.
- Transaction hashes for: a cleared auction with at least three bids and three offers and a pro-rated marginal order; a settled lender and borrower; a repayment and redemption; an unrevealed order losing its bond; a margin liquidation; a default with shortfall and pro-rata redemption; an oracle price rejected by the growth cap.
- Live web app covering sections 11 flows.
- Test suite green in CI.
- A "what is live" table that matches reality.

## 17. Out of scope, stated openly

Mainnet, audits, permissioned assets, substitution, private amounts, cross-chain funding, insurance fund for shortfalls, multi-currency purchase assets.

## 18. Open items to prove before or during build

- O-1. Closed on 18 Dec 2026: v0.8.0 does not compile against soroban-sdk 30. Decision in `docs/adr/ADR-2026-12-18-contract-suite.md`.
- O-2. Collateral on Testnet. Circle EURC exists on Testnet and Reflector's Testnet fiat feed lists EUR [V]. Etherfuse sandbox treasury tokens appear on Testnet, but access reportedly needs a request to Etherfuse and no Testnet NAV feed was found [S]. Until proven, the fully real pair is EURC collateral against USDC; a treasury series would use our own clearly labelled test token and NAV feed.
- O-3. Reflector's behaviour when FX markets are closed at weekends: not documented. Observed once on Saturday 19 Dec 2026 on the Testnet fiat feed: a fresh timestamp every 300 seconds with an unchanged EUR price. See `docs/adr/ADR-2026-12-19-liquidation-oracle-guard.md`.
- O-4. Whether Circle's Testnet faucet issues EURC for Stellar, not only USDC.
- O-5. Measured instruction and storage cost of reveal and clear at the maximum order count.
- O-6. Closed on 21 Dec 2026: Stellar RPC keeps `history-retention-window` ledgers of events, 120,960 by default (about seven days), reported by `getHealth`; events are deduplicated by `id` (Stellar docs, getEvents). The indexer design is in `docs/adr/ADR-2026-12-21-backend-foundation.md`.
- O-7. Legal position of offering repo, even on Testnet, is not assessed here. This document is not legal advice.

## 19. Sources

- Term Finance docs and contracts: https://docs.term.finance , https://github.com/term-finance/term-finance-contracts
- ICMA repo FAQ 21 and Repo Margining Best Practices: https://www.icmagroup.org/market-practice-and-regulatory-policy/repo-and-collateral-markets/icma-ercc-publications/frequently-asked-questions-on-repo/21-what-is-a-haircut/
- US Treasury auction rules: https://www.ecfr.gov/current/title-31/section-356.20 , https://www.ecfr.gov/current/title-31/section-356.22
- SOFR method: https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates
- Gnosis EasyAuction: https://github.com/gnosis/ido-contracts/blob/main/contracts/EasyAuction.sol
- Ajna Fenwick tree: https://github.com/ajna-finance/ajna-core/blob/master/src/libraries/internal/Deposits.sol
- MakerDAO liquidations: https://github.com/makerdao/dss/blob/master/src/clip.sol , abaci.sol, dog.sol
- Aave health factor and capped adapter: https://github.com/aave-dao/aave-v3-origin , https://github.com/bgd-labs/aave-capo/blob/main/src/contracts/PriceCapAdapterBase.sol
- OpenZeppelin ERC-4626: https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/token/ERC20/extensions/ERC4626.sol
- OpenZeppelin stellar-contracts v0.8.0: https://github.com/OpenZeppelin/stellar-contracts/tree/v0.8.0
- SEP-40 and SEP-41: https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0040.md , sep-0041.md
- Soroban limits, storage, re-entry, CAP-88, asset contract: https://developers.stellar.org/docs/networks/resource-limits-fees , https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival , https://github.com/stellar/stellar-protocol/blob/master/core/cap-0088.md , https://developers.stellar.org/docs/tokens/stellar-asset-contract
- Oracle providers and Testnet addresses: https://developers.stellar.org/docs/data/oracles/oracle-providers
- YieldBlox incident: https://blocksec.com/blog/yieldblox-dao-incident-on-stellar-oracle-misconfiguration-enabled-a-10m-drain
- Circle Testnet assets: https://developers.circle.com/stablecoins/usdc-contract-addresses

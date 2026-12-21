# ADR: Contract audit, 21 Dec 2026

- Status: Proposed
- Date: 2026-12-21
- Decided by: <name, date> (filled in by the maintainer)

## In plain words

Every Usance contract and library was read line by line, as an attacker would, and the suspicious paths were attacked with tests. Three bugs were found and fixed: one could leave lenders' recovered money stuck, one let a borrower in default take collateral out before its sale, and one let a single wrong address break the auction for good. This is an internal review, not an independent audit.

## Context

Scope: `contracts/auction`, `locker`, `claim_token`, `oracle_guard`, `rate_feed`, `mldsa_verifier`, `interfaces`, and the libraries `math`, `fenwick` and `clearing`, at the tree of PR #17 plus the Testnet deployment branch. Method: every non-test line read; each money path traced from deposit to payout; each finding confirmed by a test that failed on the old code. Accepted risks from `ADR-2026-12-19-auction-security-review.md` were not reported again.

## Findings

| ID  | Severity | Contract            | Finding                                                                                                                                                                                                                                                                                            | Status                                                                                                                                                                    |
| --- | -------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-1 | Medium   | locker, claim token | Claim tokens can be burned on the claim token itself, outside `redeem`. `series.claims` kept counting them, so after a shortfall the burned share of the recovered cash stayed in the locker for good. In the test, half of 3,888 USDC was stranded.                                               | Fixed: `redeem` sets `series.claims` to the claim token's total supply before it prices a redemption.                                                                     |
| F-2 | Medium   | locker              | `withdraw_collateral` worked after the repurchase window closed, so a borrower in default could take collateral out down to the initial margin before anyone started its sale, leaving less for lenders.                                                                                           | Fixed: refused with `WindowClosed` from `window_end`, the moment a sale may start.                                                                                        |
| F-3 | Low      | auction             | `set_locker` can run only once and did not check the locker. A locker built for another auction, or any other address, bricked the auction for good.                                                                                                                                               | Fixed: the locker must name this auction (`Locker::auction`), else `WrongLocker`.                                                                                         |
| F-4 | Medium   | oracle guard        | The admin can replace a token's price sources at once. With control of the admin, an attacker could point a collateral at sources it runs and liquidate borrowers. PRD section 13 requires oracle changes to go through the timelock and be checked against the previous feed; neither exists yet. | Closed by `ADR-2026-12-21-timelock.md`: every admin change waits two days on Mainnet, the guardian can cancel, and new sources cannot move a working price more than 10%. |
| I-1 | Info     | all                 | soroban-sdk 30 is not yet audited (SDF, 23 Nov 2026), nor are the OpenZeppelin smart-account changes after v0.8.0 or the ML-DSA verifier.                                                                                                                                                          | Stated wherever the contracts are described.                                                                                                                              |
| I-2 | Info     | all                 | The dependency advisory scan could not run: the installed `cargo-deny` cannot read the RustSec database's CVSS 4.0 entries.                                                                                                                                                                        | Open.                                                                                                                                                                     |

Tried and not exploitable: copying, replaying or guessing a sealed rate; paying an order twice; blocking settlement or redemption; profit from rounding with dust-sized purchases or redemptions; filling the sale cap to stop liquidations; a borrower liquidating itself for the starter's share; burning claims to gain from F-1's fix; replaying or forging an admin signature.

## Second pass: OWASP Smart Contract Top 10 (2025), the Soroban checklist and Scout

Every contract was checked against each OWASP 2025 class (SC01 access control to SC10 denial of service) and the Soroban checklist (initialisation, arbitrary contract calls, storage keys, TTL, events), then scanned with CoinFabrik's Scout 0.3.19.

| ID  | Severity    | Finding                                                                                                                                                                                                                                                                                                                                                                                                             | Status                                                                                                                     |
| --- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| H-1 | Low         | The auction's and locker's accounting used plain `+` and `-`. The release profile sets `overflow-checks = true`, so nothing could wrap, but safety rested on a build flag and a broken invariant would show as a host panic, not an error.                                                                                                                                                                          | Fixed: `add` and `deduct` return `Arithmetic`; `deduct` also refuses to take a balance, debt, reserve or count below zero. |
| H-2 | Low         | soroban-sdk 30.0.0 was pinned; 30.1.0 (18 Dec 2026) is a bug-fix release.                                                                                                                                                                                                                                                                                                                                           | Fixed: `=30.1.0`. Nothing else in the lockfile moved.                                                                      |
| H-3 | Info        | The locker's storage helper was named `init`, which reads like an initialiser any caller could run. Only the constructor calls it.                                                                                                                                                                                                                                                                                  | Renamed `save_links`.                                                                                                      |
| S-1 | Not a fault | Scout's remaining overflow results are bounded: tick indexes stay under 8,192, `term_days × 86,400` fits a `u64`, the claim name has at most 10 digits, the guard's limits are below 10,000 basis points by `is_valid`, and the rate feed's sums are capped by its validated weight cap times 64.                                                                                                                   | No change.                                                                                                                 |
| S-2 | Not a fault | "Storage change events" on `cancel_commit`, `reveal`, `clear`, `settle`, `refund`, `withdraw_held` and `record`: each already publishes a `#[contractevent]`. "Front running" on `withdraw_held`: it pays an owner's own held balance, with no price. "Dynamic storage" on the rate feed: the list is capped at 32. "Unexpected revert with storage" in the guard: the vector is in memory and capped at 5 sources. | No change.                                                                                                                 |

On enums: making the first variant `None` guards against Solidity, where storage starts at zero and zero is the first variant, so an unset record reads as a real state. Soroban has no zero-filled storage: a missing entry is `Option::None`, and a unit enum is stored as its variant's name, not its position (Stellar docs, Custom Types). No contract type here derives `Default`. A `None` variant would add a state that every match must handle without guarding anything. The values that do default to zero when absent (the sale breaker, balances, counters) were each checked: zero is the right meaning in every case.

## Decision

Fix F-1 to F-3 now, each red then green (`contracts/auction/src/test/audit.rs`), apply H-1 to H-3, and redeploy to Testnet. Leave F-4 to the timelock record.

## Consequences

- `Locker::auction` moves from the locker's own functions into the `Locker` interface. The auction calls it once, in `set_locker`.
- Once a borrower's window has closed, they can no longer repay or withdraw; they can add collateral or wait for the sale, and the surplus after the sale still comes back to them.
- Testnet runs the fixed build; the earlier deployment of 21 Dec 2026 is superseded.

## Open items

- I-2.
- An independent audit before any real money.

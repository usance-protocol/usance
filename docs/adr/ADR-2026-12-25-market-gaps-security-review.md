# ADR: Security review of the market-gap contracts, 25 Dec 2026

- Status: Proposed
- Date: 2026-12-25
- Decided by: <name, date> (filled in by the maintainer)

## In plain words

The new lend vault, the auction changes and the Testnet value feed were read line by line as an attacker would read them, and every suspicious path was attacked with a test. Two real problems were found and fixed before anything reached Testnet. A lender's exit could have been blocked by Blend's rewards. Money could have been sent to the vault itself, where it would belong to nobody. This is an internal review, not an independent audit; an external audit is still required before live funds.

## Context

- **Scope:** `contracts/lend_vault`, `contracts/test_value_feed`, the auction changes (commitment v2 with `Origin`, the `sealed` argument, the 183-day horizon), and the types moved into `contracts/interfaces`.
- **Off-chain code that decides money movements:** the SDK's `seal.ts`, and the keeper's reveal, commit, collect and redeem duties.
- **Method:**
  - Read every non-test line.
  - Trace each money path from deposit to payout.
  - Write each finding as a failing test before the fix.
  - Run clippy's restriction lints for arithmetic, `unwrap`, `expect`, panics, indexing and casts.
  - Plant bugs to check that the tests catch them.

## Findings

| ID  | Severity | Contract   | Finding                                                                                                                                                                                                                                                                                                                                                     | Status                                                                                                                                                                                                                                                                                                               |
| --- | -------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V-1 | High     | lend vault | Every balance change first claimed BLND from Blend. A failed claim, a BLND address that did not match, or an index that could not be represented made `withdraw` revert, so a lender's exit depended on rewards. Test: a vault with the wrong BLND address could not withdraw.                                                                              | Fixed: `accrue` cannot fail. A failed or mismatched claim leaves the index alone; an unrepresentable step keeps the BLND unassigned. Test `an_exit_never_waits_on_blend_rewards`.                                                                                                                                    |
| V-2 | Medium   | lend vault | `withdraw`, `take_claims` and `claim_blnd` accepted the vault itself as the recipient. Anything sent there would be held by nobody.                                                                                                                                                                                                                         | Fixed: `InvalidRecipient`. Test `nothing_can_be_sent_to_the_vault_itself_where_it_would_belong_to_nobody`.                                                                                                                                                                                                           |
| V-3 | Low      | lend vault | The vault extended its instance TTL only on `deposit`. An idle vault's configuration could have expired.                                                                                                                                                                                                                                                    | Fixed: every entry point reads the configuration, and that read extends the TTL.                                                                                                                                                                                                                                     |
| V-4 | Low      | lend vault | Counters (`queued`, `orders`, `series`) and b-token subtraction used plain `+` and `-`. Release builds set `overflow-checks = true`, so nothing could wrap, but safety rested on a build flag.                                                                                                                                                              | Fixed: checked steps returning `Arithmetic`.                                                                                                                                                                                                                                                                         |
| A-1 | Low      | auction    | `add_schedule` computed `slots - 1` and relied on short-circuit order to skip it when `slots` was zero.                                                                                                                                                                                                                                                     | Fixed: `checked_sub` before the slot window is computed.                                                                                                                                                                                                                                                             |
| A-2 | Medium   | auction    | Orders were stored under a per-auction counter. A commit's storage footprint named the next id, so another commit landing first made it fail. Seen on Testnet: a bid failed after the keeper's vault commit took id 4. Anyone could cause it on purpose with small orders. Test `an_order_lands_where_its_simulation_said_when_another_commit_lands_first`. | Fixed by ADR 2026-12-25 (order keys): orders are stored under owner and commitment. Tests `the_same_owner_cannot_commit_the_same_commitment_twice` and `a_copied_commitment_from_another_account_neither_blocks_nor_reveals_the_original`.                                                                           |
| V-5 | Medium   | lend vault | Found while applying A-2: every vault order has the vault as owner, so a lender who copied another's queued commitment and ciphertext could commit first and block the original with `DuplicateOrder`. Test `a_lender_cannot_block_another_by_copying_a_queued_commitment` failed before the fix.                                                           | Fixed: a queued commitment is reserved for its lender until the position closes; a copy is refused with `CommitmentTaken`.                                                                                                                                                                                           |
| D-1 | Medium   | SDK        | `tlock-js` 0.9.0 does not check a ciphertext's chain hash before decrypting (its own comment says so). `drand-client` 1.2.5 checks a beacon against whatever public key the relay's `/info` returns. A hostile relay could serve its own key.                                                                                                               | Fixed in our code: the SDK pins quicknet's chain info and never asks a relay for it. It rejects any other chain hash. It needs two relays to return the same beacon, and the keeper reveals only a pair that recomputes the on-chain commitment. Known-answer tests run against drand's Go `tle` in both directions. |
| D-2 | Low      | SDK        | `drand-client` 1.2.5 requires `@noble/hashes` without declaring it, so pnpm resolved an incompatible 2.x.                                                                                                                                                                                                                                                   | Fixed: `packageExtensions` in `pnpm-workspace.yaml` declares `@noble/hashes` 1.8.2, the version `tlock-js` itself uses.                                                                                                                                                                                              |

## Tried and not exploitable

- **Inflating a share price:** there are no shares; each lender's b-tokens are recorded one for one. A donation of USDC changes no balance.
- **Draining another lender:** every lender-facing call checks that lender's authorisation, `cancel_committed` checks the position's owner, and anyone-callable calls only move a lender's money into that lender's own Blend balance.
- **Profit from rounding:**
  - Deposits are credited the b-tokens Blend mints (rounded down).
  - Withdrawals and commits are charged the b-tokens Blend burns (rounded up).
  - BLND is paid rounded down.
  - A randomised test over deposits, withdrawals, claims and time checks that no lender takes out more than they put in, minus rounding, and that the recorded b-tokens never exceed the vault's Blend position.
- **Stealing earlier BLND with a flash deposit:** the index is brought up to date before any balance changes.
- **Forcing a bad redemption:** the locker refuses redemption while a short series has debt or open sales, so `redeem_matured` by anyone cannot crystallise a worse outcome.
- **Copying another lender's commitment or ciphertext:** the copier only lends at the same rate.
- **Committing out of time:** refused before the slot opens and after its commit window (test).
- **Blend cannot pay:** the commit fails whole with Blend's `InvalidUtilRate`, and the offer waits (test).
- **Re-entering the vault from Blend or the auction:** the Soroban host refuses re-entry into a running contract.
- **Running the value feed on another network:** its constructor compares the network ID with Testnet's and refuses otherwise.

## Not done, stated plainly

- **Scout 0.3.19 did not run this time.** Its build script fails to install `dylint-link` for its pinned nightly on this machine (tried with Rust 1.91.1, 1.93.1 and 1.100.1). The clippy restriction lints stood in for its arithmetic, `unwrap` and `expect` detectors. Scout should run in CI or on another machine before audit.
- **Blend v2 is a trusted dependency.** A loss in Blend reduces vault lenders' balances; at full utilisation withdrawals wait for repayments. The tests run Blend's Testnet code (pool `a41fc53d`). The live network's published pool hash differs (`baf978f1`) and was not reviewed here.
- **`soroban-sdk` 30, `tlock-js` 0.9.0 and the drand network are outside this review.** If drand stops, the keeper cannot open sealed rates and bidders must reveal by hand.

## Consequences

- The audit scope grows by `lend_vault` and `test_value_feed`.
- The external audit brief lists V-1 and D-1 as areas to re-check.

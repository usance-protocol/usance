# ADR: Admin actions through a timelock

- Status: Proposed
- Date: 2026-12-21
- Decided by: <name, date> (filled in by the maintainer)

## In plain words

Today the admin can change Usance at once: point a token at new price sources, open an auction, move the reserve. A stolen admin key could change a price source and sell off every borrower within a few seconds. With this change, the admin can only propose. A proposal waits in public for two days before anyone can carry it out, and the guardian, who holds separate keys, can cancel it while it waits. A price source can also not jump far from the price it replaces. Lenders and borrowers keep every way out the whole time.

## Context

- PRD section 13: the admin acts "only through a timelock"; the guardian "can pause and can cancel queued timelock actions"; "oracle changes go through the timelock and assert decimals and a sanity band against the previous feed".
- `ADR-2026-12-21-contract-audit.md` F-4 (open): the admin can replace a token's price sources at once, so control of the admin is enough to liquidate borrowers.
- `ADR-2026-12-21-hybrid-admin.md` (open item): admin actions through a timelock, and what happens when a key is lost.
- Admin-only functions today: auction `set_locker`, `create_auction`, `withdraw_reserve`; locker `withdraw_reserve`; oracle guard `set_sources`; on all three, OpenZeppelin `AccessControl` role and admin management. The rate feed has no admin. Guardian functions (`pause`, `unpause`, `cancel_auction`, `set_sale_breaker`, oracle `set_paused`) act at once and must stay so.

Read on 21 Dec 2026:

- OpenZeppelin stellar-contracts `c7e9cc8`, `packages/governance/src/timelock`: `schedule_operation` (delay in ledgers, refused below the minimum), `execute_operation` (only when ready, predecessor done, marks done before calling the target), `cancel_operation`, `get_operation_ledger`. Audited in v0.6.0 and v0.7.0 (`audits/README.md`); no commit after the v0.8.0 audit range touches it.
- OpenZeppelin `examples/timelock-controller` and its documentation page "Timelock Controller": proposer, executor and canceller roles; proposers are also cancellers; with no admin given the controller is its own admin, so changing its delay or roles must itself wait out the delay, approved through the controller's `__check_auth`. The example is not in an audit's scope.
- Stellar docs, Authorization, "Contract Invoker": `require_auth` on the address of the direct calling contract is authorised, so a target's `#[only_admin]` passes when the timelock calls it.
- Compound `Timelock.sol`: `MINIMUM_DELAY = 2 days`, `MAXIMUM_DELAY = 30 days`, `GRACE_PERIOD = 14 days` after which a queued transaction is stale. OpenZeppelin's Stellar module has no stale rule: a ready operation stays executable until it runs or is cancelled.
- OpenZeppelin uses `DAY_IN_LEDGERS = 17280` (five-second ledgers); ledger close times vary, so a delay in ledgers is close to, not exactly, the same time.

## References read

| Source                                                         | What we adopt                                                                                    | What we change and why                                                                                                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenZeppelin `stellar-governance` timelock module at `c7e9cc8` | Scheduling, execution, cancellation, operation ids and events, unchanged.                        | Nothing.                                                                                                                                                                      |
| OpenZeppelin `examples/timelock-controller`                    | The controller: roles, self-administration through `__check_auth`, open or role-bound execution. | Bounds on the delay; a stale rule; the guardian as a canceller that cannot propose. Ours is a new contract built on the module, so it is reviewed and tested as our own code. |
| Compound `Timelock.sol`                                        | Two-day minimum on Mainnet, thirty-day maximum, fourteen-day grace period.                       | Counted in ledgers. The floor is a deployment value with a hard upper bound, not a constant, so Testnet can show the flow (decision 4).                                       |
| PRD section 13                                                 | Admin only through the timelock; guardian cancels; oracle sanity band.                           | Nothing.                                                                                                                                                                      |

## Options

1. **Hybrid admin calls directly (today).** Rejected: F-4 stays open.
2. **OpenZeppelin's example controller deployed unchanged.** No stale rule and no delay bounds, and the guardian could only cancel by also being a proposer.
3. **A Usance timelock contract on OpenZeppelin's audited module, with the example's structure plus the bounds and roles below.** Chosen.
4. **Delays written into each Usance contract.** Every contract would carry its own queue; more code in the money paths and no single place to watch.

## Decision

1. **`contracts/timelock`.** Built on `stellar-governance::timelock`, structured like OpenZeppelin's controller:
   - Its own admin, so its delay and roles change only through itself.
   - Roles: proposers (schedule; also cancel their own), cancellers (cancel only), no executor role, so anyone may carry out a ready operation.
   - Delay bounds: never above 30 days (`518,400` ledgers); never below the floor fixed in its constructor.
   - Stale rule: an operation that has been ready for more than 14 days (`241,920` ledgers) cannot run; it must be scheduled again.
2. **Who holds what.**
   - Proposers: the hybrid admin account, and a second hybrid account kept offline as a backup. If the admin's keys are lost, the backup proposes new roles, which wait out the delay like anything else.
   - Canceller: the hybrid guardian account. It can stop any queued change but cannot propose one.
   - The timelock is the admin of the auction, the locker and the oracle guard, set in their constructors. Every admin-only function above, and every role change on them, goes through it, including granting the guardian role to a new account if the guardian's keys are lost.
   - The guardian's own functions stay immediate.
3. **Oracle sanity band.** When a token already has sources and they still give a price, `set_sources` refuses a new configuration whose price differs from that price by more than 10%. This bound is Usance's choice, not taken from a source: wide enough for a normal day's move in the assets we list, narrow enough that a planted feed cannot move collateral far in one step. If the old sources give no price, which is often why they are being replaced, only the delay and the guardian stand guard, and the event says so. Decimals are already checked against each feed.
4. **Delays.** Mainnet: two days (`34,560` ledgers). Testnet: ten minutes (`120` ledgers), so the full flow can be shown, stated wherever the Testnet deployment is described. The constructor refuses a floor above the 30-day maximum.
5. **Deployment.** The deploy script creates the timelock first, passes it as admin to the auction, locker and guard, and schedules `set_locker` and the first `set_sources` through it, then executes them once ready.
6. **Tests, red then green.** Each with real signatures where an account signs:
   - an admin call made directly is refused once the timelock is the admin;
   - a scheduled call fails before its ready ledger, succeeds after it, and fails a second time;
   - the guardian cancels a queued change, which then can never run;
   - the guardian cannot schedule; a stranger cannot schedule or cancel;
   - an operation ready for more than 14 days is refused;
   - a delay below the floor or above 30 days is refused, and a change to the delay itself must wait out the delay;
   - the backup proposer restores a lost admin;
   - `set_sources` with a price 10% away from the current one is refused; at the edge it passes; with dead old sources it passes and says so;
   - exits (reveal, settle, refund, repay, add collateral, redeem) keep working while an operation is queued.

## Consequences

- F-4 is closed: a planted price source needs two days in public, can be cancelled by separate keys, and cannot move the price more than 10% while the old feed works.
- The admin can no longer react quickly. Emergencies are the guardian's: pause, cancel an auction, stop sales, stop a token's price.
- An auction must be proposed at least two days before it is created on Mainnet, which also gives users notice.
- Two more accounts to keep: the backup proposer offline, and the timelock itself.
- The timelock is new code: not audited, though its core is OpenZeppelin's audited module.

## Open items

- How the backup proposer's keys are kept for Mainnet.
- The deployment script change and the Testnet proof are recorded here when done.

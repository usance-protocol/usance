# ADR: Who pays to keep the contracts alive

- Status: Accepted
- Date: 2026-12-21
- Decided by: Signor1, 21 Dec 2026

## In plain words

Data on Stellar is rented. Each contract's code and shared data must be paid for to stay live, and today Usance makes whoever calls at the wrong moment pay for a month of it at once. On Testnet that came to 237 and 368 XLM for two ordinary calls. With this change, Usance pays its own rent from an operator account on a schedule, the contracts only ever add one day to shared data when someone calls, and a lender or borrower pays only for their own small records.

## Context

- `ADR-2026-12-21-timelock.md`, found while deploying: the first call into a new contract paid rent to extend its instance and Wasm from the 7-day Testnet minimum to 150 days: 236.9 XLM (`schedule`) and 367.9 XLM (`set_sources`).
- Every Usance contract extends its instance, and so its code, from below 120 days to 150 days on many calls (auction `create_auction` and every commit; locker `open_series`; guard `set_sources` and `set_paused`; rate feed `record`; claim token `mint`; timelock `schedule` and `execute`), and extends every persistent entry it touches by the same rule.
- OpenZeppelin's modules extend only their own entries: roles 89 → 90 days, balances 29 → 30 days, timelock operations 29 → 30 days. None extends an instance.

Read and measured on 21 Dec 2026:

- Stellar docs, Persisting data, best practices: "Owners of owned contracts should subsidize shared state TTL extension fees by manually submitting extend operations", for example a monthly job; autonomous contracts should extend what an invocation touches.
- Stellar docs, Storage strategies: with bump-on-access "the fee-paying account pays the extension rent"; `instance().extend_ttl()` "applies the same policy to the separate contract code entry"; anyone may submit `ExtendFootprintTTLOp`, so expiry is never a security boundary.
- Stellar docs, State archival (CAP-66, Protocol 23): an archived instance or persistent entry is restored automatically by the next transaction whose simulation includes it, "normal rent and fees still apply", and it comes back at the minimum TTL. Letting the contracts archive moves the cost to the next user; it does not remove it.
- Network settings, read live with `stellar network settings`: minimum persistent TTL 2,073,600 ledgers (120 days) on Mainnet and 120,960 (7 days) on Testnet; maximum TTL 3,110,400 (180 days) on both.
- Rent, measured by simulating `ExtendFootprintTTLOp` on contract code: Mainnet about 0.0134 XLM per KB per day (Blend's backstop, 30,772 bytes, 149.3 days for 59.92 XLM); Testnet about 0.0715 XLM per KB per day (our timelock, 27,277 bytes, 30 days for 57.20 XLM).
- Blend v2 (`pool/src/storage.rs`, `backstop/src/storage.rs`): instance 30 → 31 days, shared entries 45 → 46 days, user entries 100 → 120 days. Its Mainnet backstop code had 30.7 days left, as that rule predicts.
- Usance's deployed code: 242,893 bytes in nine Wasm (the multisig account code is shared by three accounts; the claim token code by every series). At the Mainnet rate that is about 3.2 XLM a day, about 95 XLM a month.

## References read

| Source                                                      | What we adopt                                                                              | What we change and why                                                                                    |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Stellar docs: Persisting data, Storage strategies, Archival | The owner pays for shared state with `ExtendFootprintTTLOp`; bump-on-access as a backstop. | Nothing.                                                                                                  |
| Blend v2 storage constants                                  | Instance 30 → 31, shared 45 → 46, user 100 → 120 days.                                     | Nothing: a production lending protocol's values, and each extension then adds at most one or twenty days. |
| OpenZeppelin modules                                        | Their own extensions, unchanged.                                                           | Nothing.                                                                                                  |

## Options

1. **Keep 120 → 150 days on access.** Rejected: a user pays up to a month of code rent at once, and on Testnet the first caller paid up to 143 days.
2. **Bump on access only, with Blend's values.** Each call adds at most a day; a call that does is paid by its user, about 0.74 XLM a day for the auction's code on Mainnet, and data nobody touches still archives.
3. **The operator pays on a schedule, with Blend's values as a backstop.** Chosen.
4. **No extension in the contracts.** If the operator ever stops, everything archives and the next users pay to restore it.

## Decision

1. **Three classes, one rule each, in every Usance contract.**
   - Instance and code: on access, extend to 31 days when below 30 days.
   - Shared records (auctions, results, order-tree nodes, series, sales, reserves, recorded collateral, token roles, price records, rate-feed windows, recorded-auction markers, timelock proposers): extend to 46 days when below 45 days.
   - A user's own records (orders, obligations, held payments): extend to 120 days when below 100 days.
   - OpenZeppelin's own extensions stay as they are.
2. **The operator keeps everything shared alive.** A job in the keeper service reads the TTL of every Usance instance, code entry and live shared record, and extends with `ExtendFootprintTTLOp` whatever has fewer than 60 days left to 120 days. Since 60 days is above every backstop threshold, users pay nothing for shared state while the job runs. It warns when the operator account cannot cover 30 more days. Until the keeper exists, the deploy script does this once after deploying.
3. **Deployment pays its own way.** `scripts/testnet/deploy.sh` extends every instance and code entry it created to 120 days before handing over, so the first user pays no catch-up rent.
4. **Tests, red then green.**
   - After any user call, no instance or code entry is extended past 31 days, and no shared record past 46 days.
   - A user's own records reach 120 days.
   - A record left alone past its TTL is still read correctly once restored (the restore path itself is the network's, so it is shown on Testnet, not in a unit test).
5. **On Testnet**, the deploy script's extension and one keeper-style extension run are recorded with their costs, and an ordinary call afterwards is shown to pay no instance rent.

## Consequences

- Mainnet running cost for code and instances: about 95 XLM a month at the 21 Dec 2026 rate, more as contracts are added. Rent moves with the network's state size, so the keeper measures instead of assuming.
- A user pays rent only for their own records. On Mainnet a new record of about 300 bytes is charged the network's 120-day minimum when it is written, about 0.48 XLM at the 21 Dec 2026 rate, whatever this policy says; each later extension adds at most 20 days, about 0.08 XLM.
- If the operator stops, nothing breaks at once: the backstop keeps used contracts alive a day at a time at their users' cost, and anything unused archives and is restored on its next use.

## Built (21 Dec 2026)

- `usance_interfaces::ttl` holds the three rules; every Usance contract's storage uses it. The auction test `rent.rs` runs a whole loan and checks every entry the auction and locker own: instance at most 31 days, shared records at most 46, the users' own records exactly 120. It failed first on the old rule ("Auction at 150 days") and fails again if an obligation is filed as shared or a shared record as a user's.
- `scripts/testnet/deploy.sh` extends every instance and code entry it deployed to 2,073,600 ledgers ahead before the first call. It does so in four steps of 30 days: one step of 113 days on the 55 KB auction code would have cost 556.5 XLM, above the 429.5 XLM a single transaction's fee can carry.

## On Testnet (21 Dec 2026)

Deployed with `scripts/testnet/deploy.sh`; the contract IDs are in the README. Extending every instance and code entry 120 days ahead cost the operator 1,068.4 XLM at Testnet's rent; on Mainnet new entries already start at 120 days. Afterwards every code entry had 119 days left, and the calls that had paid the catch-up rent in the timelock deployment paid only for the records they create:

| Call                               | Timelock deployment | Now (fee, stroops)   | Transaction                                                                                                                    |
| ---------------------------------- | ------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| First `schedule` into the timelock | 236.9 XLM           | 4,815,640 (0.48 XLM) | [`ef6bd1124eb6…`](https://stellar.expert/explorer/testnet/tx/ef6bd1124eb6f3d30bf98fc194ea87edb2df3a4092d341978452c8ce922a998f) |
| First `set_sources` into the guard | 367.9 XLM           | 6,133,188 (0.61 XLM) | [`1a556d988c91…`](https://stellar.expert/explorer/testnet/tx/1a556d988c91d3eca22c2ea248494012e72656993096e82829d595918fb5a4cc) |
| Guardian pause                     | 0.36 XLM            | 2,037,098 (0.20 XLM) | [`7f9c4129c53b…`](https://stellar.expert/explorer/testnet/tx/7f9c4129c53b497238c077a1d67dc44ad5ea83df0f320057093ea867bb45b4ae) |

All ten governance transactions of the deployment are `SUCCESS`, and every Usance contract matches the reviewed build by Wasm hash.

## Open items

- Funding the operator account on Mainnet.
- The keeper job itself is built in the keeper's own record; this record fixes what it must do.

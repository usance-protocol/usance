# ADR: Daily auctions for short terms

- Status: Accepted
- Date: 2026-12-24
- Decided by: Signor1, 2026-12-25

## In plain words

Today a borrower who needs cash may wait up to a week for the next auction. With this change the 7-day term runs an auction every day: bidding is open for 20 hours and reveals take the next 4. Cash is then never more than a day away. Longer terms stay weekly. A calendar can already repeat at any interval, but it is capped at 26 auctions, which is only 26 days when daily. The cap becomes a length of time instead, half a year, so governance approves a calendar twice a year rather than every month.

## Context

- Gap 3 in `docs/research/2026-12-24-market-gaps-study.md`.
- `ADR-2026-12-22-auction-calendar.md` (Accepted): calendars of times only, opened by anyone, capped at `MAX_SLOTS = 26` so that a calendar lapses unless governance renews it. `add_schedule` in `contracts/auction/src/contract.rs` enforces `1 ≤ slots ≤ 26`, `every > 0` and `open_ahead ≤ every`.
- Real repo is daily or faster (the New York Fed's operations, from search results, not yet confirmed; the Ascend and M1X repo on Stellar rolled hourly in October 2026).
- Daily auctions split lenders across more auctions. The lend vault's standing offers (`ADR-2026-12-24-lend-vault.md`) take part in every slot without the lender acting, which is what makes daily auctions workable.

## References read

| Source (at commit)                                                                  | What we adopt                                                           | What we change and why                                         |
| ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| `contracts/auction/src/contract.rs` `add_schedule`, `open_scheduled`, `slot_window` | Calendars, slot windows, one opening per slot, missed slots skipped.    | The cap: a horizon in seconds instead of a slot count.         |
| Notional v3 `InitializeMarketsAction.sol` `initializeMarkets` (`ae20d99`)           | Markets open on a fixed time grid from governance's current parameters. | Notional's grid is quarterly; a 7-day repo needs a daily grid. |
| Pendle `PendleMarketFactoryV7Upg.sol` `createNewMarket` (`82e69f0`)                 | Creation only on the owner's grid, once per expiry.                     | Nothing.                                                       |

## Options

1. **Keep weekly for every term.** Up to seven days' wait; no change.
2. **Daily calendars under today's cap.** Governance must renew every 26 days through the timelock: constant work, and a lapse stops the market.
3. **Continuous order book.** Instant fills, but no single public rate per auction and no sealed bids; that is a different protocol (Midnight). Rejected.
4. **Daily for the 7-day term, weekly for 28 and 91 days, with the cap as a horizon.** Chosen.

## Decision

1. Replace `MAX_SLOTS` with `MAX_HORIZON = 183 days`: a calendar is refused unless `(slots − 1) × every + (reveal_end − commit_start) ≤ MAX_HORIZON`, and `slots ≤ 183`.
2. Starting calendars for Testnet: 7-day term every 86,400 s with a 72,000 s commit and 14,400 s reveal; 28 and 91 days weekly as today. `open_ahead` 3,600 s.
3. The keeper opens each slot as it does today; health warns 14 days before a calendar's last slot.

## Consequences

- About seven times as many 7-day auctions: more orders, ticks and rent. The keeper's rent budget and the indexer's load are measured on Testnet before any live-network calendar is set.
- The rate feed gets a daily 7-day print, which makes the term rate more useful.
- Tests: the horizon boundary to the second, 183 and 184 daily slots, a weekly calendar of 26 slots still accepted, overlap of two daily auctions of one market (allowed, separate auctions), then one Testnet week of daily auctions opened by the keeper.

## Open items

- The New York Fed operation times, confirmed on the Fed's own page.
- Live-network calendars, after Testnet load is measured.

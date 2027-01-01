# ADR: A schedule page on the Desk

- Status: Accepted
- Date: 2027-01-01
- Decided by: Signor1, 2027-01-01

## In plain words

The Desk shows only the auctions taking orders right now, so anyone who arrives when none are open sees an empty list and no way to know when the next one starts. A new Schedule page will show every market's calendar: what is open now, what opens next and when, each auction's phases (orders, reveal, cleared) in your own time zone and in UTC, and, with a wallet connected, your own maturity and repayment dates. Any date can be added to a personal calendar. It is built from the Desk's own components, with no new package.

## Context

- Each market runs on a calendar held by the auction contract: a first window (`commit_start`, `commit_end`, `reveal_end`), a repeat period (`every`), how early a slot may be opened (`open_ahead`) and a number of slots. On Testnet the 7-day markets repeat every day and the 28- and 91-day markets every 7 days, all with orders from 18:00 UTC to 14:00 UTC the next day and reveals until 18:00 UTC.
- The API already serves every calendar at `GET /v1/calendars` (schema `calendar` in `packages/api-schema`), including which slots have opened and their auction ids.
- The only hint on the Desk today is the empty state in `AuctionsToEnter.tsx`: "Auctions open on each market's calendar; check back soon." A tester who arrives between openings cannot tell when the 28- and 91-day auctions open.
- PRD: the market calendar and the Desk's market views (`docs/prd/repo-auction-market.md`).

## References read

| Source (file and function, or document section)                                                                   | What we adopt                                                                                                                                          | What we change and why                                                                                       |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `contracts/auction/src/contract.rs`, `slot_window`                                                                | A slot's window is the first window shifted by `every × slot`, with checked arithmetic                                                                 | Ported to a pure TypeScript function for display only; amounts of time are whole seconds, as in the contract |
| `contracts/auction/src/contract.rs`, `open_scheduled`                                                             | A slot can be opened only from `commit_start − open_ahead` until `commit_start`; after that it is missed (`SlotMissed`); a paused market opens nothing | Shown as states: planned, opening soon, open, missed, paused                                                 |
| `contracts/auction/src/contract.rs`, `maturity`, `window_end`                                                     | Maturity is `reveal_end + term_days × 86,400`; the repayment window ends `repurchase_window` after it                                                  | Used to show each auction's maturity and repayment deadline                                                  |
| `packages/api-schema/src/index.ts`, `calendar`, `market`                                                          | The calendar and market shapes the API already returns                                                                                                 | Nothing                                                                                                      |
| `apps/web/src/features/desk/DeskShell.tsx`, `AuctionsToEnter.tsx`, `useClock.ts`, `features/market/Countdown.tsx` | The Desk's navigation, clock and countdown                                                                                                             | The empty state links to the new page                                                                        |
| RFC 5545 (iCalendar), sections 3.4 to 3.6                                                                         | `VCALENDAR` and `VEVENT` with `DTSTART`, `DTEND`, `UID`, `SUMMARY`, in UTC                                                                             | Generated as text in the browser; no library                                                                 |

## Options

1. **A calendar library** (FullCalendar, Schedule-X or react-big-calendar): month and week grids with event blocks. Built for meetings. A month of identical daily blocks shows a lot and explains little; it cannot show an auction's three phases or the maturity weeks later without custom work, and it adds a dependency with its own styling to override.
2. **A custom Schedule page from the Desk's components**: a "now and next" bar, a 7-day timeline of order and reveal windows per market, market cards with the next openings, your own dates, a short explainer and calendar files. No dependency; the date math is the contract's, and the browser's `Intl` formats time zones.
3. **A text line on the Lend and Borrow pages** ("28- and 91-day auctions open every Friday at 18:00 UTC"). Cheap, but it goes stale if a calendar changes, and shows nothing about phases or personal dates.

## Decision

Option 2, at `/desk/schedule`, listed under Market in the Desk's navigation as "Schedule".

- **Data.** `GET /v1/calendars`, `GET /v1/markets` (paused flags) and the auctions already read by the Desk, through the Desk's existing data layer and TanStack Query hooks. Components never call `fetch`.
- **Slot math.** A pure module, `features/desk/schedule/slots.ts`, reproduces `slot_window`, the opening rule and `maturity`. It returns each slot's window, its state (planned, opening soon, open for orders, revealing, cleared or failed once an auction exists, missed, paused) and the auction id when the slot has opened. A slot counts as open only when the API lists its auction; before that it is "planned", never promised.
- **Sections.**
  1. Now and next: auctions taking orders with live countdowns, then the next opening of each market.
  2. This week: one row per market (collateral × term) with each slot's order and reveal windows as bands on a 7-day strip and a line for now. The same facts are in a table for screen readers and small screens.
  3. Markets: for each, its cadence in words ("An auction every Friday at 18:00 UTC"), the next three openings and an Enter button when one is open.
  4. Your dates, with a wallet connected: maturity and repayment deadline of each loan, and when claims become redeemable, read from the account data the Desk already loads.
  5. How an auction runs: orders, reveal, clearing, maturity and the 24-hour repayment window, linking to the docs.
- **Time.** Every time in the viewer's time zone with UTC beside it, from `Intl.DateTimeFormat`; countdowns use the existing clock hook.
- **Add to calendar.** A button on each slot and personal date downloads an `.ics` file (RFC 5545, UTC times) built in the browser.
- **Links.** The empty state on Lend and Borrow links to the Schedule; the Testnet guide and the docs say when each term opens.

## Consequences

- No new package. The slot math duplicates the contract's for display; if a calendar's rules change in the contract, the module and its tests change with it.
- The page can only show what the calendars say. A slot shown as planned can still be missed (no one opens it in its hour) or skipped while a market is paused; both show as such once the time passes.
- Tests, first:
  - slot windows and states against the calendars on Testnet (auction 2, the first 28-day slot, opened for orders from 18:00 UTC on 25 Dec 2026; the next slot from 18:00 UTC on 1 Jan 2027), including the opening hour, a missed slot, a paused market and the last slot;
  - maturity and repayment deadline against a cleared auction (auction 19);
  - the `.ics` text: line endings, UTC format, one `VEVENT` per date, escaped text;
  - the page's loading, empty (no calendars), error and connected and disconnected states.
- Reviewed at 390 px and desktop, light and dark, with a keyboard, like every Desk page.
- Docs: the Testnet guide, the docs' Get started page and the README's Desk line mention the Schedule.

## Open items

- Whether the two 1-day tUSDM1 test calendars appear on the Schedule: each has two slots; one opened both, the other opened neither. The page will show calendars with no slots left under a collapsed "Ended" group rather than hide them.
- Time-zone names for users whose browser does not report one: the page falls back to UTC only.

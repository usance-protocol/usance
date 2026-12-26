# ADR: Guest data pages read from the contracts until the API is hosted

- Status: Accepted
- Date: 2026-12-26
- Decided by: Signor1, 2026-12-26, with decision 4 changed to show the buttons with a notice

## In plain words

Three public pages show the market's record to anyone, with no wallet: every auction (`/auctions`, and one page per auction), the rate each loan length clears at (`/rates`, and one page per length), and collateral sales (`/liquidations`). The approved plan said these pages would read their history from our API, but the API is built and not running anywhere yet. This record decides that, until the API is hosted, the pages read the Usance contracts on Stellar Testnet directly, as the home page and `/live` already do. They show only what the contracts still hold, and they say plainly what has to wait for the API: the list of orders in each auction and sales that have already ended.

## Context

- [ADR-2026-12-23-web-app](ADR-2026-12-23-web-app.md) decision 2 approved the guest pages. [`docs/web-metadata.md`](../web-metadata.md) section 3 lists `/auctions`, `/auctions/[id]`, `/rates`, `/rates/[termDays]` and `/liquidations`, with their titles and structured data. Decision 3 says server components read history from the API (`/v1`) and live state from Stellar RPC.
- The API and the indexer are built ([ADR-2026-12-22-api](ADR-2026-12-22-api.md), [ADR-2026-12-21-indexer](ADR-2026-12-21-indexer.md)) but not hosted. They will run on the OVH server in Docker when the maintainer says so. `/live` lists both as "built".
- The home page already reads the auction contract and the rate feed directly (`features/market/chain.ts`): it finds the number of auctions by a doubling search on `auction(id)`, then reads the newest 240.
- What Testnet holds on 26 Dec 2026, read with the SDK: 16 auctions. 12 are open for orders (7, 28 and 91 days for each of the four collaterals, orders close on 26 Dec 2026 at 14:00 UTC). Two cleared (1-day lifecycle runs, at 4.25% and 4.00%), two failed. No collateral sale has ever started.
- What the contracts can answer and what they cannot:
  - `auction(id)`, `phase(id)`, `result(id)`, `revealed_total(id, side)`: every auction's terms, its window, its phase now, the amount revealed on each side and the clearing result.
  - `locker.series(id)`: a cleared auction's loan totals (lent, debt still owed, cash held for lenders, claims, sales started, sales open). Its `recovered_cash` is fixed only when every debt is resolved, so it is not a running total of sales and the pages do not show it.
  - `locker.sale(series, sale)` and `sale_price(series, sale)`: an open sale and its price now. A sale that ends is removed from storage (`contracts/locker/src/storage.rs`), so ended sales are only in the event history.
  - `rate_feed.term_rate(term)`: the published term rate, or `ThinWindow` when too few auctions have cleared.
  - Orders are stored under keys a reader cannot list. Listing them needs the event history, and Stellar RPC keeps events for about 7 days. That is the indexer's job.

## References read

| Source                                                                                                                                 | What we adopt                                                                                                                  | What we change and why                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `apps/web/src/features/market/chain.ts` (`auctionCount`, `readAuction`, `cleared`, `termRate`)                                         | The doubling search, the newest-first scan with a cap, refusals read through `lib/rpc.ts`.                                     | The scan moves to a shared server module so the market and the new pages read auctions one way.      |
| `apps/web/src/features/live/getReadings.ts` and `features/market/getMarket.ts`                                                         | `"use cache"` with `cacheLife("minutes")`, `await connection()` for request-time reads, an error state that names the failure. | Nothing.                                                                                             |
| `contracts/interfaces/src/auction.rs` (`Phase`, `ClearingResult`), `contracts/locker/src/contract.rs` (`sale`, `sale_price`, `series`) | The fields shown on each page and their meaning.                                                                               | Nothing.                                                                                             |
| `services/api/src/domain/schemas.ts`                                                                                                   | The shapes the pages will read once the API is hosted, so the page components do not change then.                              | The page types are our own, mapped on the server from either source.                                 |
| `docs/web-metadata.md` sections 3 and 4                                                                                                | Titles, indexing, `BreadcrumbList`, `Dataset` for rates, sitemap entries for every auction and tenor.                          | Per-page social images (section 2) wait for the API, because they are revalidated by indexer events. |

## Options

1. **Wait for the API.** Nothing to build twice, but the pages do not exist until the server is set up.
2. **Build against the API now and show "unavailable" until it is hosted.** The pages would be empty in production, and nothing could be checked against real data.
3. **Read the contracts now, through one server module, and swap in the API for history later.** The pages work today on real Testnet data. The page components take our own types, so the later swap changes only the server module. Chosen.

## Decision (proposed)

1. **Routes**, server-rendered, read per request and cached for a minute:
   - `/auctions`: open auctions first (market, loan length, phase, time left), then every past auction newest first with its outcome, rate and matched amount. Up to 240 newest, with a line saying so when there are more.
   - `/auctions/[id]`: the market and loan length, the timeline (orders open, orders close, reveals close, the loan's end date once cleared), the phase now, the market terms (margins, bond, fee, minimum order, rate cap), the amount revealed on each side once reveals start, the result, and the loan totals once cleared. An id with no auction is a 404. The order list is replaced by one line saying it comes with the history service.
   - `/rates`: for 7, 28 and 91 days, the published term rate (or "not enough auctions yet"), and each cleared auction's rate and matched amount.
   - `/rates/[termDays]`: one loan length's history as a table and a step chart, with a `Dataset` that links its own CSV and JSON (`/rates/[termDays]/data.csv` and `/data.json`). A length that is not listed is a 404.
   - `/liquidations`: whether sales are open (the sale breaker), every open sale (series, borrower, lot, price now, debt to cover, start time), and per series the sales started and the sales open. Ended sales are replaced by one line saying they come with the history service.
2. **Data:** one server-only module reads the contracts through `packages/sdk` and maps the answers to page types. Reads run a few at a time, retry when the RPC is busy, and fail loudly with the contract's refusal named. Each page has a loading state and an error state; an empty record (no sales, no cleared auction at a length) is a real, explained state, never filler.
3. **Auctions at lengths that are not listed** (the 1-day lifecycle runs) appear on `/auctions` with their real length. They never count towards a term rate.
4. **Action buttons with an honest notice.** An open auction shows "Lend on the Desk" and "Borrow on the Desk", and an open sale shows "Buy on the Desk". The Desk cannot place orders or buy collateral yet, so pressing one shows a toast saying the order screen is being built and linking to the Testnet guide; nothing pretends to act. When the Desk order screens ship, the same buttons open them. The toast is `sonner` 2.0.8, exact (MIT, no dependencies), styled with our tokens and radius 0, announced to screen readers; a hand-built live region was the alternative, but stacking, timing, swipe-to-close and focus handling are already solved and tested there.
5. **Navigation:** Protocol gains Auctions, Rates and Liquidations; the sitemap lists the three pages, every auction and every listed length; robots stay as they are.
6. **Structure:** one feature, `features/record`, holds the reads (`server.ts`), the types and the components; the pages compose it. The auction scan in `features/market/chain.ts` moves to a shared server module that both use, and its old copy is deleted.

## Consequences

- **One new dependency,** `sonner`, used first by these buttons and later by the Desk for transaction results.
- **Cost:** each uncached view of `/auctions` makes about 3 RPC reads per auction. With the one-minute cache and 16 auctions this is small; at hundreds of auctions it is the reason to host the API.
- **What waits for the API:** each auction's orders and transaction hashes, ended sales, `/accounts/[address]`, and per-page social images. Each page says what is missing in one plain line.
- **Tests:** the mapping from contract answers to page types (phase, outcome, a cleared result, a sale's price) on recorded values; the 404 rules; the CSV and JSON match the page's records; then each page in a browser at 390 and 1440 px, light and dark, with a keyboard, and the empty and error states forced.
- **Docs:** `docs/web-design-spec.md`, `docs/web-metadata.md` (social images deferred) and the README web row are updated in the same change.

## Open items

- When the API is hosted, a short record replaces the history scan with `/v1/auctions`, `/v1/rates/{termDays}` and `/v1/sales`, and adds the order list, ended sales and `/accounts/[address]`.

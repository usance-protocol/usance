# ADR: The site reads history from the API, with TanStack Query in the browser

- Status: Accepted
- Date: 2026-12-26
- Decided by: Signor1, 2026-12-26

## In plain words

The auction, rate and liquidation pages read the contracts directly today, so they cannot show the orders in an auction or sales that have ended. The history API now runs at `https://148.113.179.65`. This record moves the pages' history onto the API, adds each auction's orders, ended sales and the account page, and keeps the open parts of each page fresh in the browser without a reload. Values that change by the second (an auction's phase, a sale's price now) still come from the chain, as the web-app decision always said.

## Context

- [ADR-2026-12-23-web-app](ADR-2026-12-23-web-app.md) decision 3: server components read the API for history and RPC for live state; the browser polls with TanStack Query (`@tanstack/react-query` 5.108.9 in its list). [ADR-2026-12-26-guest-data-pages](ADR-2026-12-26-guest-data-pages.md) read the contracts until the API was hosted; [ADR-2026-12-26-ovh-hosting](ADR-2026-12-26-ovh-hosting.md) hosted it.
- The API (`services/api`) serves `/v1/auctions`, `/v1/auctions/{id}` (config, result, orders, transactions), `/v1/rates/{termDays}`, `/v1/sales` (open first, with surplus or shortfall once ended), `/v1/series/{id}`, `/v1/accounts/{address}` and `/v1/status`, as Zod schemas, lists capped at 100 with keyset cursors. CORS allows only configured origins.
- What the API does not hold: the published term rate, the sale breaker, a sale's price at this moment. The contract's `phase_of` is a pure function of the status and the three window times.
- The home page's market section scans up to 240 auctions over RPC on each uncached view (`features/market/chain.ts`).

## References read

| Source                                                                                                                                                 | What we adopt                                                                           | What we change and why                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `services/api/src/domain/schemas.ts`, `adapters/http.ts`                                                                                               | Every response shape and route                                                          | The schemas move to a shared package so the API and the site cannot drift |
| `contracts/auction/src/contract.rs` `phase_of`                                                                                                         | The phase rule, mirrored exactly in TypeScript and tested against the contract's cases  | Nothing                                                                   |
| TanStack Query v5 docs (Context7, `/tanstack/query`): Advanced Server Rendering, `HydrationBoundary`, `refetchInterval`, `refetchIntervalInBackground` | Prefetch on the server, hydrate, poll only where data moves; no polling in a hidden tab | Nothing                                                                   |
| Next.js 16 bundled docs, Cache Components                                                                                                              | Request-time reads behind `connection()` inside `<Suspense>`                            | Nothing                                                                   |

## Options

1. **Server only, no client polling.** Simple, but countdowns end on stale phases and an open sale's price is frozen until reload.
2. **Browser calls a Next route that forwards to the API.** One origin, but every visitor shares Vercel's address, so the API's per-address rate limit would throttle everyone together.
3. **Server prefetches from the API; the browser polls the API directly for the parts that move.** Chosen. Each visitor is rate-limited on their own address; the first paint is complete without JavaScript.

## Decision

1. **Shared schemas.** `services/api/src/domain/schemas.ts` moves to a new workspace package, `@usance/api-schema`; the API and the site both import it, and the old file goes.
2. **One server client** in the site validates every API answer with those schemas and maps it to page types. `USANCE_API_URL` (server) and `NEXT_PUBLIC_USANCE_API_URL` (browser) are new, required settings.
3. **What reads what:**
   - API: the auction list and each auction (orders, transactions, result), rate history per length, open and ended sales, loan totals, accounts, and the history behind the home page's market section. The 240-auction RPC scan and its shared module are deleted.
   - Chain: the published term rate and its rule, the sale breaker, each open sale's price now, the markets' calendars and terms.
   - Computed: each auction's phase, from the API's status and times with the contract's rule.
4. **TanStack Query** (`@tanstack/react-query` 5.108.9, exact): server components prefetch and hydrate; open auctions refetch every 30 s and open sales every 15 s, never in a hidden tab; past history does not poll.
5. **New on the pages:** each auction's orders (owner, side, amount, status, the rate once revealed, the fill) with transaction links; ended sales with who bought and the surplus or shortfall; `/accounts/[address]` (not indexed) with an account's orders, claims and loans. The "coming with the API" lines go.
6. **Freshness and failure:** each history section says the ledger it is current to (`/v1/status`). If the API cannot be reached, the history sections show their error state with a retry, and the chain-read parts still render. Nothing falls back to made-up or stale data.
7. **CORS:** the API allows the site's origin and `http://localhost:3000` for development. Vercel preview URLs are not allowed, so previews show the server-rendered page without polling.

## Amended at build, 2026-12-26

- One setting, `NEXT_PUBLIC_USANCE_API_URL`, serves both the server and the browser, and defaults to the hosted API, as `USANCE_RPC_URL` defaults to Stellar's public RPC.
- The API's sale records carry the borrower, the starter and the outcome, not the buyers, so ended sales show the surplus or shortfall without who bought.
- A sale's price now is computed in the browser from the API's sale and loan records with the contract's `price_at` and `stairstep_price` rules (tested on the contract's own values); the oracle guard always prices with 14 decimals, and a loan priced by another oracle shows no price.
- The request validators stay out of the browser: `@usance/api-schema` exports responses from its main entry and the address and query checks from `@usance/api-schema/requests`.

## Consequences

- One new dependency in the site, already in the approved stack; one new workspace package.
- **Tests:** the schemas reject a malformed answer; the phase rule matches the contract's for every status and boundary second; an auction's orders hide the rate until reveal; an unreachable API gives the error state while chain parts render; each page in a browser at 390 and 1440 px, light and dark.
- **Docs:** ADR-2026-12-26-guest-data-pages is superseded where it said the pages read the contracts; the design spec, metadata doc and README change in the same work.

## Open items

- Context7 serves the current TanStack Query docs and could not confirm they match 5.108.9; the helpers used (`dehydrate`, `HydrationBoundary`, the server `QueryClient` setup) are checked against the installed package before use.
- Per-page social images (auction, rate), deferred in `docs/web-metadata.md`, can now follow; they are not part of this record.

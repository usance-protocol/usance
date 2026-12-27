# Web metadata

What the Usance web app tells search engines, link previews, wallets and other apps, page by page. Read with [`design-system.md`](design-system.md). The framework is fixed by the web app ADR; field names below follow the Next.js App Router Metadata API (`metadata`, `generateMetadata`, `opengraph-image`, `robots.ts`, `sitemap.ts`, `manifest.ts`), checked against its documentation on 23 Dec 2026.

## 1. Site-wide

| Field                  | Value                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `metadataBase`         | `SITE_URL` from the environment; no domain is written in code                                                                                                    |
| `title.template`       | `%s · Usance`                                                                                                                                                    |
| `title.default`        | `Usance · Fixed-rate repo auctions on Stellar`                                                                                                                   |
| `description`          | `Borrow or lend USDC for a fixed term at a fixed rate, set by a sealed-bid auction where every matched borrower and lender gets the same rate. Stellar Testnet.` |
| `applicationName`      | `Usance`                                                                                                                                                         |
| `openGraph`            | `type: website`, `siteName: Usance`, `locale: en_GB`, the default image below                                                                                    |
| `twitter`              | `card: summary_large_image`                                                                                                                                      |
| `icons`                | `favicon.ico` (16, 32, 48), `icon.svg` (follows the system colour scheme), `apple-icon.png` 180                                                                  |
| `manifest`             | name `Usance`, `display: standalone`, `background_color: #ECEBE6`, `theme_color: #2A2D3A`, icons 192, 512 and maskable 512                                       |
| `themeColor`           | `#ECEBE6` for `(prefers-color-scheme: light)`, `#1F212B` for `(prefers-color-scheme: dark)`                                                                      |
| `alternates.canonical` | Every page sets its own path                                                                                                                                     |
| `robots`               | Index guest pages; `noindex` on account lookups and every wallet page                                                                                            |

Every description is one sentence under 160 characters, says what the page shows, and names Testnet while the app runs on Testnet. Titles are under 60 characters before the template.

## 2. Open Graph images

1200 by 630 PNG, with `alt`, `width` and `height` declared. Default: [`brand/social/og-default.png`](../brand/social/og-default.png). Pages with live figures draw their own image at request time (`opengraph-image.tsx` with `ImageResponse`), with Mona Sans loaded from the app's files:

| Page    | Image shows                                                                       |
| ------- | --------------------------------------------------------------------------------- |
| Auction | Market, tenor, phase; after clearing the rate in Figure XL and the matched volume |
| Rate    | Tenor, the latest term rate, its date, a step chart of the last 12 records        |
| Others  | The default image                                                                 |

For now the auction and rate pages use the default image; their own images are an open item of [ADR-2026-12-26-web-reads-history-api](adr/ADR-2026-12-26-web-reads-history-api.md).

Layout of every image: the page's theme ground (light or dark), lockup top left at 64 px margins, the figure or title in the lower half, and no Testnet tag on any image. Images are cached and revalidated when the indexer moves past a new event for that page.

## 3. Pages

| Route                                | Title                                              | Indexed | Structured data                                                                         |
| ------------------------------------ | -------------------------------------------------- | ------- | --------------------------------------------------------------------------------------- |
| `/`                                  | default                                            | yes     | `Organization`, `WebSite`, `FAQPage` for the questions on the page                      |
| `/how-it-works`                      | `How the auction works`                            | yes     | `BreadcrumbList`, `FAQPage`                                                             |
| `/institutions`                      | `Issuers and institutions`                         | yes     | `BreadcrumbList`, `FAQPage`                                                             |
| `/auctions`                          | `Auctions`                                         | yes     | `BreadcrumbList`                                                                        |
| `/auctions/[id]`                     | `<market> <tenor> auction <id>`                    | yes     | `BreadcrumbList`                                                                        |
| `/rates` and `/rates/[termDays]`     | `<tenor> term rate`                                | yes     | `Dataset` (each record: tenor, rate, volume, time) with a CSV and a JSON `distribution` |
| `/liquidations`                      | `Liquidations`                                     | yes     | `BreadcrumbList`                                                                        |
| `/live`                              | `What is live`                                     | yes     | `BreadcrumbList`                                                                        |
| `/security`                          | `Security`                                         | yes     | `BreadcrumbList`, `FAQPage`                                                             |
| `/brand`                             | `Brand kit`                                        | yes     | `BreadcrumbList`                                                                        |
| `/terms`, `/privacy`, `/legal/risks` | `Terms of Use`, `Privacy Notice`, `Risk Statement` | yes     | none                                                                                    |
| `/accounts/[address]`                | `Account <short address>`                          | no      | none                                                                                    |
| Wallet pages                         | `Portfolio`, `Position <id>`                       | no      | none                                                                                    |

No rating, review, price or offer markup: there is nothing honest to put in it.

## 4. `sitemap.xml` and `robots.txt`

- `sitemap.ts` lists the static guest pages, every auction and every tenor, with `lastModified` from the indexer's last event for that page.
- `robots.ts` allows `/`, disallows `/accounts/` and the wallet pages, and names the sitemap.

## 5. Token metadata

Every claim token is a SEP-41 contract made by the locker: on chain its `name` is `Usance claim, series <n>`, its `symbol` `USC<n>`, and its decimals those of the purchase asset. Wallets and explorers read it from three places, all built from the indexer, so they never disagree:

1. **`/.well-known/stellar.toml`** (SEP-1 2.7.0), served as `text/plain` with `Access-Control-Allow-Origin: *`. One `[[CURRENCIES]]` entry per series:

   ```toml
   [[CURRENCIES]]
   code = "USC12"
   contract = "C..."
   status = "test"
   display_decimals = 2
   name = "Usance claim 12"
   desc = "Claim on series 12: 90 days, repaid in USDC at maturity on 2027-03-24. Stellar Testnet."
   image = "https://<SITE_URL>/tokens/usc.png"
   ```

   `name` is limited to 20 characters by SEP-1, which is why it is shorter than on chain. `status` becomes `live` only on Mainnet.

2. **`/tokens.json`**, for apps: one object per series with `contract`, `code`, `name` (the on-chain one), `decimals`, `series`, `auction`, `tenorDays`, `maturity` (ISO 8601, UTC), `purchaseAsset`, `network`, `image`. Cached, `Access-Control-Allow-Origin: *`.
3. **The API**, `GET /v1/series/{id}`, already public.

The token image is [`brand/favicon/token-256.png`](../brand/favicon/token-256.png): the mark in Stone on a Graphite square, so it reads on light and dark wallet screens.

## 6. Checks

The web app's tests fetch every guest page and check: one `<title>` and one description within their limits, a canonical link, Open Graph and Twitter tags with image size and alt, JSON-LD that parses, no `noindex` on guest pages and `noindex` on the others; and that `stellar.toml` parses, carries the CORS header and lists every series the API lists.

## 7. Films

Both films are hosted on YouTube and embedded, never bundled.

| Film                                                | Where                                                                                          | How                                                                                                       |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| How Usance works (2:56), YouTube `YZh8cNmQJ3A`      | Home: "Watch the film" in the hero opens it in a dialog. How it works: first thing on the page | Plain-language; autoplay never                                                                            |
| Usance under the hood (5:46), YouTube `0-WVjHsLt0w` | Developers page, under the architecture. Docs site: the architecture overview page             | Chapter links jump to a time with `?start=` (for example the oracle guard at 3:28 from the Security page) |

- Embed from `www.youtube-nocookie.com` (YouTube's privacy-enhanced mode), behind a click-to-load poster: the page shows our thumbnail and a square play button, and loads the iframe only on click. No YouTube script runs before that.
- The iframe has a `title`, and the captions are on by default (`cc_load_policy=1`).
- `frame-src https://www.youtube-nocookie.com` in the content security policy; nothing else from YouTube is allowed.
- Each page that embeds a film adds `VideoObject` JSON-LD: `name`, `description`, `thumbnailUrl`, `uploadDate`, `duration` (ISO 8601), `embedUrl`.

# Design and brand study

Research for the Usance brand, logo and web app, done before any of them is designed. It records what the closest protocols, the newer ones, the Stellar ecosystem and the institutions Usance borrows its rules from actually ship, measured from their live pages, and turns that into UX principles, brand constraints and three brand directions for a maintainer to choose from.

Nothing here is decided. The chosen direction becomes a brand ADR, and the web app gets its own ADR after that.

## 1. Method

- **Sites (59 pages, 23 Dec 2026).** Fixed-rate and lending: Term Finance (site and app), Aave (site, app, reserve page), Morpho (site, app, a market page, the new fixed-rate app), Pendle (site, app, a market, Boros), Notional, Sky, Spark, Euler, Maple, Kamino, Fluid, Compound, Silo, Dolomite, Jupiter Lend, Drift. Stellar: stellar.org, Blend (site, app, a pool), Templar, Aquarius, Soroswap, LOBSTR, Etherfuse. Tokenized assets and dollars: Ondo, Centrifuge, Superstate, Securitize, Ethena, Usual, Resolv, Felix, Infinex, veranta (formerly Avantis). Trading interfaces: Uniswap, Hyperliquid. Institutions the PRD cites: TreasuryDirect auction pages, the New York Fed SOFR page. Brand references: Stripe, Mercury, Ramp, Column. Franklin Templeton's Benji site blocked automated access and is not covered.
- **Measurement.** A Playwright crawler loaded each page at 1440×900 and 390×844, took screenshots and measured the rendered DOM: fonts weighted by visible text, the type ramp, heading size, weight and tracking, colours weighted by area, button colours, corner radii, shadows, borders and the custom properties on the root (a proxy for a token system). Deeper flows were opened by hand: past Morpho's and Blend's consent gates, into Morpho, Aave, Pendle and Blend market pages, and into Term's auction and order-market pages.
- **Other sources.** The Inspo archive (24 sites matched to the brief), the design-taste skill's dated registry of devices that read as generated, the Google Fonts catalogue in the UI/UX skill, Term's documentation, Stellar Wallets Kit's documentation through Context7, and Merriam-Webster for the name.

## 2. What the category looks like

### Colour

The dominant accent of each site, by hue band:

| Band             | Sites  | Who                                                                                              |
| ---------------- | ------ | ------------------------------------------------------------------------------------------------ |
| Blue             | 15     | Term, Morpho (site, app, fixed), Pendle, Boros, Fluid, Aave app, Kamino, Stripe, Mercury, Column |
| Orange, coral    | 7      | Maple, Infinex, Soroswap, Blend, Centrifuge, Templar (gold), Felix                               |
| Cyan, deep teal  | 6      | Euler, Notional, LOBSTR, Resolv, TreasuryDirect, NY Fed                                          |
| Teal, mint       | 5      | Euler app, Hyperliquid app, Dolomite, Sky                                                        |
| Indigo, violet   | 5      | Spark, Usual, Drift, Aquarius                                                                    |
| Yellow           | 3      | Stellar, Etherfuse, Blend app                                                                    |
| Pink, magenta    | 2      | Uniswap                                                                                          |
| Green, lime, red | 1 each | Aave site, veranta, Silo                                                                         |
| Crimson, claret  | 0      |                                                                                                  |
| No accent        | 7      | Ethena, Hyperliquid site, Jupiter Lend, Ondo, Ramp, Securitize, Superstate                       |

Blue, cyan and violet together are half the category. The tokenized-asset issuers that sell to institutions (Ondo, Securitize, Superstate) carry no accent at all. Crimson and claret are unused.

### Type

- **Apps** run on Inter at 13 to 14 px with labels at 10 to 12 px: Term, Aave, Pendle, Morpho's app. Blend uses DM Sans.
- **Sites** use licensed grotesks: PP Mori (Term), FK Grotesk (Morpho), Basel (Uniswap), Söhne (Stripe, Superstate), Suisse (Ethena, Column), ABC Diatype (Hyperliquid), Aeonik (Kamino), Roobert (Spark), Lausanne (Ramp), Geist (Securitize). Inspo measured grotesk display faces on 88% of its matches.
- **Serifs** appear on five: Maple (Reckless), Hyperliquid (Teodor), Stellar (Lora), Ondo (Arizona) and the NY Fed (Georgia).

### Imagery and devices

Most heroes reach for the same pictures: a dark ground with a glow, a 3D render, space or a planet, mountains, light streaks or a coin (Pendle, Ethena, Fluid, Sky, Drift, Dolomite, veranta, Superstate, Mercury, Stellar's particle field). Phone mock-ups (Aave, Infinex), a rotating headline word (Pendle) and an italic serif accent word (Boros) recur. Every one of these is on the design-taste registry of devices that read as generated. Seven sites opened with a cookie banner over the hero.

The pages that stand apart do it with a subject of their own: Etherfuse runs a live ticker of sovereign bond yields (US Treasuries, Tesouro, gilts, CETES) under a pixelated archival portrait; Morpho draws its hero as fine line art over a grid with live totals; Felix uses a warm copper field; Modern Treasury (from Inspo) draws money rails as a diagram.

### Token systems

Measured root custom properties: Euler app 526, Morpho app 473 (paired light and dark), Column 407, Term app 417 (mostly icon-font variables), Aave app 340 (MUI), Uniswap 308. Pendle's site has 2 and Aquarius none. The mature apps ship light and dark from one token set.

## 3. The direct competitors are moving to order books

- **Term Finance**, the closest design (sealed-bid uniform-price auctions), showed "No auctions found" on its Auctions page. Its app now leads with Order Markets, a continuous limit-order market marked new, with a status strip (live, open orders, 7-day volume, best rates) and best-opportunity cards.
- **Morpho** launched fixed-rate markets in a separate app: fixed and variable in one table, a borrow rate shown as a range (for example 4.04% to 6.92%), a maturity filter, a multi-market limit order, a peer-to-peer tab and a positions dock along the bottom.
- **Pendle Boros** sells a fixed APR from an order book, with a task-first start ("What do you want to do today?") and two intent cards.

Usance keeps the sealed-bid uniform-price auction, so every matched lender and borrower in an auction gets the same rate and nobody can trade on another's order. The brand and the app have to make that difference visible, because the rest of the category is converging on order books.

Term's own vocabulary comes from the US Treasury: tender, bid, offer, clearing rate, "left on the table", auction window, reveal period, assignment, repurchase date.

## 4. UX patterns, with where they come from

Adopt:

1. **Rate and term lead every row.** Term's auction cards show rate, maturity and collateral; Pendle shows the maturity date with days left ("18 Mar 2027 · 85 days"), on desktop and phone.
2. **Never an empty auctions page.** Term shows "No auctions found". Usance has auction calendars, so the page always shows the next scheduled auction with its opening time and a countdown.
3. **Task-first entry.** Boros asks what you want to do and offers two intents. For Usance: lend at a fixed rate, or borrow at a fixed cost.
4. **Market page anatomy.** Morpho and Aave: an asset-pair header, four headline figures, and a sticky action panel on the right with inputs and a live summary that updates as you type (LTV, liquidation threshold, rate).
5. **A persistent positions dock.** Morpho's fixed app and Hyperliquid keep your orders, positions and activity in one place at the bottom.
6. **A short, plain risk gate.** Morpho's is a few sentences and one checkbox. Blend's is a wall of legal capitals with Reject and Acknowledge buttons. Usance's gate also states that it is Testnet.
7. **Show why the rate is what it is.** No benchmark shows the cleared auction's supply and demand. Usance can: the result page draws both cumulative curves, marks the clearing tick and shows where the user's order sat and why it filled or was left out.
8. **The auction timeline is part of the interface.** Commit, reveal, clearing, settlement, maturity and the repurchase window, drawn on every auction with the current phase and the time to the next step. Term only describes this in its docs.
9. **Phones are first class.** Term's app refuses phones ("Access via Desktop"). Pendle and Hyperliquid prove a dense market works at 390 px. The PRD requires it.
10. **Figures.** Tabular figures, units on every value, UTC with local time (PRD section 11).
11. **The wallet modal wears the brand.** Stellar Wallets Kit takes a full theme (`SwkAppTheme`: backgrounds, foregrounds, primary, danger, border, shadow, radius, font), so the connect step uses our tokens in light and dark.

Avoid: cookie banners over the first screen, a terms wall before any content, empty states without a next step, a rate shown without its term, and colour as the only signal of a state.

## 5. The name

Merriam-Webster gives four senses of usance: usage or custom; use; interest (obsolete: usury); and "the time allowed by custom for payment of a bill of exchange in foreign commerce". The word came from Latin in the 14th century meaning habit or custom, took on lending at interest and the interest charged in the late 16th century, and was revived in the 19th.

So the name already holds Usance's two numbers, **the term and the rate**, and the idea of a market convention. A usance bill was a transferable instrument payable at a fixed time after it was drawn, which is close to what a Usance claim token is: transferable, redeemable for its face value after maturity.

Do not quote the best-known literary use. It is Shylock's line in _The Merchant of Venice_ (1596), and the character is an antisemitic caricature.

## 6. Brand constraints

- **Nothing shared with Solva**: not its chartreuse (#CFE524), its type stack (Bricolage Grotesque, Hanken Grotesk, IBM Plex Mono), its seal-tick ring or its ruled-ledger rails. A sealed envelope or seal as the mark is therefore out, even though the sealed bid invites it.
- **No device the founder has rejected before**: italic serif accent words, tracked uppercase eyebrows, cream paper with serif and small-caps mono labels.
- **No device on the generated-design registry**: violet or indigo gradients, gradient text, glass panels, glowing buttons, soft shadows under every card, three icon cards, pill badges above the headline, neon on near black, cream with terracotta, monospace micro-labels, index numbering, hairline grids, a fake dashboard of grey bars.
- **No 3D render, planet, mountain, light streak or coin** in the hero; half the category already uses one.
- **Open-licence fonts only.** The licensed faces the benchmarks use cost more than this project can spend.
- **Brand colour is never a state colour.** Loss, gain and warning keep their own colours, each with an icon and a word.
- **Public text claims only what is live**, with the Testnet label on every page (PRD section 11).

## 7. Measured candidates

### Type

All open licence, none used by a benchmark, Solva or the generated-design defaults. Tabular figures were tested in a browser by setting `tnum` and measuring the ten digits.

| Family                     | Tabular figures   | Notes                                                     |
| -------------------------- | ----------------- | --------------------------------------------------------- |
| Archivo                    | equal             | Width axis 62 to 125; sets dense rate rows most compactly |
| Host Grotesk               | equal, by default | Calm, slightly humanist                                   |
| Familjen Grotesk           | equal, by default | Single-storey a; most character of the sans               |
| Instrument Sans            | equal             | Width axis 75 to 100                                      |
| Onest                      | equal             | Neutral                                                   |
| Schibsted Grotesk          | equal             | Figures very wide, close to monospaced                    |
| Atkinson Hyperlegible Next | equal             | Slashed zero; strongest figure legibility                 |
| Source Serif 4             | equal, by default | Optical sizes; compact figures                            |
| Newsreader                 | equal, by default | Optical sizes                                             |
| STIX Two Text              | equal, by default | Scientific and financial heritage                         |
| Libre Caslon Text          | equal             | The type of 18th-century commercial printing              |
| Literata                   | equal             | Book face                                                 |
| Albert Sans, Geologica     | not equal         | Rejected                                                  |

### Colour

WCAG contrast against light (#F7F7F5) and dark (#121314) grounds:

| Role                                     | Light ground | Dark ground |
| ---------------------------------------- | ------------ | ----------- |
| Claret ink #6E1A2C / #E08A9A on dark     | 10.60        | 7.33        |
| Intaglio green #0E3B2C / #7FC4A4 on dark | 11.65        | 9.15        |
| Loss #C2341B / #F2775E on dark           | 5.15         | 6.71        |
| Gain #1D7A4A / #5FCB92 on dark           | 4.98         | 9.25        |
| Warning #8A5A00 / #E8B04B on dark        | 5.53         | 9.52        |

Claret against the loss colour is 2.06:1 and intaglio green against the gain colour 2.34:1, so neither brand ink can carry a state, and every state carries an icon and a word.

## 8. Three directions

Each starts from something only Usance has, and each would be built with its own wordmark, palette, type and app treatment.

### A. The bill

> On Usance, the lender's claim becomes a modern bill of exchange.

Every claim, filled order and position is shown as an instrument face: face value, rate, term, maturity, series and the two parties. It is the hero of the site, the centre of the portfolio and a shareable receipt ("Lent 10,000 USDC at 4.625% for 28 days, matures 20 Jan 2027"). Claret ink on a neutral paper white and a deep ink black; a serif with optical sizes (Source Serif 4 or Libre Caslon) for the wordmark and the figures that matter, with a sans for the interface. Burgundy is the colour of private banking (Pictet, Lombard Odier) and unused in DeFi. Risk: a serif can read as a premium shortcut, so there is no cream, no hairline rules and no italics.

### B. The clearing

> On Usance, the moment supply meets demand becomes the mark.

The mark is two strokes, demand falling and supply rising, crossing at one point: the clearing rate. The app draws the real curves of every auction and the site lets a visitor drop a sealed bid into a sample auction and see whether it fills. Graphite and paper white with one signal colour kept only for the clearing rate. Risk: a crossing mark can look like an X, and the signal colour has to come from a band free of competitors and states.

### C. The term

> On Usance, time becomes width.

The term sets the type: Archivo's width axis runs from condensed for 7 days to wide for 91 days, so a rate's term can be seen before it is read. Tenor scales, maturity ladders and the auction calendar carry the identity. An ink-black and paper system with three tints of one hue for the three tenors. Risk: the idea depends on one typeface's axis and needs care at small sizes.

### Recommendation

**A, the bill**, with B's curves as a product feature under any direction. It is the only direction that comes straight from the name, it gives the brand an object people keep and share, it takes the one colour territory nobody in the category holds, and it suits the institutional collateral Usance lends against. The auction curves (section 4, item 7) are needed for transparency whichever direction is chosen.

## 9. Logo

### How the category builds its logos

The header logo of 39 sites, captured from the live pages (Morpho and Infinex from the full-page screenshots):

- **Mark plus wordmark** is the norm. Wordmark only: Aave (with an arc in the wordmark), Column, Etherfuse, Felix, Stripe, Templar.
- **Circles and rings** are the most common mark: Ondo, Centrifuge, Dolomite, Jupiter, Pendle and Boros, Ethena, Mercury.
- **Parallel stripes, bars or slashes** come next: Euler, Maple, Compound, Securitize, Term, Stellar, Jupiter, veranta.
- **Stars and bursts**: Spark, Sky. **A letter in a rounded square**: Term, Aquarius. **Characters**: Uniswap's unicorn, Blend's potion bottle.
- **Wordmarks** are almost all geometric or grotesk sans in title case. The only serif is Templar, in capitals. Nobody uses a lowercase serif wordmark.

So a Usance mark avoids circles, stripes, stars and a letter in a square, and, from section 6, a seal, an envelope and an X.

### Concepts tested

Each concept was drawn as SVG and rendered at 150, 64, 32, 24 and 16 px, in ink on paper, paper on ink, claret on paper and rose on dark, then set beside the 34 captured logos at header height.

| Concept                        | Story                                                                                               | Result                                                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Payback U                      | The left arm is what you lend, the base is the term, the taller right arm is what you are paid back | With a large step it reads as a J. With the step cut to about a tenth of the height it reads as a U, and the story becomes a detail. Kept                       |
| Payback U, square              | The same as a squared bracket                                                                       | Reads as a bracket or a mirrored L. Dropped                                                                                                                     |
| Meeting point                  | Two arms, lenders and borrowers, meet at one dot: the single clearing rate                          | The most distinctive mark in the lineup. With a larger dot it holds at 16 px. Close to a horseshoe magnet; the dot keeps it apart. Kept                         |
| Bill block                     | The payback U cut out of a solid claret block                                                       | Holds best at 16 px, but beside Term's T in a blue rounded square it reads as the same idea. Dropped as the logo; a solid ground stays allowed for the app icon |
| Custom u in the serif wordmark | The payback u set into the word                                                                     | The drawn u clashes with the serif letters, and extending a serif u upward reads as a d. Dropped                                                                |
| Serif wordmark                 | Lowercase usance in Source Serif 4 or Libre Caslon, claret                                          | Stands apart from every wordmark in the category. Kept                                                                                                          |
| Widening wordmark              | Archivo's width grows letter by letter, 62 to 125                                                   | Visible in capitals, looks uneven in lowercase. Kept only for direction C                                                                                       |

### Recommendation

The lowercase serif wordmark as the primary logo, with the meeting point as the symbol for the favicon, the app icon and small spaces. The wordmark carries direction A; the meeting point carries the one idea every direction shares, one rate for both sides of the auction. The payback U is the alternative symbol if the maintainer prefers the bill story.

Before adoption: a trademark search in the classes for financial services and software (USPTO, WIPO Global Brand Database), which has not been done; final drawing by hand rather than from strokes; and optical checks at 16 px in a real browser tab and on a phone home screen.

## 10. Second study: eight sites the maintainer picked

The maintainer named eight sites and singled out Sendlight as the design to learn from. 60 pages were captured page by page at 1440 px, plus each home page at 390 px, with fonts, colours, radii and the SEO tags measured. Ondo timed out from this network (curl as well), so its earlier capture from this study stands in.

| Site          | Pages | Type                                                | Ground and accent                                         | What to take                                                                                                                                                        |
| ------------- | ----- | --------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sendlight     | 9     | Geist Variable only, H1 84 px w500, tracking -3.8px | White, one near-black band, ink #18181B, grey #7E7E86     | Live product pieces instead of pictures (a real quote card, live rate table, route diagram); split headlines with the second half in grey; one dark band per page   |
| XOXNO         | 10    | Custom grotesk, H1 66 px w400                       | #121212 dark, lime #AEFB50                                | Market list: one row per asset with supplied, APY, borrowed and two actions; a FAQ and guides on the home page for search; rich JSON-LD (FAQPage, FinancialService) |
| RedStone      | 10    | Sequel Sans, H1 88 px w600                          | White and warm stone #F5F1EF, red #E41939, maroon #290004 | Real numbers inside product cards; a news list with dates and tags; a maroon ink instead of black                                                                   |
| AgenticSkills | 10    | Geist, Geist Mono, Instrument Serif italic accents  | White, #0A0A0A, 1px #E6E6E6 rules                         | One serif italic word inside a grotesk headline; dense, catalogue grids; search as the first action                                                                 |
| Freedom       | 4     | Geist only, H1 114 px w800                          | Warm off-white #F7F6F2, red #E50914 used rarely           | A warm stone ground with near-black ink; the split grey headline; products shown as objects                                                                         |
| Aave          | 10    | Aave Repro, H1 72 px w550                           | White to lilac washes, dark Pro band                      | App: grouped side navigation, search with a key shortcut, cards with APY and a 7 day average                                                                        |
| Compound      | 7     | Rethink Sans and Asta Sans                          | #01090A, mint #00D395                                     | App: one headline figure, a bar history and a dense market table; the home page leans on 3D coins, which section 6 rules out                                        |
| Ondo          | 1     | Custom grotesk                                      | Photographic blue sky                                     | Full-bleed footage of a real place; partner logos under the fold                                                                                                    |

Shared patterns worth keeping: one grotesk family with tight negative tracking at display sizes; headlines in two tones, the second phrase in grey; the product itself (rates, quotes, tables) as the main picture; one dark band to break a light page; Open Graph and Twitter cards, a canonical link and JSON-LD on six of the seven home pages measured; Freedom ships a description and icons only. Sendlight, XOXNO and AgenticSkills also declare the Open Graph image size, and Sendlight and AgenticSkills its alt text.

### The palette the maintainer prefers

Stone #ECEBE6 at 60 %, Graphite #2A2D3A at 30 %, Cobalt #2F5BFF at 10 %. Measured:

| Pair                        | Ratio | Use                                                          |
| --------------------------- | ----- | ------------------------------------------------------------ |
| Graphite on Stone           | 11.46 | Body text                                                    |
| White on Cobalt             | 5.17  | Primary button text                                          |
| Cobalt on Stone             | 4.33  | Fills, focus rings, large text only; fails AA for body links |
| Cobalt ink #0033F0 on Stone | 6.44  | Link text on Stone                                           |
| Cobalt on Graphite          | 2.65  | Fails; use #7A96FF on Graphite (4.97)                        |
| Loss #C2341B on Stone       | 4.63  | Passes                                                       |
| Gain #1D7A4A on Stone       | 4.47  | Just fails; needs one step darker                            |

Blue is the most common accent in the category (15 of 59 pages in section 2), so Cobalt alone will not set Usance apart; the logo, the type and the composition have to. Cobalt has almost the same lightness as the loss and gain colours (1.07 and 1.03 to 1), so a state always carries an icon and a word.

## 11. Next

1. A maintainer chooses a direction and a logo concept, or asks for others.
2. A brand ADR records it: wordmark and mark, palette with light and dark tokens, type, voice and vocabulary, and the Stellar Wallets Kit theme.
3. The web app ADR follows, using the UX patterns in section 4.

## 12. Outcome

The maintainer chose a different mark from the ones recommended in section 9: a square with one cut from the left edge that stops at a Cobalt square, "a term with a fixed end", with the palette in section 10 and Mona Sans for the wordmark. It is recorded in [ADR-2026-12-23-brand-and-design-system](../adr/ADR-2026-12-23-brand-and-design-system.md).

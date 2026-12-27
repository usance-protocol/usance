# Usance design system

The rules every Usance screen is built from: the web app, the docs site, social images and slides. Decided in [ADR-2026-12-23-brand-and-design-system](adr/ADR-2026-12-23-brand-and-design-system.md). Tokens are in [`brand/tokens/`](../brand/tokens/); logo files and the reveal are in [`brand/`](../brand/).

## 1. The idea

Usance is the time custom allows to pay a bill. The mark draws it: a square agreement, a cut that opens at the left edge when the loan starts, and a Cobalt square where it stops at maturity. **The interface uses the same picture for the same meaning:** any time that runs to a fixed end (an auction phase, a loan's term, a reveal window) is drawn as a bar from the left that stops at a Cobalt square. That is the only ornament in the system, and it always carries data.

## 2. What makes it not look generated

Pages assembled by default look alike: rounded cards in rows of three, an icon in a tinted circle, a soft gradient, a pill label above a centred headline, smooth curved charts, glowing buttons. Usance refuses each of them on purpose:

| Default we do not use                | What Usance does instead                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| Rounded corners                      | Radius 0 on every element, including inputs, focus rings, tooltips, avatars and wallet icons |
| Drop shadows, glass, glow            | Depth from tone (raised and sunken Stone) and 1 px rules                                     |
| Gradients and blurred blobs          | Flat fields of Stone and Graphite; one Graphite band per page                                |
| Three equal feature cards with icons | Each claim shown by its proof: a live rate, a real auction, a transaction hash               |
| Pill badges                          | Square tags in Martian Mono capitals                                                         |
| Smooth curved charts                 | Step lines: each auction clears once, so the rate moves in steps                             |
| Inter, Geist, Space Grotesk          | Mona Sans, wide at display sizes                                                             |
| Springy, bouncy motion               | Firm ease-out with no overshoot; things stop where they land, like the cut                   |
| Invented stats and logos             | Only figures the API returns, with units and their time                                      |

## 3. Colour

60 / 30 / 10: Stone grounds, Graphite ink and bands, Cobalt for action and the present moment. Ratios are WCAG 2 contrast, measured.

| Token         | Value             | On     | Ratio | Use                                                                  |
| ------------- | ----------------- | ------ | ----- | -------------------------------------------------------------------- |
| `ground`      | `#ECEBE6`         |        |       | Page                                                                 |
| `raised`      | `#F6F5F1`         |        |       | Panels, inputs, table heads                                          |
| `sunken`      | `#E2E1DA`         |        |       | Hover, selected rows, wells                                          |
| `rule`        | `#2A2D3A` at 14 % |        |       | Dividers (decorative)                                                |
| `rule-strong` | `#7C7F8A`         | ground | 3.34  | Input and control borders (3:1 needed)                               |
| `ink`         | `#2A2D3A`         | ground | 11.46 | Text, the mark                                                       |
| `ink-2`       | `#565A68`         | ground | 5.75  | Secondary text                                                       |
| `ink-3`       | `#7C7F8A`         | ground | 3.34  | Placeholders and disabled only, never information                    |
| `accent`      | `#2F5BFF`         | ground | 4.33  | Primary button fill, focus ring, the maturity square, selected state |
| `on-accent`   | `#FFFFFF`         | cobalt | 5.17  | Text on Cobalt                                                       |
| `link`        | `#0033F0`         | ground | 6.44  | Links in text                                                        |
| `gain`        | `#15693F`         | ground | 5.63  | Gains, healthy                                                       |
| `loss`        | `#B42F18`         | ground | 5.24  | Losses, liquidation                                                  |
| `warn`        | `#8A5300`         | ground | 5.30  | Near threshold, testnet notice                                       |

Light and dark are both supported. The page follows the system setting until the person picks one; the choice is kept on the device. In code the theme is the `data-theme` attribute on `<html>`, and every component uses the role names, never a hex value.

Dark theme, measured on its ground `#1F212B`:

| Token           | Value             | Ratio | Use                                      |
| --------------- | ----------------- | ----- | ---------------------------------------- |
| `ground`        | `#1F212B`         |       | Page                                     |
| `raised`        | `#2A2D3A`         |       | Panels, inputs, table heads              |
| `sunken`        | `#181A22`         |       | Hover, selected rows, wells              |
| `rule`          | `#ECEBE6` at 12 % |       | Dividers                                 |
| `rule-strong`   | `#7C7F8A`         | 4.01  | Control borders                          |
| `ink`           | `#ECEBE6`         | 13.42 | Text, the mark                           |
| `ink-2`         | `#A7A9B3`         | 6.84  | Secondary text                           |
| `ink-3`         | `#7C7F8A`         | 4.01  | Placeholders and disabled                |
| `accent`        | `#2F5BFF`         | 3.10  | Button fill only (white text on it 5.17) |
| `link`, `focus` | `#7A96FF`         | 5.82  | Links in text, focus ring                |
| `gain`          | `#4FBF85`         | 6.96  |                                          |
| `loss`          | `#FF7A5C`         | 6.25  |                                          |
| `warn`          | `#E8A93A`         | 7.76  |                                          |

Bands: in the light theme a band is Graphite `#2A2D3A` with Stone text (11.46), `#A7A9B3` secondary (5.84) and `#7A96FF` links (4.97); panels on it are `#353949`. In the dark theme the band is the same Graphite, one step lighter than the ground, so a page keeps its rhythm in both themes.

Rules:

- Cobalt is never a background for an area larger than a button, and never a second accent's partner: there is no second accent.
- Cobalt, gain and loss are close in lightness, so a state is never colour alone: it carries a word ("Healthy", "Below threshold") and a sign or icon.
- The mark keeps `#2F5BFF` on both grounds, because its Cobalt square sits inside the mark's own colour (4.33 on Stone). On a dark ground the reversed mark is used.

## 4. Type

| Role                        | Family            | Width | Weight | Size / line                     | Tracking |
| --------------------------- | ----------------- | ----- | ------ | ------------------------------- | -------- |
| Display                     | Mona Sans         | 118   | 600    | clamp(44px, 6.2vw, 96px) / 0.96 | -0.035em |
| H1                          | Mona Sans         | 112   | 580    | clamp(36px, 4.4vw, 64px) / 1.0  | -0.03em  |
| H2                          | Mona Sans         | 108   | 560    | clamp(28px, 3vw, 40px) / 1.08   | -0.02em  |
| H3                          | Mona Sans         | 100   | 560    | 22px / 1.2                      | -0.01em  |
| Figure XL (a rate, a total) | Mona Sans, `tnum` | 112   | 520    | clamp(40px, 5vw, 72px) / 1      | -0.03em  |
| Body                        | Mona Sans         | 100   | 420    | 17px / 1.55                     | 0        |
| Small                       | Mona Sans         | 100   | 450    | 14px / 1.45                     | 0        |
| Data cell                   | Mona Sans, `tnum` | 96    | 450    | 15px / 1.3                      | 0        |
| Label                       | Martian Mono      | 87.5  | 500    | 11px / 1.2, capitals            | 0.08em   |
| Machine string              | Martian Mono      | 87.5  | 400    | 13px / 1.4                      | 0        |

- Every figure in a table, a form or a chart uses `font-variant-numeric: tabular-nums`, so digits line up and do not shift while counting.
- Headlines may set their second phrase in `ink-2` (the split tone from the study); one per page.
- Addresses and hashes are shortened in the middle (`CBSIH5…YQHH`) with the full value in a copy button and a title.
- Units always follow figures: `4.82 %`, `91 days`, `1,250,000.00 USDC`, `ledger 1,204,551`, `14:00 UTC`.

## 5. Space and layout

- Base unit 4 px. Scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 192.
- Grid: 12 columns. Page margins 20 px at 390, 40 px at 1024, 64 px at 1440; content up to 1312 px. Gutters 24 px, 16 px on phones.
- Sections are separated by space (96 to 192 px) or by a change of ground, never by a rule and space together.
- Lines of reading text stay under 68 characters.
- Breakpoints: 390, 640, 1024, 1440.

## 6. Shape, rules and depth

- `border-radius: 0` everywhere. Tailwind's radius namespace is cleared and a preflight check fails on any `rounded-` class except `rounded-none` and any `border-radius` other than 0.
- Rules are 1 px. Controls have a 1 px `rule-strong` border; panels have none, they are `raised` on `ground`.
- No `box-shadow`, `backdrop-filter`, gradient or glow. A menu or dialog is `raised` with a 1 px `ink` border, over a Graphite scrim at 40 %.
- Focus: 2 px solid `focus` outline, offset 2 px, square (`band-link` on a band). Never removed.

## 7. The term bar

The interface form of the mark, used wherever time runs to a fixed end.

- A 6 px track in `sunken` (`band-raised` on a band); the elapsed part in `ink`; a 6 by 6 Cobalt square at the end date.
- The bar fills from the left. When the end is reached the bar is full and the square stays.
- Labels under it in Martian Mono: start on the left, end on the right, and the current position above the fill when there is room.
- Used for: an auction's commit and reveal windows, a loan's term to maturity, a reveal's deadline, a falling-price liquidation's next step.

## 8. Components

Built on the shadcn registry with VengeanceUI, KokonutUI and MagicUI pieces taken for behaviour and restyled to these tokens. A piece whose effect depends on a radius, a glow or a gradient is not used. Each component's source is chosen in the web app ADR after its registry entry is read.

| Component          | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button             | One component, `components/ui/Button.tsx` (`Button` and `ButtonLink`); no hand-styled buttons. Tones: primary (Cobalt fill, white text), ink, outline (1 px `ink` border, no fill) and light (on Graphite). Sizes: 52 px for page calls to action, 44 px default, 40 px in the header and dense tables. Hover and keyboard focus: a darker fill sweeps in from the left, a 6 px square runs to the right edge, the arrow moves 4 px; firm ease-out, 500 ms, no overshoot, off under reduced motion. Text links: `link` underline on hover. One primary per view. |
| Input              | 44 px, `raised`, 1 px `rule-strong`; unit shown inside on the right (`USDC`, `%`); error text below in `loss` with an icon.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Table              | The main surface of the app. Head in Martian Mono labels on `raised`; rows 48 px; figures right aligned; the row is the link.                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Tag                | Square, Martian Mono capitals, 1 px border in the state's colour: `COMMIT`, `REVEAL`, `CLEARED`, `TESTNET`.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Panel              | `raised`, no border, 24 to 32 px padding.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Dialog and sheet   | Square, `raised`, 1 px `ink` border. On phones a sheet from the bottom.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Toast              | Square, Graphite, top right; transaction toasts link the hash.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Transaction review | Before any wallet opens: what moves, from where to where, fees, and what happens if it fails. PRD 11.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Chart              | Step line in `ink`, the latest point a Cobalt square, axis labels in Martian Mono, gridlines `rule`. No area fill, no curve smoothing.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Icons              | Lucide with `strokeLinecap="square"` and `strokeLinejoin="miter"`, 1.5 px at 20 px.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

States: every async view has loading (skeleton bars in `sunken`, no shimmer), empty (one sentence and the next action), error (what failed, in plain words, and a retry).

## 9. Motion

| Token       | Value                            | Use                                 |
| ----------- | -------------------------------- | ----------------------------------- |
| `instant`   | 100 ms                           | Hover, press                        |
| `quick`     | 180 ms                           | Menus, tags, toasts                 |
| `move`      | 320 ms                           | Sheets, panels, the term bar's fill |
| `reveal`    | 640 ms                           | Page entrances                      |
| `ease-out`  | `cubic-bezier(0.22, 1, 0.36, 1)` | Things arriving                     |
| `ease-move` | `cubic-bezier(0.65, 0, 0.35, 1)` | Things changing place               |

- No overshoot and no springs. The mark's cut stops dead; so does everything else.
- Only `transform`, `opacity` and `clip-path` animate.
- Figures count up once when first seen, over 900 ms, with tabular digits.
- Under `prefers-reduced-motion: reduce` everything renders in its final state.

## 10. Imagery and voice

- The product is the picture: live rates, a real auction's book, a transaction hash. No 3D coins, no stock photographs, no illustrations of people.
- Write as a careful treasury desk would: short sentences, numbers with units, no "revolutionary", "seamless" or "unlock". Every claim is true of the code today (AGENTS, Claims).
- Testnet is said on every page, in a `TESTNET` tag in the header.

## 11. Theme

Two themes, light (Stone) and dark (`#1F212B`), with the same layout, type and motion; only the colour roles change (section 3). The first visit follows `prefers-color-scheme`; a square toggle in the header switches it and is remembered. The theme is set before first paint, so the page never flashes the wrong one. Images that carry the logo use the reversed files in dark. Every page is checked in both.

# ADR: Brand kit and design system

- Status: Accepted
- Date: 2026-12-23
- Decided by: the maintainer, 2026-12-23, with light and dark themes in place of one theme (decision 6)

## In plain words

Usance gets one logo, one typeface family, three colours and one set of rules for every screen. The logo is a square with one cut from the left edge that stops short, with a Cobalt square where it stops: a term with a fixed end. Nothing in the interface has rounded corners. The rules live in `brand/` and `docs/design-system.md`, so the web app is built from them rather than from a component library's defaults.

## Context

The web app and docs site have not started (README). The maintainer chose the mark on 23 Dec 2026 ("Redraw with maturity mark") and the palette Stone, Graphite, Cobalt ([study, section 10](../research/2026-12-23-design-and-brand-study.md)). The PRD, section 11, sets the interface rules this must serve: figures with units, WCAG AA, 390 px and desktop.

## References read

| Source                                             | What we adopt                                                                                                         | What we change and why                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Study sections 2, 9 and 10 (59 plus 60 live pages) | One grotesk family, tight tracking at display sizes, the product's own numbers as the picture, one dark band per page | Three of the eight sites use Geist and Inter is the category default, so neither is used                                       |
| Mona Sans 2.000, `github/mona-sans`, OFL 1.1       | Width axis 75 to 125, weight 200 to 900, `tnum`, `ss01` to `ss08`                                                     | Reserved Font Name "Mona": a modified copy may not use the name; subsetting for the web is done by the font host               |
| Martian Mono 1.000, `evilmartians/mono`, OFL 1.1   | Addresses, hashes, countdowns                                                                                         | Narrowed to width 87.5 so it sits beside Mona Sans                                                                             |
| SEP-1 2.7.0, `[[CURRENCIES]]`                      | `contract`, `status = "test"`, `image` for each claim token                                                           | `name` is limited to 20 characters, so the on-chain name "Usance claim, series N" becomes "Usance claim N" there               |
| Tailwind CSS v4 theme docs                         | Tokens as `@theme` variables, `--radius-*: initial`                                                                   | `rounded-full` and `rounded-none` are not theme values, so a preflight check bans every `rounded-` class except `rounded-none` |
| Canva AI terms (read 23 Dec 2026)                  |                                                                                                                       | The mark was redrawn from rectangles and contains no Canva file                                                                |

## Options

1. Keep the Canva draft as the logo. Rejected: Canva says another user may receive a similar output.
2. Redrawn mark without the Cobalt square. Considered; the maintainer chose the version with it.
3. **Redrawn mark with the maturity square, Mona Sans wordmark, zero radius.**

## Decision

1. **Mark:** a 48 unit square with a cut at y 15 to 21, 33 units long, and a 6 unit Cobalt square at x 33. Below 24 px the one colour mark is used, because the Cobalt square would be 2 px.
2. **Wordmark:** "usance" in Mona Sans, width 112, weight 560, tracking minus 10 units, kerned, converted to outlines. In the lockup the mark is 1.5 times the x-height, centred on it, with a gap of 0.375 of its height.
3. **Colour:** Stone `#ECEBE6` 60 %, Graphite `#2A2D3A` 30 %, Cobalt `#2F5BFF` 10 %, plus measured text and state colours (design system, Colour).
4. **Type:** Mona Sans for everything; Martian Mono for machine strings.
5. **Shape:** border radius 0 everywhere; no shadows, gradients or blur. Depth comes from tone and 1 px rules.
6. **Light and dark themes**, decided with acceptance. Both use the same role tokens (`brand/tokens/tokens.css`), follow the system setting by default and can be switched; the dark ground is `#1F212B`, one step below Graphite. This matches the PRD, section 11.
7. **Motion:** a 6.5 second reveal in four formats; interface motion without overshoot.
8. **Metadata** follows `docs/web-metadata.md`.

## Consequences

- Component libraries (VengeanceUI, KokonutUI, MagicUI) are used for behaviour and restyled to the tokens; any piece that depends on a radius, glow or gradient for its meaning is not used.
- The wordmark is outlines, so it never changes with a font update; rebuilding it needs the font version and settings in decision 2.
- The web app must add the radius check to the preflight in the same change that creates it.
- The trademark search is unfinished: USPTO found no "USANCE" mark and no plain square with one cut; WIPO needs a person to pass its captcha; a clearance by a trademark lawyer comes before filing.

## Open items

- WIPO Global Brand Database search for the name and the mark.
- Stellar Wallets Kit theme values, checked against its current documentation when the web app ADR is written.

# ADR: Three packages for the landing page

- Status: Proposed
- Date: 2026-12-23
- Decided by: (filled in by the maintainer)

## In plain words

The landing page needs three packages that the web app ADR does not list: one draws the 3D Usance mark in the hero, one draws the people in the loan diagram, and one supplies the logos of the services we link to. All three are free to use commercially, and none of them runs anywhere near a wallet or a key.

## Context

[ADR-2026-12-23-web-app](ADR-2026-12-23-web-app.md) fixes the web app's packages. The landing page as approved adds:

- a particle drawing of the Usance mark in the hero, in WebGL;
- a simulated auction in which each lender and borrower is shown as a person;
- brand glyphs for the services the site links to, such as Stellar and GitHub.

## References read

| Source                                 | What we adopt                                             | What we change and why                                    |
| -------------------------------------- | --------------------------------------------------------- | --------------------------------------------------------- |
| `three` 0.188.0 `package.json`         | MIT licence                                               | Nothing                                                   |
| `@dicebear/core` 11.2.1 `package.json` | MIT licence; `new Avatar(new Style(definition), options)` | Nothing                                                   |
| `@dicebear/styles` 11.2.1 `LICENSE.md` | Notionists by Zoish, CC0 1.0                              | We use only Notionists; other styles carry other licences |
| `simple-icons` 16.41.0 `package.json`  | CC0 1.0 licence; SVG paths per brand                      | Nothing                                                   |
| `pnpm audit --prod`                    | No advisory on any of the three                           | Nothing                                                   |

## Options

1. **Add the three packages, pinned.** Each does one job, and each is the standard library for it.
2. **Write the WebGL by hand, draw avatars as initials, copy SVG paths into the repo.** Hand-written WebGL is far more code to keep correct; initials do not read as people; copied paths lose their source and licence record.

## Decision

Option 1, with these limits:

- `three` and `@types/three` 0.188.0: the hero mark only. It checks for WebGL first and falls back to the flat mark without it, or when the context is lost. Under reduced motion it renders one still frame.
- `@dicebear/core` and `@dicebear/styles` 11.2.1: the Notionists style only, rendered on the server into data URIs, so no avatar code reaches the browser.
- `simple-icons` 16.41.0: brand glyphs, used only where they name the real service.

## Consequences

- `three` adds to the home page's browser code, and only there. Loading it after the first paint is a possible later step.
- Any other DiceBear style needs its licence checked before use.
- Each package is removed with its last user.

## Open items

None.

# ADR: Documentation and whitepaper on the website

- Status: Accepted
- Date: 2026-12-24
- Decided by: Signor1, 2026-12-25

## In plain words

Usance has no documentation site and no whitepaper. The home page carries technical detail that belongs in docs. With this change the website gains two things. The first is `/docs`: guides for borrowers and lenders, the protocol's concepts, and reference pages for developers. The second is `/whitepaper`: one readable page with a table of contents, not a download. Both live on the same site and domain, with the same look, light and dark modes, and search. The home page can then stay short and plain.

## Context

- The redesign plan (24 Dec 2026) moves detail off the home page and adds a Whitepaper link under Protocol in the navigation. The maintainer asked for docs pages and for the whitepaper to be a web page.
- `apps/web` runs Next.js 16.5.3, React 19.3.1 and Tailwind 4.3.5 (`apps/web/package.json`), with the design system in `docs/design-system.md` (radius 0, Stone, Graphite and Cobalt).
- The content sources exist: the PRD, the ADRs, `docs/architecture.md`, the contract interfaces and `packages/sdk`.

## References read

| Source                                                                                                                                                                                     | What we adopt                                                                                                                          | What we change and why                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| docs.morpho.org and docs.hyperbridge.network, page markup read 24 Dec 2026 (`fd-*` classes, `_next/static`)                                                                                | Both run Fumadocs on Next.js: the same stack as our app.                                                                               | Nothing.                                                                                      |
| docs.blend.capital and docs.zama.org (GitBook), docs.pendle.finance and docs.redstone.finance (Docusaurus), docs.euler.finance and docs.spark.fi (Vocs), developers.stellar.org (Mintlify) | The common structure: introduction, concepts, guides per user, developer reference, security, FAQ.                                     | A hosted product would put the docs on another domain and in another look; we keep both ours. |
| Fumadocs docs via Context7 (`/fuma-nama/fumadocs`): manual installation, `createMDX`, `createFromSource` `staticGET`                                                                       | MDX content through `fumadocs-mdx`, layout through `fumadocs-ui`, Orama search built into static files at build time.                  | Fumadocs' neutral theme is mapped onto our tokens, with radius 0 and our fonts.               |
| npm registry, 24 Dec 2026                                                                                                                                                                  | `fumadocs-core` 17.0.6 and `fumadocs-ui` 17.0.6 (peer `next` 16.x, `react` ^19.2.0); `fumadocs-mdx` 16.1.6 (peer `next` ^15.3 or ^16). | Pinned exactly.                                                                               |

## Options

1. **A hosted docs product** (GitBook, Mintlify). Fast, but it runs on another domain with another look, our content sits in a third party's editor, and claims could drift from the code.
2. **A separate `apps/docs` app and Vercel project.** Clean isolation, but it needs a second domain (we change no DNS), a second deployment, and a copy of the tokens and fonts.
3. **`/docs` and `/whitepaper` inside `apps/web` with Fumadocs.** One domain, one deployment, one design system, content in the repository next to the code it describes. Chosen.

## Decision

1. **Dependencies** (exact): `fumadocs-core` 17.0.6, `fumadocs-ui` 17.0.6, `fumadocs-mdx` 16.1.6. Each is added in the change that first uses it.
2. **Layout:**
   - Content lives in `apps/web/content/docs/` and `apps/web/content/whitepaper/`.
   - The routes are `app/(docs)/docs/[[...slug]]` and `app/(site)/whitepaper`.
   - It is a new feature, `features/docs`, imported through its `index.ts`.
3. **Contents of `/docs`:**
   - Introduction
   - Concepts: auction, sealed bids, clearing, margin, liquidation, oracle guard, term rate
   - Guides: borrow, lend, lend vault, automatic reveal, faucet
   - Developers: contracts and addresses, SDK, API, keeper, running your own keeper
   - Security: audits, timelock, guardian, post-quantum accounts
   - FAQ
4. **Whitepaper:**
   - One MDX document drafted from the PRD as built: auction, sealed bids, clearing, settlement, margin, liquidation, oracle guard, term rate, lend vault, automatic reveal, security.
   - It has a table of contents and a "Last updated" date, and claims only what the code does.
   - The maintainer approves the text before it ships.
5. **Look:**
   - Fumadocs' CSS variables are mapped to our tokens. Radius is 0 everywhere and our fonts are used. Light and dark follow the site's theme.
   - Code blocks use the existing highlighting.
   - Every page gets its own metadata and OG image.
6. **Search:** static Orama search through `createFromSource` with `staticGET`, so no server or third party is involved.
7. **Accuracy:**
   - Contract addresses and parameters on docs pages come from the same data module as `/status`, never typed by hand.
   - SDK code samples are compiled and run against Testnet in CI.
8. **Navigation:** Protocol gains Whitepaper, the top level gains Docs, and both appear in the footer.

## Consequences

- **Three new dependencies** in the web app. Knip, comments, radius and preflight gates must all pass with them.
- **The radius check** flags any `rounded-*` that Fumadocs ships into our markup. Its classes are overridden at the token level, not by hand per component.
- **Tests:**
  - Every docs route renders.
  - Search returns a known page.
  - Each sample compiles and runs on Testnet.
  - Addresses on docs pages match `/status`.
  - Each page is reviewed at 390, 1024 and 1440 px, in light and dark, by keyboard, at WCAG AA.

## Open items

- Whether Fumadocs' layout components can meet radius 0 and our type scale through variables alone. This is checked in a spike before the full build. If they cannot, we keep `fumadocs-core` and `fumadocs-mdx` and build the layout from our own components.

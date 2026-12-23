# ADR: Web app

- Status: Accepted
- Date: 2026-12-23
- Decided by: the maintainer, 2026-12-23

## In plain words

Usance gets its web app in `apps/web`: a public site that anyone can read without a wallet, and the Desk, where a connected wallet lends, borrows, repays, redeems and liquidates. It is built with the current stable Next.js and React, styled only from the brand tokens, animated with Motion and GSAP, and connects wallets through Stellar Wallets Kit. Every figure comes from the chain or the read-only API; the app holds no key and no server-side secret that can move funds.

## Context

The maintainer approved the web app plan on 23 Dec 2026: two surfaces (guest pages and the Desk), the guest pages and what they may show, the landing page section by section, and a premium bar for every page, not only the landing page. The brand and design system are accepted ([ADR-2026-12-23-brand-and-design-system](ADR-2026-12-23-brand-and-design-system.md)). The layout of `apps/web/src` is already fixed in [`docs/architecture.md`](../architecture.md), and the API it reads in [ADR-2026-12-22-api](ADR-2026-12-22-api.md). PRD section 11 sets the interface rules.

## References read

| Source                                                                     | What we adopt                                                                                                                                                                                                              | What we change and why                                                                                                      |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Next.js 16 docs (upgrade guide, `create-next-app`, Metadata API)           | App Router, Turbopack (the default), Cache Components (the default), `proxy.ts` in place of middleware, the metadata file conventions                                                                                      | React Compiler is opt-in in `create-next-app`; we turn it on, as the Solva standards do                                     |
| Stellar Wallets Kit 2.8.0 docs (init, theme, supported wallets)            | `StellarWalletsKit.init({ modules, theme, network })`, started in the browser only, `defaultModules()`                                                                                                                     | The theme is our tokens with `border-radius: 0`; npm publishes it as `@creit.tech/stellar-wallets-kit` (JSR: `@creit-tech`) |
| Tailwind CSS v4 docs                                                       | `@theme`, `@theme inline` for role tokens, `@custom-variant dark` on `data-theme`                                                                                                                                          | Taken whole from `brand/tokens/tokens.css`                                                                                  |
| shadcn registry, `@magicui`, `@kokonutui`, `@vengeanceui` (names verified) | Components copied into `components/ui` as source, restyled square, for behaviour: number ticker, marquee, animated list, terminal, split-flap text, hold button, amount pad, status island, receipt, FAQ accordion, navbar | No glow, gradient, blur or radius survives; a piece that depends on one for its meaning is not used                         |
| GSAP 3.15 and Motion 15 docs                                               | GSAP with ScrollTrigger for scroll scenes; Motion for interface state                                                                                                                                                      | GSAP is under its own no-charge licence, not an open-source one; recorded here, and used only in the public site            |

## Options

1. **Next.js App Router in `apps/web`.** Server components fetch the API and render pages for search engines; one app holds both surfaces.
2. A single-page app (Vite and React). Rejected: guest pages need server rendering and per-page metadata for search and link previews.
3. Two apps (site and Desk). Rejected: one design system, one wallet session and one deployment are simpler, and the plan joins the surfaces with one navigation.

## Decision

1. **Stack, pinned exactly** at the current stable release, each added in the change that first uses it:
   - `next` 16.5.3, `react` and `react-dom` 19.3.1, `typescript` 7.1.2 (the workspace's), `babel-plugin-react-compiler` 1.0.0;
   - `tailwindcss` and `@tailwindcss/postcss` 4.3.5;
   - `motion` 15.0.3; `gsap` 3.15.1 and `@gsap/react` 2.1.2; `lenis` 1.3.32 (public site only);
   - `@creit.tech/stellar-wallets-kit` 2.8.0; `@stellar/stellar-sdk` 17.5.0 through `packages/sdk`;
   - `@tanstack/react-query` 5.108.9, `zod` 4.6.7;
   - `radix-ui` 1.9.1, `class-variance-authority` 0.7.1, `tailwind-merge` 3.7.3, `clsx` 2.1.1, `lucide-react` 1.96.0 (square caps and mitre joins);
   - dev: `eslint` 10.17.0 and `eslint-config-next` 16.5.3, `vitest` 5.1.2, `@playwright/test` 1.66.1, `@axe-core/playwright` 4.14.1; the `shadcn` CLI 4.24.1 is run with `pnpm dlx` and is not a dependency.
   - Install refuses a version with a known advisory (`pnpm audit` in the preflight), as the backend does.
2. **Routes:** the 13 guest pages, the account lookup and the Desk under `/desk`, as in the approved plan. Guest pages render on the server; the Desk is client-heavy and never indexed.
3. **Data:** server components read the API (`/v1`) for history and Stellar RPC through `packages/sdk` for live state; the browser polls with TanStack Query. Every transaction is built by `packages/sdk`, simulated, shown in a review panel, then signed by the wallet. The app never signs.
4. **Theme:** light and dark from the role tokens; a small script in `<head>` sets `data-theme` before first paint from the stored choice or `prefers-color-scheme`. No theme library.
5. **Motion:** GSAP ScrollTrigger and Lenis on the public site only; Motion inside components; every animation has a reduced-motion state and moves only `transform`, `opacity` and `clip-path`.
6. **Quality bar, every page:** checked at 390 and 1440 px, in both themes, with a keyboard, against the references in the design study; loading, empty and error states for every async view.
7. **Preflight** gains a web tier: typecheck, lint, the radius check, unit tests, the build, Playwright end-to-end tests with axe and the metadata checks in `docs/web-metadata.md`.

## Consequences

- The first build change creates `apps/web` with the shell (header, footer band, theme, tokens, fonts), the radius check and the status page, so the API path is proven before the landing page.
- `brand/fonts` are served from the app with `next/font/local`. The two films are embedded from YouTube (privacy-enhanced mode, click to load), as `docs/web-metadata.md` section 7 sets out.
- Hosting is not decided here: it needs its own record, and DNS is not touched.
- Tests stay few and strong: one end-to-end run per guest page (states, metadata, accessibility), a full lend and borrow run on a local network, and the attacks that matter (a tampered transaction review, a wrong network, a refused signature).

## Amended at scaffold, 2026-12-23

- `create-next-app` 16.5.3 wires Tailwind through `@tailwindcss/turbopack` 4.3.5, Turbopack's own loader, in place of `@tailwindcss/postcss`; we keep the generated setup.
- `eslint-config-next` 16.5.3 supports ESLint up to 9 and TypeScript below 6.1 (its `typescript-eslint` 8.77.0 peer range). The web app therefore pins `eslint` 9.39.5 and `typescript` 6.0.3, the newest releases inside those ranges; the rest of the workspace stays on TypeScript 7.1.2. Revisit when `typescript-eslint` supports 7.

## Open items

- Which wallets `defaultModules()` includes in 2.8.0, read from the installed package and listed on the Status page.
- Hosting, in its own ADR.

# ADR: A guided tour of the Desk for first-time users

- Status: Accepted
- Date: 2026-12-25
- Decided by: Signor1, 2026-12-25

## In plain words

Someone opening the Desk for the first time sees rates, a countdown and a table of auctions, with nothing telling them what any of it means or what to do first. This change adds a short guided tour. It points at each part of the Desk in turn with a sentence or two, and ends at the step a new user needs first: getting test funds. It starts by itself once, on the first visit. It can be closed at any moment and never blocks the page. A "Take a tour" button in the Desk header replays it whenever someone wants.

## Context

- The Desk (`apps/web/src/app/(desk)/desk`) has a sidebar of pages, a header with "Connect wallet", and a markets page with rates by loan length, a countdown to the next auction, a table of recent auctions and a "your positions" panel linking to the Testnet guide (`/desk/testnet`).
- The maintainer asked for a tour that runs for first-time users, a "Take a tour" button, and DeFi protocol practice.
- Directive 7 of `AGENTS.md`: a dependency only when used, pinned, and only if the platform or an existing dependency cannot do the job. Nothing in the web app draws a highlight with a positioned popover today.

## References read

| Source                                                                                                                                                                                                         | What we adopt                                                                                                                                                                                                                                                                                                                     | What we change and why                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm registry, 25 Dec 2026: `driver.js` 1.14.0 (MIT, no dependencies, 356 kB unpacked, last published 13 Nov 2026)                                                                                              | The library.                                                                                                                                                                                                                                                                                                                      | Nothing.                                                                                                                                                                                    |
| npm registry: `shepherd.js` 16.0.0 and `intro.js` 8.8.0                                                                                                                                                        | Nothing.                                                                                                                                                                                                                                                                                                                          | Both are AGPL-3.0, which would require publishing the app's source under the AGPL or buying a commercial licence.                                                                           |
| npm registry: `react-joyride` 3.2.0 (MIT, ten dependencies) and `@reactour/tour` 3.8.0 (MIT, last published May 2025, `*` dependency ranges)                                                                   | Nothing.                                                                                                                                                                                                                                                                                                                          | Ten transitive packages for the same job; unpinned ranges and no release in over a year.                                                                                                    |
| driver.js source and docs via Context7 (`/nilbuild/driver.js`): `interaction/events.ts`, `tour/highlight.ts`, theming and tour guides                                                                          | Focus is trapped inside the popover and the highlighted element; Escape, ArrowLeft and ArrowRight navigate (`allowKeyboardControl`, on by default); `aria-haspopup`, `aria-expanded` and `aria-controls` are set on the highlighted element and restored after; `popoverClass` for our own styles; `showProgress`; `onDestroyed`. | Its default popover has rounded corners and its own colours. Ours uses our tokens and radius 0.                                                                                             |
| Practitioner sources on DeFi onboarding (formo.so "DeFi user activation"; usertourkit.com "Product tours for crypto and web3 apps"; open-source requests such as Kora-Contract issue 790 and Ndi-Fi issue 115) | Keep the tour short and dismissible, never gate the app, remember that it was completed or closed, offer a replay control, skip a step whose element is missing, and lead to the first real action (for a lender or borrower, a deposit or an order).                                                                             | These are blog posts and feature requests, not studies. We found no published evidence that the large lending protocols ship tours, so this is a reasoned design, not an industry standard. |

## Options

1. **No tour; rely on the docs.** Nothing to build, but a new user has to leave the Desk to understand it.
2. **Hand-built tour from our own components.** No dependency, but focus trapping, scroll-into-view, repositioning on resize and ARIA handling would all be ours to write and test.
3. **driver.js, styled with our tokens, loaded only when the tour runs.** Chosen.

## Decision

1. **Dependency:** `driver.js` 1.14.0, exact, in `apps/web`. It is loaded with a dynamic import only when a tour starts, so no other page and no first paint carries it.
2. **Steps**, six, each one or two sentences:
   1. Welcome, centred: what the Desk is, and that it runs on Stellar Testnet.
   2. Rates by loan length: each figure is the fixed rate the last auction for that length cleared at.
   3. Next auction: when the next auction opens for orders.
   4. Recent auctions: what each past auction cleared at and how much it matched.
   5. Connect wallet: needed to lend or borrow.
   6. Your positions: start by getting test funds from the Testnet guide.

   The words claim only what the Desk shows. A step whose element is not on the page is left out rather than shown pointing at nothing.

3. **When it runs:** automatically once, the first time someone opens the Desk on a device. Finishing or closing it is remembered in `localStorage` under a versioned key, and it does not start again. If storage is unavailable it does not start by itself, so it can never show on every visit. A later change of the steps raises the version and shows the new tour once.
4. **Replay:** a "Take a tour" button in the Desk header, next to "Connect wallet", at every width, with a 44 px tap target.
5. **Accessibility and motion:** keyboard control and focus trapping from driver.js; our focus ring on its buttons; text at WCAG AA in light and dark; no animation under `prefers-reduced-motion: reduce`. Focus returns to the element that started the tour when it ends.
6. **Structure:** a `features/desk` hook, `useDeskTour`, holds the logic (start, remember, replay); the steps are data in the same feature; components only call the hook.

## Consequences

- **One new dependency** with no dependencies of its own, loaded only on demand.
- **Tests:** the start rule (first visit, completed, closed, version raised, storage unavailable); each step's target exists on the Desk page; a browser check of the whole tour by keyboard at 390 and 1440 px, in light and dark, and with reduced motion.
- **Copy to keep true:** when the Desk gains order forms, the last step moves from "get test funds" to placing a first order, in the same change.

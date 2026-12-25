# ADR: Draft terms of use, privacy notice, and region blocking for the web app

- Status: Accepted
- Date: 2026-12-25
- Decided by: Signor1, 2026-12-25

## In plain words

The site gains three things:

- a Terms of Use page and a Privacy Notice page, each marked "Draft" until a lawyer has reviewed them;
- a check that refuses the app to visitors in regions under comprehensive sanctions.

The public information pages stay open everywhere, and the contracts themselves are unchanged and open to anyone. This follows what Aave and Morpho do, scaled to what Usance is today.

## Context

The legal brief (`docs/research/2026-12-24-legal-brief.md`) lists these as minimum steps before live funds. The maintainer asked for drafts now. Read on 25 Dec 2026:

- **Aave** (`aave.com/terms-of-service`, no date shown):
  - Section 2.3 names restricted regions: Belarus, Côte d'Ivoire, Crimea, Cuba, the so-called Donetsk and Luhansk People's Republics, Iran, Iraq, the Kherson region, Liberia, Libya, Myanmar, North Korea, Russia, Sudan, Syria, Venezuela, and the Zaporizhzhia region. It also covers anything OFAC, the UN Security Council, the EU or HM Treasury designates.
  - It says "We may apply these measures using region-based blocking or other technical methods".
  - It states "Aave Labs does not own, operate or control the Aave Protocol".
  - Its risk sections run from "8.1 The technology is experimental" to "8.9 Legal, regulatory and tax risk".
- **Morpho** (`morpho.org/terms-of-use`, version dated 11 Sep 2026):
  - It defines "Restricted Territories" as any territory under comprehensive or territory-wide sanctions administered by OFAC, the EU, the UN Security Council or HM Treasury.
  - It forbids using a VPN to get round them.
  - It says "The Morpho Association does not control or operate any version of any Protocol".
  - Its privacy policy is a separate page.
- **Uniswap:** its terms page refused an automated fetch, so it is not cited.
- **Next.js 16.5** (bundled docs, `file-conventions/proxy.md`): request interception is the `proxy.ts` file convention, which replaces middleware.
- **Vercel** (request-headers docs): every request carries the requester's country in `x-vercel-ip-country` (ISO 3166-1) and first-level region in `x-vercel-ip-country-region` (ISO 3166-2). No package is needed to read them.

## Options

1. **Pages only.** Too little: the brief asks for region blocking too.
2. **Pages plus IP region blocking on the app routes.** This matches Aave's stated method, needs no new dependency, and leaves the information pages readable.
3. **Option 2 plus wallet screening against a sanctions data provider.** Stronger, but it needs a paid provider and a decision on which list covers Stellar addresses. Recorded as an open item.

## Decision

Option 2.

1. **Pages:**
   - `/terms` and `/privacy`, in `features/legal`, each with a visible "Draft, not yet reviewed by counsel" status and a "Last updated" date. Both are linked from the footer.
   - **Terms** cover:
     - who runs the site;
     - that the contracts run on Stellar and the site is one way to reach them (no custody, no control of user funds; admin powers are limited to the timelock and the guardian's pause and cancel, as the legal brief lists);
     - eligibility and restricted regions, with the list taken from the sanctions programmes named in the Context;
     - risks: smart contracts, the Blend dependency, oracles, liquidation, the irreversibility of transactions, and Testnet assets having no value;
     - no advice, "as is", liability limits as placeholders for counsel, and changes to the terms.
   - **Privacy:**
     - The notice states only what the code does: the site sets no cookies and runs no analytics today, the host keeps standard request logs, and wallet addresses and transactions are public on the blockchain.
     - If analytics are added later, the notice changes in the same change.
2. **Region blocking, in `apps/web/src/proxy.ts`:**
   - It reads `x-vercel-ip-country` and `x-vercel-ip-country-region`.
   - **Blocked countries:** CU, IR, KP, SY, BY and RU.
   - **Blocked Ukrainian regions:** Crimea, Donetsk, Luhansk, Kherson and Zaporizhzhia, matched by their ISO 3166-2:UA codes. Those codes are an open item until checked against the ISO source.
   - **Scope:** it applies to the app routes (`/desk` and everything under it). The information pages, legal pages, docs and assets stay reachable, so a blocked visitor can still read why.
   - **Response:** a blocked request gets the 451 status and a page that names the reason in one sentence and links the terms.
   - **Missing headers** (local development, other hosts) mean no block. The proxy is not a security boundary for the contracts, and the terms say so.
3. **Lists in one module:** the blocked lists live in `features/legal/regions.ts` with the sanctions programme each entry comes from, and a unit test pins them.

## Consequences

- **Tests:**
  - A unit test for every blocked country and region.
  - An allowed country passes; no headers passes.
  - The information pages stay open from a blocked region.
  - A browser check at 390 px and desktop, in light and dark.
- **Honest limits:**
  - IP location can be wrong or hidden with a VPN; the terms forbid that, as Morpho's do.
  - The contracts cannot be region-blocked and are not.
- **Open items:**
  - Counsel reviews both texts and the list; the "Draft" label stays until then.
  - Check the ISO 3166-2:UA codes against the ISO source.
  - Decide on wallet screening (Option 3) and its data source.
  - Decide whether Côte d'Ivoire, Iraq, Liberia, Libya, Myanmar, Sudan and Venezuela, which Aave lists but whose programmes are not comprehensive, are added.

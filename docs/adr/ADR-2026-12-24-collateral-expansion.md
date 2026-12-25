# ADR: USDY, USDM1 and BENJI as collateral on Testnet

- Status: Accepted
- Date: 2026-12-24
- Decided by: Signor1, 2026-12-25

## In plain words

Today Usance accepts only CETES as collateral on Testnet. The tokenized assets with real scale on Stellar are Ondo's USDY, the Marshall Islands' USDM1 and Franklin Templeton's BENJI. None of them exists on Testnet. With this change we add a Testnet stand-in for each one. A stand-in carries the issuer controls the real token has (approval, freeze, clawback), so the locker is tested against the real behaviour. Each is priced by a labelled test value feed inside a band, never by an exchange price. A real token joins on the live network only after its issuer's terms allow it and a real value feed exists.

## Context

- Gap 4 and section 4 of `docs/research/2026-12-24-market-gaps-study.md`. Read from Horizon on 24 Dec 2026, each issuer checked against its `stellar.toml`:
  - **USDY:** 466M units. No approval needed; freeze and clawback.
  - **BENJI:** 1.07B units. Approval needed; freeze and clawback.
  - **USDM1:** about 1.08M units. No controls today, but the flags are not locked, so revocation can still be switched on.
- `ADR-2026-12-20-rwa-collateral.md` already built what these tokens need:
  - collateral moves to the locker at bid time
  - a clawback is detected and shared pro rata
  - value-feed pricing inside a band
  - 256-bit intermediate maths
- What is missing is the tokens, the feeds and each market's terms.
- The oracle guard's `Limit::Band` (`contracts/oracle_guard/src/types.rs`) is the value mode. CETES already uses it (`scripts/testnet/deploy.sh`).

## References read

| Source                                                                                     | What we adopt                                                                                    | What we change and why                                                                                              |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Horizon `/assets` and `/accounts` for the three issuers; each `stellar.toml` (24 Dec 2026) | Each stand-in copies its token's flags exactly, and its decimals (7, as Stellar classic assets). | Nothing.                                                                                                            |
| `ADR-2026-12-20-rwa-collateral.md` decisions 1 to 5 and "Found while building"             | Locker custody, clawback sharing, band pricing, approved buyers for an approval-only token.      | Nothing. This ADR adds markets only.                                                                                |
| Aave Horizon `docs/Horizon/Aave_Horizon_overview.md` (as cited in the RWA ADR)             | Band parameters per asset (`maxExpectedApy`, tolerance, `maxDiscount`).                          | We set them per stand-in from the real fund's published behaviour (below), as Testnet proposals, not a risk review. |

## Options

1. **Wait until the issuers deploy on Testnet.** None has, and no date is known.
2. **Plain test tokens with no issuer controls.** They would test none of the risks these assets carry. Rejected.
3. **Stand-ins with the real flags, priced by a labelled test value feed in band mode.** Chosen.

## Decision

1. **Three Testnet classic assets from a Usance test issuer, codes `tUSDY`, `tUSDM1` and `tBENJI`:**
   - `tUSDY`: revocable and clawback.
   - `tBENJI`: approval required, revocable and clawback. Our locker and keeper are approved; a test buyer is approved and another is not.
   - `tUSDM1`: no flags.
   - The `t` prefix and each toml's description say these are Testnet stand-ins, not the issuers' tokens.
2. **A test value feed, new contract `test_value_feed`:**
   - It is SEP-40 compatible (`lastprice`, `decimals`) and its admin sets prices.
   - It is used only for the stand-ins, with the guard in `Band` mode and quorum 1.
   - It is never deployed outside Testnet; the deploy script refuses any other network passphrase.
3. **Band parameters per stand-in** (Testnet proposals):
   - `tUSDY`: value accrues, so `growth_bps` 600, tolerance 100, discount 300.
   - `tUSDM1`: par, so growth 0, tolerance 50, discount 200.
   - `tBENJI`: par fund, so growth 0, tolerance 50, discount 200.
4. **Markets:** one market per stand-in against USDC, through the timelock, on the calendars in `ADR-2026-12-24-auction-frequency.md`. The site shows each one with a "Testnet stand-in" label beside its logo.
5. **Live network, recorded here and not built:**
   - Each real token is listed only after three conditions hold:
     - The issuer's terms allow a lending contract to hold it (legal brief).
     - A real value feed exists.
     - For BENJI, the issuer approves the locker and at least one buyer.
   - Collateral is identified by contract address only. The imitation issuers found on 24 Dec 2026 are listed in the study.

## Consequences

- **Tests:**
  - Every case in the RWA ADR's test table, run once per stand-in.
  - A `tBENJI` buyer who is not approved is refused, and the purchase is undone.
  - `tUSDM1` behaves as a plain token.
  - The test feed's deploy script refuses a live-network passphrase.
  - Then one loan per stand-in on Testnet: bid, clear, settle and repay, plus one sale.
- **One more contract,** test-only, kept out of the audit scope and out of every live deployment.
- **Imagery:** the site's asset logos for these tokens carry the Testnet label. The real issuers' logos appear only in the marquee, where the data is real.

## Open items

- Whether RedStone or Chainlink publish a value feed for USDY, USDM1 or BENJI on Stellar Testnet. If one does, it replaces the test feed for that token.
- How BENJI and USDY pay yield (rebasing, price accrual or distribution), and whether a borrower whose tokens sit in the locker would receive it. This carries over from the RWA ADR.
- The issuers' terms on contracts holding their tokens. This is in the legal brief.

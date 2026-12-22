# ADR: Auction calendar

- Status: Accepted
- Date: 2026-12-22
- Decided by: Signor1, 22 Dec 2026

## In plain words

Today every auction is started by the admin: a person queues it in the timelock, waits, then runs it. With weekly auctions in three tenors per collateral, that is dozens of manual steps a month and an auction that opens late whenever the person is busy. With this change governance approves two separate things through the same timelock: a market's terms (margins, limits, fees), which it can tighten at any time, and a calendar that says only when that market's auctions happen. When a date comes, anyone may open the auction, and in practice our keeper does. The auction takes the market's terms as they stand at that moment and checks the price guard is working, so no auction ever starts on old terms or a broken price.

## Context

- PRD section 6 (auction flow), FR-1 (a registry of collateral listings, tenors, fee rates and caps, never built), FR-2 (`create_auction`), section 10 (tenors 7, 28 and 91 days, a 20-hour commit and a 4-hour reveal window), section 12 (new auctions are pausable), G2.
- `contracts/auction/src/contract.rs`: `create_auction` is `#[only_admin]` and `#[when_not_paused]`, and its admin is the timelock (`ADR-2026-12-21-timelock.md`).
- Found while writing this: `validate` does not check `config.oracle`, and every price is then read through it (`read_price(e, &config.oracle, ...)` in the auction, `guarded_price` with the series' copy in the locker). A config naming any other contract as its oracle would be accepted. Today that needs the admin through the timelock; it is fixed here because the calendar must not inherit it.
- The maintainer asked that no step of the normal flow wait on a person, that terms be current when each auction starts, and that security not be traded for it.

## References read

| Source (file and function, at commit)                                                                                                                      | What we adopt                                                                                                                                  | What we change and why                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Term Finance `TermInitializer.sol` `setupTerm`, `setupAuction` (`onlyRole(INITIALIZER_APPROVAL_ROLE)`); `TermAuction.sol` `completeAuction` (at `83584db`) | Each auction fixes its terms when it is set up, and they do not change while it runs.                                                          | Term sets up every auction through a privileged role, the manual step we remove.                                              |
| Notional v3 `InitializeMarketsAction.sol` `initializeMarkets`, `auth:none` (at `ae20d99`)                                                                  | Anyone opens the next markets on a fixed time grid, reading governance's parameters as they stand at that moment (`_getGovernanceParameters`). | Notional rolls every market of a currency at once; we open one auction per slot, so a missed slot never blocks the next.      |
| Pendle `PendleYieldContractFactoryUpg.sol` `createYieldContract`, `PendleMarketFactoryV7Upg.sol` `createNewMarket` (at `82e69f0`)                          | Anyone creates, only on the owner's grid (`expiry % expiryDivisor == 0`) and once per expiry.                                                  | Pendle lets anyone pick the asset; here governance fixes the market.                                                          |
| Morpho Blue `src/Morpho.sol` `createMarket`, `enableIrm`, `enableLltv` (at `0190874`)                                                                      | Governance enables what is allowed (`onlyOwner`); anyone instantiates it, once (`MARKET_ALREADY_CREATED`).                                     | Nothing.                                                                                                                      |
| Yield v2 `src/Cauldron.sol` `addSeries` (`auth`) (at `a8c7587`); Ribbon v2 `RibbonThetaVault.sol` `rollToNextOption` (`onlyKeeper`) (at `9a7c788`)         | Nothing.                                                                                                                                       | Governance-only series, or a weekly roll reserved to one keeper key: either stops when one party does, against PRD section 4. |
| Gnosis EasyAuction `EasyAuction.sol` `initiateAuction` (public) (at `e5ec2e6`)                                                                             | Nothing.                                                                                                                                       | Anyone may start any auction on any terms; for loans against collateral the terms are governance's.                           |
| MakerDAO `ds-pause` `pause.sol` `exec` (no auth after `eta`) (at `0763eaf`); Blend v2 `backstop/src/contract.rs` `distribute` (no auth) (at `0bf9b74`)     | A delayed change anyone may carry out once ready; a recurring time-based call anyone may make, on Stellar.                                     | Nothing.                                                                                                                      |

## Options

1. **The admin creates each auction through the timelock** (today). Manual.
2. **The keeper executes queued timelock calls.** A person still queues every auction.
3. **Anyone creates any auction** (EasyAuction). No governance over terms; rejected.
4. **A calendar that stores full auction configs for its whole run.** Automatic, but every auction would start on terms fixed weeks before; rejected for that reason.
5. **Governed market terms, read live, plus a calendar of times only, opened by anyone** (Notional's live parameters, Morpho Blue's enable-then-instantiate).

## Decision

Option 5.

1. **Markets.** `set_market(market)`, admin only (so through the timelock), stores the terms for one (purchase token, collateral token, tenor): margins, bond, fee, minimum order and funding, rate cap, repurchase window, liquidation parameters. The price oracle is not a term: the auction stores the guard's address once, at construction, and every auction uses it. `pause_market` (guardian or admin) stops new auctions of one market at once; only the admin resumes.
2. **Calendars hold times only.** `add_schedule(market, first_commit_start, every, commit_for, reveal_for, open_ahead, slots)`, admin only. `slots` is at most 26 (half a year of weekly auctions), so a calendar lapses unless governance renews it.
3. **`open_scheduled(schedule_id, slot)`, anyone, `#[when_not_paused]`.** Refused unless the calendar is active, the market exists and is not paused, `slot < slots`, the slot is unopened, `now ≥ commit_start(slot) − open_ahead`, the slot's commit window has not ended (a missed slot is skipped, never opened late with a shortened window), and the guard returns a price for the collateral and the purchase token at that moment. It builds the config from the market's terms as they stand now and the slot's times, runs `validate`, and creates the auction exactly as `create_auction` does. From then on that auction's terms are fixed, so no one's committed order changes under them.
4. **`end_schedule(schedule_id)`**, admin or guardian. Ending a calendar or pausing a market never touches an auction already opened.
5. **The oracle gap closes everywhere.** `create_auction` takes no oracle either; one-off auctions also use the stored guard.
6. **Off chain.** The keeper gains an `openScheduled` job, alerts when a slot is due and unopened, and keeps markets, calendars and opened-slot markers in its rent set; the indexer folds the new events; the SDK is regenerated.

## Threats and answers

| Threat                                                            | Answer                                                                                                                                                                                       |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An auction starts on terms set weeks earlier                      | Terms are read from the market record at the moment of opening; governance changes them once and every later auction follows.                                                                |
| An auction starts while prices are broken                         | Opening requires a price from the guard for both tokens; a paused or stale source refuses it. Prices themselves are already read live at commit, reveal and liquidation, never stored ahead. |
| A stolen admin key, or a bad proposal, schedules harmful auctions | It still passes the timelock's delay, in which the guardian can cancel it; the guardian can also pause the market or end the calendar at once. The oracle can no longer be swapped at all.   |
| One approval now produces many auctions                           | At most 26 slots; terms stay live and pausable per market; the calendar itself carries no money-moving parameters.                                                                           |
| Someone opens slots early, twice, late, or out of order           | The time window, one-per-slot marker and `validate` refuse it; opening order changes nothing but auction ids.                                                                                |
| Someone front-runs or griefs `open_scheduled`                     | The caller chooses only the calendar and slot; the result is identical whoever calls, so there is nothing to win, and spam is limited to one auction per slot.                               |
| The keeper is down                                                | Anyone else may open; if nobody does, the slot is skipped and health reports it. Funds are never at risk, only an auction is missed.                                                         |
| Terms change between opening and clearing                         | They cannot: each auction keeps the terms it opened with, as Term's do.                                                                                                                      |
| Storage growth                                                    | Bounded by slots; markets, calendars and markers are shared records whose rent the keeper pays.                                                                                              |

## Consequences

- **Tests, red then green, including attacks.** Each refusal in decision 3 at its boundary second; a term changed by governance between two slots appears in the second auction and not the first; a paused source refuses an opening; ending a calendar or pausing a market leaves an open auction able to clear, settle and refund; a stranger cannot set a market, add, end or resume; the guardian can end and pause but not add or resume; `create_auction` no longer accepts an oracle; 27 slots are refused; two keepers race to open one slot on the local network and one auction results. Then on Testnet, through the timelock, with the keeper opening every auction.
- **Interface and storage change.** The auction gains market and calendar functions, views, records and events, and loses the oracle field from callers' configs. The contracts have no upgrade function, so Testnet gains this through a fresh deployment after the running lifecycle test ends; whether contracts should become upgradeable is a separate decision with its own ADR.

## Built (22 Dec 2026)

- **Contract.** The auction takes the guard at construction (`oracle`); `create_auction(terms, window)` and every calendar auction use it, and no caller can name a price source. The failing test came first: before the change an auction accepted another oracle. `set_market`, `pause_market` (admin or guardian), `resume_market` and `add_schedule` (admin), `end_schedule` (admin or guardian), `open_scheduled` (anyone), and the views `market`, `schedule`, `opened`, `oracle`. Opening is allowed from `commit_start − open_ahead` up to, not at, `commit_start`; `open_ahead` is at most `every`; at most 26 slots. The auction Wasm grew from 55 KB to 66 KB.
- **Tests.** Six calendar tests cover each refusal at its boundary second, live terms (a change between two slots reaches only the second), a refused price, pause and end leaving an open auction able to clear and refund, and who may call what. Fourteen faults planted in the contract each fail one of them. The recorded market run now sets a market, opens a slot, ends one calendar, keeps another and changes terms while paused; all 19 auction events must fire.
- **Indexer.** Migration `2026-12-22-calendar` adds `market_terms`, `calendars` and `calendar_slots`, folded from the new events and checked against the contracts' own views; five planted faults each fail the test.
- **Keeper.** An `openScheduled` job, after sale restarts and before clearing, opens the next slot that has not started, moves on when the chain says a slot is opened or missed, reports a refused price as a health problem, and keeps markets, calendars and opened-slot markers in its rent set; the derived keys match the recorded run.
- **Local network.** The guard there has no price source, so both keepers refused to open the calendar's auction in simulation, paid nothing, and health reported it: the safety check working on a real network. Opening with a working price is shown by the contract tests and will be shown on Testnet.
- **Testnet tooling.** `deploy.sh` passes the guard to the auction; `create-auction.sh` takes terms and a window; `add-calendar.sh` sets a market and adds a calendar through the timelock. The fresh deployment follows once the running lifecycle test ends.

## Open items

- The first markets' terms and calendars (start dates, tenors per collateral, `open_ahead`), to be set with the maintainer.
- The Mainnet timelock delay: 120 ledgers suits Testnet; a calendar or a change of terms on Mainnet needs a delay long enough for users and the guardian to react.

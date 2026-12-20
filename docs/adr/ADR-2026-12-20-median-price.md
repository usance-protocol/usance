# ADR: Median price from independent sources

- Status: Proposed
- Date: 2026-12-20
- Decided by: Signor1

## In plain words

Today the guard believes one price feed. If that feed is wrong, everything built on it is wrong. This record changes the guard to ask three unrelated providers and use the middle answer. One broken or dishonest provider can then no longer move our price: whatever it says, the middle answer still lies between the two honest ones. If too few providers answer, or they disagree too much, the guard gives no price at all.

## Context

`ADR-2026-12-19-liquidation-oracle-guard.md` built a guard over a single SEP-40 feed. The candidates are those on Stellar's oracle providers page (https://developers.stellar.org/docs/data/oracles/oracle-providers). Each contract below was called on 20 Dec 2026 with read-only simulations.

| Provider  | Interface                                              | Testnet                                      | Mainnet                            | Updates                                     |
| --------- | ------------------------------------------------------ | -------------------------------------------- | ---------------------------------- | ------------------------------------------- |
| Reflector | SEP-40, 14 decimals                                    | XLM, BTC, ETH, USDC, EURC; gold on fiat feed | XLM, USDC, EURC; gold on fiat feed | every 300 seconds                           |
| Chainlink | `latest_round(data_id, decimals)`, 18 decimals         | XLM, BTC, ETH, USDC, EURC, XAUM (gold)       | same list                          | on a 0.5% move (XAUM 0.1%), or 24 hours     |
| RedStone  | SEP-40 contract, or one contract per asset; 8 decimals | XLM, USDC; BTC and ETH as single contracts   | XLM, USDC, EURC, XAUM              | Testnet 0.5% or 24 h; Mainnet set per asset |
| Band      | `get_reference_data`                                   | listed contract does not exist               | XLM, USDC; no EUR or EURC          | not checked                                 |
| DIA       | `get_value`                                            | listed contract does not exist               | none listed                        | not checked                                 |
| Pyth      | signed update, verified on chain                       | verifier listed, not called                  | verifier listed, not called        | when someone submits one                    |

Prices read in one sitting, in US dollars:

| Asset and network | Reflector | Chainlink | RedStone  |
| ----------------- | --------- | --------- | --------- |
| XLM, Testnet      | 0.11711   | 0.11727   | 0.11741   |
| BTC, Testnet      | 46,496.11 | 46,389.92 | 46,405.46 |
| ETH, Testnet      | 1,539.12  | 1,537.80  | 1,535.29  |
| Gold, Testnet     | 3,689.46  | 3,683.01  | none      |
| EURC, Testnet     | 1.06632   | 1.06635   | none      |
| XLM, Mainnet      | 0.11721   | 0.11743   | 0.11720   |
| EURC, Mainnet     | 1.06715   | 1.06623   | 1.06639   |
| Gold, Mainnet     | 3,668.45  | 3,683.005 | 3,683.005 |
| USDC, Mainnet     | 1.00061   | 0.99988   | 0.99982   |

Facts that shape the design:

- Chainlink's proxy is not SEP-40. It returns an `I256`. Its documentation says to request 18 decimals, and to compare the timestamp with the feed's heartbeat.
- RedStone serves Testnet BTC and ETH from one contract per asset (`read_price_and_timestamp`), which is not SEP-40: the price is a `U256` and the timestamp is in **milliseconds**, where every other source here uses seconds.
- Chainlink and RedStone gave the same Mainnet gold price to the last digit. They may take it from the same place, in which case they count as one source, not two.
- Reflector's gold is spot gold (`XAU`), while the other two price the XAUM token. They can drift apart for real.
- RedStone's `price(asset, timestamp)` answers only for an exact update time (`redstone-sep-40/src/lib.rs`), so the guard's present drop check cannot work on it.
- A push feed is silent while the price moves less than its threshold. A price that is 20 hours old from Chainlink is normal, and means "within about 0.5%".
- Pyth needs a paid subscription after a 14-day trial, and someone to submit each update. It is left out for that reason, not for quality.

## Options

1. **One feed.** What we have. One failure is a wrong price.
2. **Average of several.** One provider reporting 100 dollars for a 1 dollar asset moves the average far from 1. Rejected.
3. **Median of three, with a quorum and a limit on disagreement.** Chosen.

Where each rule comes from, read in source:

| Rule                                  | Reference                                                                                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Median of several prices              | MakerDAO `median.sol`; Chainlink `OCR2Aggregator.sol`                                                                                                       |
| A minimum number of prices            | MakerDAO's `bar`; Chainlink's "too few values to trust median"                                                                                              |
| No price when sources disagree        | Venus `ResilientOracle.sol` reverts unless two of its three sources agree within a bound; Liquity v1 `PriceFeed.sol` allows 5% between its two              |
| Cap on growth                         | Aave's `PriceCapAdapterBase.sol`                                                                                                                            |
| The cautious one of two middle prices | **Ours.** With an even count Chainlink takes the upper one. We take the one that values the collateral lower: the lower for collateral, the higher for USDC |

Blend's example `oracle-aggregator` uses one source per asset with a limit on change between updates, which is what our single-feed guard does today.

## Decision

Sources: **Reflector (its exchange feed; its fiat feed only for gold), Chainlink and RedStone.** Three different operators.

### How a price is made

For each token the admin stores a list of one to five sources. Each has a kind (SEP-40, Chainlink, or RedStone single asset), a contract, an asset key, the expected decimals and its own maximum age. The token also has a quorum, a spread limit and the growth cap that exists today.

1. Ask every source. A source is dropped for this read if it fails, has different decimals, is zero or negative, is too old, or is dated in the future.
2. Convert the rest to 14 decimals, rounding down.
3. Fewer than the quorum left: no price, error `Unavailable`.
4. Take the median. With an even number, take the middle price that values the collateral lower: the lower one for the collateral token, the **higher** one for USDC, because its price is divided by.
5. Count the sources within the spread limit of the median. Fewer than the quorum: no price, error `Deviated`.
6. Apply the growth cap.

With three sources and a quorum of two:

| Situation                     | Result                                           |
| ----------------------------- | ------------------------------------------------ |
| All agree                     | Median                                           |
| One is hacked, high or low    | Median of the three, between the two honest ones |
| One is down                   | The lower of the other two, if they agree        |
| One is down and one is hacked | No price                                         |
| Two are down                  | No price                                         |
| Two are hacked and agree      | Wrong price. This is the limit of the design     |

### Quote token

The guard stops assuming USDC is worth one dollar. USDC gets its own sources, and the result is the collateral's median divided by USDC's median. All three providers price USDC on both networks.

### The drop breaker is removed

The single-feed guard refuses a price that fell more than a limit within a window. With one source that was the only defence against a false crash. With three it is the wrong tool: the median already absorbs one false crash, while in a real crash, when all sources agree, the breaker would stop liquidations at the moment lenders need them. The guardian's pause stays.

### Collateral

Five kinds of collateral instead of one. Each auction still has exactly one, so this needs configuration and no new contract code.

| Collateral | Testnet sources                           | Token used on Testnet          | Mainnet sources                            |
| ---------- | ----------------------------------------- | ------------------------------ | ------------------------------------------ |
| XLM        | Reflector, Chainlink, RedStone            | Native XLM                     | All three                                  |
| BTC        | Reflector, Chainlink, RedStone            | Our own, labelled a test token | Depends on the token, see below            |
| ETH        | Reflector, Chainlink, RedStone            | Our own, labelled a test token | Depends on the token, see below            |
| Gold       | Reflector and Chainlink, both must answer | Our own, labelled a test token | XAUM: all three, but see the warning above |
| EURC       | Reflector and Chainlink, both must answer | Circle's Testnet EURC          | All three                                  |

The app must say plainly which collateral has two sources and which tokens are ours. Test tokens have real live prices and no value.

On Mainnet a wrapped token must be priced as itself, not as the coin it stands for: valuing a wrapped bitcoin at the bitcoin price hides the day the wrapper fails. No BTC or ETH token on Stellar with three sources was found, so neither is proposed for Mainnet.

Tokenized real-world assets such as CETES and USTRY are covered by `ADR-2026-12-20-rwa-collateral.md`. They are priced by the fund's published value inside a band, not by this median. An earlier draft of this record said they had no source on Testnet. That was wrong: RedStone prices CETES there.

The interface other contracts call does not change, so neither the auction nor the locker is touched.

`set_feed` is replaced by one function that sets all of a token's sources, and it refuses a list that does not give a price at that moment, a quorum below two, or the same contract twice. The one exception to the quorum is a value feed with a band, defined in the real-world assets record.

## Consequences

- Each price costs up to six source reads instead of three, inside `commit_bid`, `reveal`, `withdraw_collateral` and the start and restart of a sale.
- The spread limit must be wider than the providers' own thresholds, or normal silence looks like disagreement.
- A hacked provider that burns the compute budget fails the whole transaction, because Soroban does not let a caller recover from that. It can stop our price, not move it, until the admin removes it.
- The different contract check stops an obvious mistake. It cannot prove two providers do not share an upstream exchange.

## Tests planned

One test per row of the situation table, with the hacked source at both extremes; exact boundaries for age, spread and quorum; each provider's decimals and time unit, including an `I256` and a `U256` too large for `i128`; a source that traps; a USDC depeg; an even count on the USDC side, which must round the other way. A property test: with three sources and one arbitrary liar, the price never leaves the range of the two honest ones. Planted bugs as before. Then a Testnet run against the three live providers, for all five kinds of collateral.

## Found while building (20 Dec 2026)

Choices made in code that add to the decision above:

- **Every source must work and agree when the list is set**, not only enough for a price. A mistyped key would otherwise be dropped silently on every read, and three sources would really be two. During a provider's outage the admin sets a list without it.
- **The quorum must be more than half of the sources**, as well as at least two. With five sources and a quorum of two, two dishonest ones could form a price alone.
- A list holds two to five sources for now. One source becomes possible with the value mode of the real-world assets record.
- **USDC's price is rounded up** when converted to 14 decimals, not down, because it is divided by. The difference is at most one unit in the last place.
- **The growth cap applies to the collateral only.** Capping USDC would make the collateral look more valuable.
- A SEP-40 source must report `Other("USD")` as its base. Reflector's Mainnet exchange feed for Stellar assets reports the USDC token instead, so it is refused. Chainlink and RedStone's one-asset feeds have no base to check.
- The errors `Stale` and `DecimalsChanged` are gone. A source that fails a check is left out, so the caller sees `Unavailable`. A new view, `readings`, shows what each source says, for the app and for monitoring.

Guard run against the live providers: contract `CDUQJ34BM7KVXXYD5YYOMJLKOCCQL2I3ANTZZ4JVFHMDN7DJWTG5N6DH` on Testnet, a throwaway deployment, 20 Dec 2026. Prices in USDC:

| Collateral | Reflector | Chainlink | RedStone  | Guard     |
| ---------- | --------- | --------- | --------- | --------- |
| XLM        | 0.11799   | 0.11788   | 0.11800   | 0.11800   |
| BTC        | 46,842.05 | 46,878.99 | 46,744.37 | 46,845.99 |
| ETH        | 1,552.37  | 1,554.85  | 1,553.50  | 1,553.63  |
| Gold       | 3,689.46  | 3,683.01  | none      | 3,683.31  |
| EURC       | 1.06657   | 1.06635   | none      | 1.06644   |

USDC was 0.99992, 0.99995 and 0.99983, so the guard's figures are the dollar median divided by 0.99992. BTC, ETH and gold were priced for token addresses that are not deployed yet.

The deployed contract refused, in simulation: wrong decimals for Reflector and for RedStone, an unknown Chainlink id, a quorum of one, the same contract twice, bitcoin among the XLM sources, and a cap below the price.

Cost of one XLM price in USDC, six sources, from simulation: 11.5 million instructions of the 400 million a transaction may use, and 26 ledger entries of 400.

## Open items

- Spread limit and maximum ages: proposed Testnet values are 2%, 15 minutes for Reflector and 25 hours for Chainlink and RedStone. Not a risk review.
- Whether the three providers share upstream data has not been established. The gold prices suggest that at least two do for gold.
- Margins per collateral. BTC, ETH and XLM move far more than EURC and need higher ones.

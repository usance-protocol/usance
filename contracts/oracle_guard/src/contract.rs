use soroban_sdk::{contract, contractimpl, Address, Env, Symbol, Vec};
use stellar_access::access_control::{self as access_control, AccessControl};
use stellar_macros::{only_admin, only_role};
use usance_interfaces::{
    chainlink::ChainlinkProxyClient,
    oracle::{OracleError, Price, PriceOracle},
    redstone::RedStoneFeedClient,
    sep40::{Asset, PriceFeedClient},
};
use usance_math::{mul_div_ceil, mul_div_floor, rescale, MathError, Rounding, BPS};

use crate::{
    errors::Error,
    events::{PausedSet, SourcesSet},
    median::{median, MAX_SOURCES},
    storage,
    types::{Band, Feed, Limit, PriceConfig, PriceRecord, Source},
};

const PRICE_DECIMALS: u32 = 14;
const ONE: i128 = 10_i128.pow(PRICE_DECIMALS);
const YEAR: i128 = 31_536_000;
const MAX_JUMP_BPS: i128 = 1_000;

#[contract]
pub struct OracleGuard;

#[contractimpl]
impl OracleGuard {
    pub fn __constructor(e: &Env, admin: Address, guardian: Address) {
        access_control::set_admin(e, &admin);
        access_control::grant_role_no_auth(e, &guardian, &Symbol::new(e, "guardian"), &admin);
    }

    /// Sets a token's price sources and limits. All must work and agree, within a tenth of the working price they replace. Admin only.
    #[only_admin]
    pub fn set_sources(e: &Env, token: Address, config: PriceConfig) -> Result<(), Error> {
        if !is_valid(&config) {
            return Err(Error::InvalidConfig);
        }
        let readings = read_all(e, &config.sources, Rounding::Down);
        let working = config.sources.iter().all(|s| prices_in_dollars(e, &s))
            && readings.iter().all(|reading| reading.is_some());
        if !working {
            return Err(Error::SourceUnusable);
        }
        let all = config.sources.len();
        let price = median(&readings, all, config.max_spread_bps, Rounding::Up)
            .map_err(|_| Error::SourcesDisagree)?;
        let previous = storage::get_record(e, &token).and_then(|old| {
            let readings = read_all(e, &old.config.sources, Rounding::Down);
            median(
                &readings,
                old.config.quorum,
                old.config.max_spread_bps,
                Rounding::Down,
            )
            .ok()
        });
        if let Some(old) = previous {
            let allowed = mul_div_floor(old, MAX_JUMP_BPS, BPS).map_err(|_| Error::PriceJump)?;
            if price.abs_diff(old) > allowed.unsigned_abs() {
                return Err(Error::PriceJump);
            }
        }
        let within = match &config.limit {
            Limit::Cap(cap) => price <= cap.price,
            Limit::Band(band) => in_band(band, price, 0).unwrap_or(false),
        };
        if !within {
            return Err(Error::PriceOutsideLimit);
        }
        let record = PriceRecord {
            config: config.clone(),
            since: e.ledger().timestamp(),
        };
        storage::set_record(e, &token, &record);
        storage::extend_instance(e);
        SourcesSet {
            token,
            config,
            previous,
        }
        .publish(e);
        Ok(())
    }

    /// Stops or resumes prices for a token. Guardian only.
    #[only_role(caller, "guardian")]
    pub fn set_paused(e: &Env, token: Address, paused: bool, caller: Address) {
        storage::set_paused(e, &token, paused);
        storage::extend_instance(e);
        PausedSet { token, paused }.publish(e);
    }

    /// Returns the sources and limits set for a token.
    pub fn sources(e: &Env, token: Address) -> Option<PriceRecord> {
        storage::get_record(e, &token)
    }

    /// Returns what each source says now, with 14 decimals, or nothing where it fails a check.
    pub fn readings(e: &Env, token: Address) -> Vec<Option<i128>> {
        match storage::get_record(e, &token) {
            Some(record) => read_all(e, &record.config.sources, Rounding::Down),
            None => Vec::new(e),
        }
    }

    /// Returns whether prices for a token are stopped.
    pub fn is_paused(e: &Env, token: Address) -> bool {
        storage::is_paused(e, &token)
    }
}

#[contractimpl]
impl PriceOracle for OracleGuard {
    fn price(e: Env, base: Address, quote: Address) -> Result<Price, OracleError> {
        let base_usd = dollar_price(&e, &base, Rounding::Down)?;
        let quote_usd = dollar_price(&e, &quote, Rounding::Up)?;
        let value =
            mul_div_floor(base_usd, ONE, quote_usd).map_err(|_| OracleError::Unavailable)?;
        Ok(Price {
            value,
            decimals: PRICE_DECIMALS,
        })
    }
}

#[contractimpl(contracttrait)]
impl AccessControl for OracleGuard {}

// A majority quorum keeps a minority of sources from ever forming a price alone. One
// source is enough only for a fund's value, where the band stands in for the others.
fn is_valid(config: &PriceConfig) -> bool {
    let count = config.sources.len();
    let distinct = config.sources.iter().enumerate().all(|(i, source)| {
        let mut others = config.sources.iter().skip(i + 1);
        others.all(|other| other.contract != source.contract)
    });
    let below_one = |bps: u32| i128::from(bps) < BPS;
    let (least, limit_is_valid) = match &config.limit {
        Limit::Cap(cap) => (2, cap.price > 0),
        Limit::Band(band) => (
            1,
            band.value > 0 && below_one(band.tolerance_bps) && below_one(band.discount_bps),
        ),
    };
    count <= MAX_SOURCES
        && config.quorum >= least
        && config.quorum <= count
        && config.quorum > count / 2
        && distinct
        && below_one(config.max_spread_bps)
        && limit_is_valid
}

// Rounding is down for collateral and up for the token that divides it. A cap is only for
// collateral: on the dividing side it would raise the collateral's value.
fn dollar_price(e: &Env, token: &Address, rounding: Rounding) -> Result<i128, OracleError> {
    if storage::is_paused(e, token) {
        return Err(OracleError::Paused);
    }
    let record = storage::get_record(e, token).ok_or(OracleError::Unavailable)?;
    let config = &record.config;
    let readings = read_all(e, &config.sources, rounding);
    let price = median(&readings, config.quorum, config.max_spread_bps, rounding)?;
    let elapsed = e.ledger().timestamp().saturating_sub(record.since);
    let unusable = |_: MathError| OracleError::Unavailable;
    match &config.limit {
        Limit::Cap(_) if rounding == Rounding::Up => Ok(price),
        Limit::Cap(cap) => {
            Ok(price.min(grown(cap.price, cap.growth_bps, elapsed).map_err(unusable)?))
        }
        Limit::Band(band) if in_band(band, price, elapsed).map_err(unusable)? => Ok(price),
        Limit::Band(_) => Err(OracleError::Deviated),
    }
}

// Every source must price in dollars. Only SEP-40 can be asked; the other two always do.
fn prices_in_dollars(e: &Env, source: &Source) -> bool {
    match source.feed {
        Feed::Sep40(_) => {
            let base = PriceFeedClient::new(e, &source.contract).try_base();
            base == Ok(Ok(Asset::Other(Symbol::new(e, "USD"))))
        }
        Feed::Chainlink(_) | Feed::RedStone => true,
    }
}

// The source's price with 14 decimals, or nothing if any check on it fails.
fn read(e: &Env, source: &Source, rounding: Rounding) -> Option<i128> {
    let (price, timestamp) = fetch(e, source)?;
    let age = e.ledger().timestamp().checked_sub(timestamp)?;
    if age > source.max_age {
        return None;
    }
    rescale(price, source.decimals, PRICE_DECIMALS, rounding)
        .ok()
        .filter(|price| *price > 0)
}

fn read_all(e: &Env, sources: &Vec<Source>, rounding: Rounding) -> Vec<Option<i128>> {
    let mut readings = Vec::new(e);
    for source in sources {
        readings.push_back(read(e, &source, rounding));
    }
    readings
}

fn fetch(e: &Env, source: &Source) -> Option<(i128, u64)> {
    match &source.feed {
        Feed::Sep40(asset) => {
            let client = PriceFeedClient::new(e, &source.contract);
            let decimals = client.try_decimals().ok()?.ok()?;
            let latest = client.try_lastprice(asset).ok()?.ok()??;
            (decimals == source.decimals).then_some((latest.price, latest.timestamp))
        }
        Feed::Chainlink(data_id) => {
            let client = ChainlinkProxyClient::new(e, &source.contract);
            let round = client
                .try_latest_round(data_id, &source.decimals)
                .ok()?
                .ok()?;
            Some((round.answer.to_i128()?, round.timestamp))
        }
        Feed::RedStone => {
            let client = RedStoneFeedClient::new(e, &source.contract);
            let decimals = client.try_decimals().ok()?.ok()?;
            let (price, milliseconds) = client.try_read_price_and_timestamp().ok()?.ok()?;
            let price = i128::try_from(price.to_u128()?).ok()?;
            (decimals == u64::from(source.decimals)).then_some((price, milliseconds / 1_000))
        }
    }
}

// Aave's capped price adapter: the limit grows in a straight line from its snapshot.
fn grown(value: i128, growth_bps: u32, elapsed: u64) -> Result<i128, MathError> {
    let growth = i128::from(growth_bps) * i128::from(elapsed);
    let added = mul_div_floor(value, growth, BPS * YEAR)?;
    value.checked_add(added).ok_or(MathError::Overflow)
}

// The limits Aave Horizon's registry keeps for a fund: yearly growth, tolerance, discount.
fn in_band(band: &Band, price: i128, elapsed: u64) -> Result<bool, MathError> {
    let grown = grown(band.value, band.growth_bps, elapsed)?;
    let highest = mul_div_floor(grown, BPS + i128::from(band.tolerance_bps), BPS)?;
    let lowest = mul_div_ceil(band.value, BPS - i128::from(band.discount_bps), BPS)?;
    Ok(lowest <= price && price <= highest)
}

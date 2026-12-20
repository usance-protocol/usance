use soroban_sdk::{contract, contractimpl, Address, Env, Symbol, Vec};
use stellar_access::access_control::{self as access_control, AccessControl};
use stellar_macros::{only_admin, only_role};
use usance_interfaces::{
    oracle::{OracleError, Price, PriceOracle},
    sep40::{Asset, PriceFeedClient},
};
use usance_math::mul_div_floor;

use crate::{
    errors::Error,
    events::{FeedSet, PausedSet, QuoteSet},
    storage,
    types::{Feed, FeedConfig},
};

const BPS: i128 = 10_000;
const YEAR: i128 = 31_536_000;

#[contract]
pub struct OracleGuard;

#[contractimpl]
impl OracleGuard {
    pub fn __constructor(e: &Env, admin: Address, guardian: Address) {
        access_control::set_admin(e, &admin);
        access_control::grant_role_no_auth(e, &guardian, &Symbol::new(e, "guardian"), &admin);
    }

    /// Sets the feed and limits for a token. The feed must answer every check now. Admin only.
    #[only_admin]
    pub fn set_feed(e: &Env, token: Address, config: FeedConfig) -> Result<(), Error> {
        let valid = config.max_age > 0
            && config.drop_window > 0
            && config.max_drop_bps > 0
            && i128::from(config.max_drop_bps) < BPS
            && config.cap_price > 0;
        if !valid {
            return Err(Error::InvalidConfig);
        }
        let Ok(Ok(base)) = PriceFeedClient::new(e, &config.feed).try_base() else {
            return Err(Error::FeedUnusable);
        };
        let feed = Feed {
            config: config.clone(),
            base,
            cap_since: e.ledger().timestamp(),
        };
        match checked_price(e, &feed) {
            Ok(price) if price > config.cap_price => return Err(Error::PriceAboveCap),
            Ok(_) => {}
            Err(_) => return Err(Error::FeedUnusable),
        }
        storage::set_feed(e, &token, &feed);
        storage::extend_instance(e);
        FeedSet { token, config }.publish(e);
        Ok(())
    }

    /// Treats a token as worth one unit of a feed's base, such as USDC for USD. Admin only.
    #[only_admin]
    pub fn set_quote(e: &Env, token: Address, unit: Asset) {
        storage::set_quote(e, &token, &unit);
        storage::extend_instance(e);
        QuoteSet { token, unit }.publish(e);
    }

    /// Stops or resumes prices for a token. Guardian only.
    #[only_role(caller, "guardian")]
    pub fn set_paused(e: &Env, token: Address, paused: bool, caller: Address) {
        storage::set_paused(e, &token, paused);
        storage::extend_instance(e);
        PausedSet { token, paused }.publish(e);
    }

    /// Returns the feed and limits set for a token.
    pub fn feed(e: &Env, token: Address) -> Option<Feed> {
        storage::get_feed(e, &token)
    }

    /// Returns the unit a quote token is treated as.
    pub fn quote(e: &Env, token: Address) -> Option<Asset> {
        storage::get_quote(e, &token)
    }

    /// Returns whether prices for a token are stopped.
    pub fn is_paused(e: &Env, token: Address) -> bool {
        storage::is_paused(e, &token)
    }
}

#[contractimpl]
impl PriceOracle for OracleGuard {
    fn price(e: Env, base: Address, quote: Address) -> Result<Price, OracleError> {
        if storage::is_paused(&e, &base) {
            return Err(OracleError::Paused);
        }
        let feed = storage::get_feed(&e, &base).ok_or(OracleError::Unavailable)?;
        if storage::get_quote(&e, &quote).as_ref() != Some(&feed.base) {
            return Err(OracleError::Unavailable);
        }
        let price = checked_price(&e, &feed)?;
        let cap = cap_now(&e, &feed).ok_or(OracleError::Unavailable)?;
        Ok(Price {
            value: price.min(cap),
            decimals: feed.config.decimals,
        })
    }
}

#[contractimpl(contracttrait)]
impl AccessControl for OracleGuard {}

fn checked_price(e: &Env, feed: &Feed) -> Result<i128, OracleError> {
    let config = &feed.config;
    let client = PriceFeedClient::new(e, &config.feed);
    match client.try_decimals() {
        Ok(Ok(decimals)) if decimals == config.decimals => {}
        Ok(Ok(_)) => return Err(OracleError::DecimalsChanged),
        _ => return Err(OracleError::Unavailable),
    }
    let Ok(Ok(Some(latest))) = client.try_lastprice(&config.asset) else {
        return Err(OracleError::Unavailable);
    };
    if latest.price <= 0 {
        return Err(OracleError::Unavailable);
    }
    let now = e.ledger().timestamp();
    if latest.timestamp > now || now - latest.timestamp > config.max_age {
        return Err(OracleError::Stale);
    }
    let earlier = latest.timestamp.saturating_sub(config.drop_window);
    let Ok(Ok(Some(reference))) = client.try_price(&config.asset, &earlier) else {
        return Err(OracleError::Unavailable);
    };
    if reference.price <= 0 {
        return Err(OracleError::Unavailable);
    }
    let kept = BPS - i128::from(config.max_drop_bps);
    let floor = mul_div_floor(reference.price, kept, BPS).map_err(|_| OracleError::Unavailable)?;
    if latest.price < floor {
        return Err(OracleError::Deviated);
    }
    Ok(latest.price)
}

// Aave's capped price adapter: the cap grows in a straight line from its snapshot.
fn cap_now(e: &Env, feed: &Feed) -> Option<i128> {
    let elapsed = i128::from(e.ledger().timestamp().saturating_sub(feed.cap_since));
    let growth = i128::from(feed.config.cap_growth_bps).checked_mul(elapsed)?;
    let added = mul_div_floor(feed.config.cap_price, growth, BPS * YEAR).ok()?;
    feed.config.cap_price.checked_add(added)
}

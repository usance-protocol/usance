use soroban_sdk::testutils::{Address as _, Ledger as _, MockAuth, MockAuthInvoke};
use soroban_sdk::{contract, contractimpl, contracttype, Address, Env, IntoVal, Symbol, Val, Vec};
use usance_interfaces::oracle::{OracleError, Price, PriceOracleClient};
use usance_interfaces::sep40::{Asset, PriceData, PriceFeed};

use crate::{Error, FeedConfig, OracleGuard, OracleGuardClient};

const NOW: u64 = 1_800_000_000;
const DAY: u64 = 86_400;
const EUR_USD: i128 = 107_040_000_000_000;

#[contracttype]
enum Key {
    Decimals,
    At(u64),
    Last,
    Broken,
}

#[contract]
pub struct MockFeed;

#[contractimpl]
impl MockFeed {
    pub fn set(e: Env, timestamp: u64, price: i128) {
        e.storage().instance().set(&Key::At(timestamp), &price);
        e.storage().instance().set(&Key::Last, &timestamp);
    }

    pub fn set_decimals(e: Env, decimals: u32) {
        e.storage().instance().set(&Key::Decimals, &decimals);
    }

    pub fn set_broken(e: Env, broken: bool) {
        e.storage().instance().set(&Key::Broken, &broken);
    }
}

#[contractimpl]
impl PriceFeed for MockFeed {
    fn base(e: Env) -> Asset {
        Asset::Other(Symbol::new(&e, "USD"))
    }

    fn decimals(e: Env) -> u32 {
        e.storage().instance().get(&Key::Decimals).unwrap_or(14)
    }

    fn price(e: Env, _asset: Asset, timestamp: u64) -> Option<PriceData> {
        let timestamp = timestamp / 300 * 300;
        let price = e.storage().instance().get(&Key::At(timestamp))?;
        Some(PriceData { price, timestamp })
    }

    fn lastprice(e: Env, asset: Asset) -> Option<PriceData> {
        assert!(!e.storage().instance().get(&Key::Broken).unwrap_or(false));
        let last = e.storage().instance().get(&Key::Last)?;
        Self::price(e, asset, last)
    }
}

struct Setup {
    env: Env,
    guard: OracleGuardClient<'static>,
    feed: MockFeedClient<'static>,
    admin: Address,
    guardian: Address,
    eurc: Address,
    usdc: Address,
}

impl Setup {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(NOW);
        let admin = Address::generate(&env);
        let guardian = Address::generate(&env);
        let feed = MockFeedClient::new(&env, &env.register(MockFeed, ()));
        let guard = env.register(OracleGuard, (admin.clone(), guardian.clone()));
        let setup = Self {
            guard: OracleGuardClient::new(&env, &guard),
            eurc: Address::generate(&env),
            usdc: Address::generate(&env),
            env,
            feed,
            admin,
            guardian,
        };
        setup.feed.set(&(NOW - 3_600), &EUR_USD);
        setup.feed.set(&NOW, &EUR_USD);
        setup.guard.set_feed(&setup.eurc, &setup.config());
        setup.guard.set_quote(&setup.usdc, &setup.unit("USD"));
        setup
    }

    fn unit(&self, code: &str) -> Asset {
        Asset::Other(Symbol::new(&self.env, code))
    }

    fn config(&self) -> FeedConfig {
        FeedConfig {
            feed: self.feed.address.clone(),
            asset: self.unit("EUR"),
            decimals: 14,
            max_age: 900,
            max_drop_bps: 1_000,
            drop_window: 3_600,
            cap_price: EUR_USD * 12 / 10,
            cap_growth_bps: 1_000,
        }
    }

    // Publishes a steady price an hour ago and `price` now, at a new ledger time.
    fn at(&self, now: u64, before: i128, price: i128) {
        self.env.ledger().set_timestamp(now);
        self.feed.set(&(now - 3_600), &before);
        self.feed.set(&now, &price);
    }

    fn read(&self) -> Result<i128, OracleError> {
        let client = PriceOracleClient::new(&self.env, &self.guard.address);
        match client.try_price(&self.eurc, &self.usdc) {
            Ok(price) => {
                let Price { value, decimals } = price.unwrap();
                assert_eq!(decimals, 14);
                Ok(value)
            }
            Err(error) => Err(error.unwrap()),
        }
    }

    fn sign_only(&self, signer: &Address, fn_name: &str, args: Vec<Val>) {
        self.env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &MockAuthInvoke {
                contract: &self.guard.address,
                fn_name,
                args,
                sub_invokes: &[],
            },
        }]);
    }
}

#[test]
fn a_stale_future_missing_or_crashing_feed_gives_no_price() {
    let setup = Setup::new();
    assert_eq!(setup.read(), Ok(EUR_USD));
    setup.env.ledger().set_timestamp(NOW + 900);
    assert_eq!(setup.read(), Ok(EUR_USD));
    setup.env.ledger().set_timestamp(NOW + 901);
    assert_eq!(setup.read(), Err(OracleError::Stale));
    setup.env.ledger().set_timestamp(NOW - 1);
    assert_eq!(setup.read(), Err(OracleError::Stale));
    setup.env.ledger().set_timestamp(NOW);

    for price in [0, -1] {
        setup.feed.set(&NOW, &price);
        assert_eq!(setup.read(), Err(OracleError::Unavailable));
    }
    setup.feed.set(&NOW, &EUR_USD);
    setup.feed.set_decimals(&7);
    assert_eq!(setup.read(), Err(OracleError::DecimalsChanged));
    setup.feed.set_decimals(&14);
    setup.feed.set_broken(&true);
    assert_eq!(setup.read(), Err(OracleError::Unavailable));
    setup.feed.set_broken(&false);
    setup.feed.set(&(NOW + 300), &EUR_USD);
    setup.env.ledger().set_timestamp(NOW + 300);
    assert_eq!(setup.read(), Err(OracleError::Unavailable));
}

#[test]
fn a_crash_stops_prices_until_the_window_has_passed() {
    let setup = Setup::new();
    setup.at(NOW + DAY, EUR_USD, EUR_USD * 9 / 10);
    assert_eq!(setup.read(), Ok(EUR_USD * 9 / 10));
    setup.at(NOW + DAY, EUR_USD, EUR_USD * 9 / 10 - 1);
    assert_eq!(setup.read(), Err(OracleError::Deviated));
    setup.at(
        NOW + DAY + 3_600,
        EUR_USD * 9 / 10 - 1,
        EUR_USD * 9 / 10 - 1,
    );
    assert_eq!(setup.read(), Ok(EUR_USD * 9 / 10 - 1));
}

#[test]
fn a_spike_is_returned_as_the_cap_which_grows_by_its_yearly_rate() {
    let setup = Setup::new();
    let cap = EUR_USD * 12 / 10;
    setup.at(NOW, EUR_USD, cap);
    assert_eq!(setup.read(), Ok(cap));
    setup.at(NOW, EUR_USD, EUR_USD * 100);
    assert_eq!(setup.read(), Ok(cap));
    setup.at(NOW + 365 * DAY, EUR_USD, i128::MAX);
    assert_eq!(setup.read(), Ok(cap * 11 / 10));
}

#[test]
fn only_the_right_role_sets_feeds_quotes_and_pauses() {
    let setup = Setup::new();
    let stranger = Address::generate(&setup.env);
    let (env, guard) = (&setup.env, &setup.guard);
    for wrong in [&stranger, &setup.guardian] {
        let config = setup.config();
        setup.sign_only(
            wrong,
            "set_feed",
            (setup.eurc.clone(), config.clone()).into_val(env),
        );
        assert!(guard.try_set_feed(&setup.eurc, &config).is_err());
        let args = (setup.eurc.clone(), setup.unit("USD")).into_val(env);
        setup.sign_only(wrong, "set_quote", args);
        assert!(guard
            .try_set_quote(&setup.eurc, &setup.unit("USD"))
            .is_err());
    }
    env.mock_all_auths();
    for wrong in [&stranger, &setup.admin] {
        assert!(guard.try_set_paused(&setup.eurc, &true, wrong).is_err());
    }

    guard.set_paused(&setup.eurc, &true, &setup.guardian);
    assert_eq!(setup.read(), Err(OracleError::Paused));
    guard.set_paused(&setup.eurc, &false, &setup.guardian);
    assert_eq!(setup.read(), Ok(EUR_USD));

    guard.set_quote(&setup.usdc, &setup.unit("EUR"));
    assert_eq!(setup.read(), Err(OracleError::Unavailable));
    let client = PriceOracleClient::new(env, &guard.address);
    assert!(client.try_price(&setup.usdc, &setup.eurc).is_err());
}

#[test]
fn a_feed_that_cannot_pass_its_own_checks_is_refused() {
    let setup = Setup::new();
    let set = |change: fn(&mut FeedConfig)| {
        let mut config = setup.config();
        change(&mut config);
        setup.guard.try_set_feed(&setup.eurc, &config)
    };
    let refused = |error: Error| Err(Ok(error));
    assert_eq!(set(|c| c.max_age = 0), refused(Error::InvalidConfig));
    assert_eq!(set(|c| c.drop_window = 0), refused(Error::InvalidConfig));
    assert_eq!(set(|c| c.max_drop_bps = 0), refused(Error::InvalidConfig));
    assert_eq!(
        set(|c| c.max_drop_bps = 10_000),
        refused(Error::InvalidConfig)
    );
    assert_eq!(set(|c| c.cap_price = 0), refused(Error::InvalidConfig));
    assert_eq!(
        set(|c| c.cap_price = EUR_USD - 1),
        refused(Error::PriceAboveCap)
    );
    assert_eq!(set(|c| c.decimals = 7), refused(Error::FeedUnusable));
    assert_eq!(set(|c| c.drop_window = DAY), refused(Error::FeedUnusable));
    let mut config = setup.config();
    config.feed = setup.eurc.clone();
    assert_eq!(
        setup.guard.try_set_feed(&setup.eurc, &config),
        refused(Error::FeedUnusable)
    );
    assert_eq!(
        setup.guard.feed(&setup.eurc).unwrap().config,
        setup.config()
    );
}

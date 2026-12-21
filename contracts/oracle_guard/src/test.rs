use proptest::prelude::*;
use soroban_sdk::testutils::{Address as _, Events as _, Ledger as _, MockAuth, MockAuthInvoke};
use soroban_sdk::{
    contract, contractimpl, contracttype, vec, Address, BytesN, Env, Event as _, IntoVal, Symbol,
    TryFromVal, Val, I256, U256,
};
use usance_interfaces::chainlink::{ChainlinkProxy, Round};
use usance_interfaces::oracle::{OracleError, PriceOracleClient};
use usance_interfaces::redstone::RedStoneFeed;
use usance_interfaces::sep40::{Asset, PriceData, PriceFeed};

use crate::events::SourcesSet;
use crate::{Band, Cap, Error, Feed, Limit, OracleGuard, OracleGuardClient, PriceConfig, Source};

const NOW: u64 = 1_800_000_000;
const DAY: u64 = 86_400;
const FAST: u64 = 900;
const SLOW: u64 = 25 * 3_600;
const CENT: i128 = 1_000_000_000_000;
const DOLLAR: i128 = 100 * CENT;

#[contracttype]
enum Key {
    Price,
    Time,
    Decimals,
    Base,
    Down,
}

fn stored<T: TryFromVal<Env, Val>>(e: &Env, key: Key) -> T {
    assert!(!e.storage().instance().get(&Key::Down).unwrap_or(false));
    e.storage().instance().get(&key).unwrap()
}

#[contract]
struct Reflector;

#[contractimpl]
impl PriceFeed for Reflector {
    fn base(e: Env) -> Asset {
        stored(&e, Key::Base)
    }

    fn decimals(e: Env) -> u32 {
        stored(&e, Key::Decimals)
    }

    fn lastprice(e: Env, _asset: Asset) -> Option<PriceData> {
        Some(PriceData {
            price: stored(&e, Key::Price),
            timestamp: stored(&e, Key::Time),
        })
    }
}

#[contract]
struct Chainlink;

#[contractimpl]
impl ChainlinkProxy for Chainlink {
    fn latest_round(e: Env, _data_id: BytesN<32>, decimals: u32) -> Round {
        assert_eq!(decimals, 18);
        Round {
            answer: stored(&e, Key::Price),
            round_id: 1,
            timestamp: stored(&e, Key::Time),
        }
    }
}

#[contract]
struct RedStone;

#[contractimpl]
impl RedStoneFeed for RedStone {
    fn decimals(e: Env) -> u64 {
        stored(&e, Key::Decimals)
    }

    fn read_price_and_timestamp(e: Env) -> (U256, u64) {
        (stored(&e, Key::Price), stored(&e, Key::Time))
    }
}

fn cap(price: i128) -> Limit {
    Limit::Cap(Cap {
        price,
        growth_bps: 1_000,
    })
}

struct Setup {
    env: Env,
    guard: OracleGuardClient<'static>,
    admin: Address,
    guardian: Address,
    xlm: Address,
    usdc: Address,
    xlm_feeds: [Address; 3],
    usdc_feeds: [Address; 3],
}

impl Setup {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(NOW);
        let admin = Address::generate(&env);
        let guardian = Address::generate(&env);
        let guard = env.register(OracleGuard, (admin.clone(), guardian.clone()));
        let feeds = || {
            [
                env.register(Reflector, ()),
                env.register(Chainlink, ()),
                env.register(RedStone, ()),
            ]
        };
        let setup = Self {
            guard: OracleGuardClient::new(&env, &guard),
            xlm: Address::generate(&env),
            usdc: Address::generate(&env),
            xlm_feeds: feeds(),
            usdc_feeds: feeds(),
            env,
            admin,
            guardian,
        };
        for feeds in [&setup.xlm_feeds, &setup.usdc_feeds] {
            setup.put(&feeds[0], Key::Decimals, 14_u32);
            setup.put(&feeds[2], Key::Decimals, 8_u64);
            let usd = Asset::Other(Symbol::new(&setup.env, "USD"));
            setup.put(&feeds[0], Key::Base, usd);
            setup.publish(feeds, [DOLLAR; 3]);
        }
        for (token, feeds) in [
            (&setup.xlm, &setup.xlm_feeds),
            (&setup.usdc, &setup.usdc_feeds),
        ] {
            setup.guard.set_sources(token, &setup.config(feeds));
        }
        setup
    }

    fn config(&self, feeds: &[Address; 3]) -> PriceConfig {
        let source = |contract: &Address, feed, decimals, max_age| Source {
            contract: contract.clone(),
            feed,
            decimals,
            max_age,
        };
        let asset = Asset::Other(Symbol::new(&self.env, "XLM"));
        let data_id = BytesN::from_array(&self.env, &[7; 32]);
        PriceConfig {
            sources: vec![
                &self.env,
                source(&feeds[0], Feed::Sep40(asset), 14, FAST),
                source(&feeds[1], Feed::Chainlink(data_id), 18, SLOW),
                source(&feeds[2], Feed::RedStone, 8, SLOW),
            ],
            quorum: 2,
            max_spread_bps: 200,
            limit: cap(2 * DOLLAR),
        }
    }

    fn put<T: IntoVal<Env, Val>>(&self, feed: &Address, key: Key, value: T) {
        self.env.as_contract(feed, || {
            self.env.storage().instance().set(&key, &value);
        });
    }

    // Publishes 14-decimal prices at the present time, each in its provider's own format.
    fn publish(&self, feeds: &[Address; 3], prices: [i128; 3]) {
        let now = self.env.ledger().timestamp();
        let env = &self.env;
        let scaled = I256::from_i128(env, prices[1]).mul(&I256::from_i128(env, 10_000));
        self.put(&feeds[0], Key::Price, prices[0]);
        self.put(&feeds[1], Key::Price, scaled);
        let scaled = (prices[2].max(0) / 1_000_000).unsigned_abs();
        self.put(&feeds[2], Key::Price, U256::from_u128(env, scaled));
        self.put(&feeds[0], Key::Time, now);
        self.put(&feeds[1], Key::Time, now);
        self.put(&feeds[2], Key::Time, now * 1_000);
    }

    fn down(&self, feed: &Address, down: bool) {
        self.put(feed, Key::Down, down);
    }

    fn read(&self) -> Result<i128, OracleError> {
        let client = PriceOracleClient::new(&self.env, &self.guard.address);
        match client.try_price(&self.xlm, &self.usdc) {
            Ok(price) => {
                let price = price.unwrap();
                assert_eq!(price.decimals, 14);
                Ok(price.value)
            }
            Err(error) => Err(error.unwrap()),
        }
    }

    fn sign_only(&self, signer: &Address, fn_name: &str, args: soroban_sdk::Vec<Val>) {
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
fn one_hacked_or_silent_provider_never_moves_the_price_outside_the_honest_two() {
    let setup = Setup::new();
    let honest = [DOLLAR, DOLLAR + CENT];
    for liar in 0..3 {
        for (lie, expected) in [
            (1_000_000, honest[0]),
            (DOLLAR / 2, honest[0]),
            (DOLLAR * 1_000, honest[1]),
        ] {
            let mut prices = [honest[0], honest[0], honest[0]];
            prices[(liar + 1) % 3] = honest[1];
            prices[liar] = lie;
            setup.publish(&setup.xlm_feeds, prices);
            assert_eq!(setup.read(), Ok(expected));
        }

        let mut prices = [honest[0]; 3];
        prices[(liar + 1) % 3] = honest[1];
        setup.publish(&setup.xlm_feeds, prices);
        setup.down(&setup.xlm_feeds[liar], true);
        assert_eq!(setup.read(), Ok(honest[0]));
        prices[(liar + 1) % 3] = DOLLAR * 1_000;
        setup.publish(&setup.xlm_feeds, prices);
        assert_eq!(setup.read(), Err(OracleError::Deviated));
        setup.down(&setup.xlm_feeds[(liar + 1) % 3], true);
        assert_eq!(setup.read(), Err(OracleError::Unavailable));
        setup.down(&setup.xlm_feeds[liar], false);
        setup.down(&setup.xlm_feeds[(liar + 1) % 3], false);
    }
}

#[test]
fn sources_agree_up_to_the_exact_spread_limit() {
    let setup = Setup::new();
    setup.down(&setup.xlm_feeds[2], true);
    setup.publish(&setup.xlm_feeds, [DOLLAR, DOLLAR + 2 * CENT, 0]);
    assert_eq!(setup.read(), Ok(DOLLAR));
    setup.publish(&setup.xlm_feeds, [DOLLAR, DOLLAR + 2 * CENT + 1, 0]);
    assert_eq!(setup.read(), Err(OracleError::Deviated));
}

#[test]
fn a_source_that_fails_any_check_is_left_out() {
    let setup = Setup::new();
    let feeds = &setup.xlm_feeds;
    let env = &setup.env;
    let answers = || {
        let readings = setup.guard.readings(&setup.xlm);
        [0, 1, 2].map(|i| readings.get(i).unwrap())
    };
    let (good, none) = (Some(DOLLAR), None);
    assert_eq!(answers(), [good; 3]);

    env.ledger().set_timestamp(NOW + FAST);
    assert_eq!(answers(), [good; 3]);
    env.ledger().set_timestamp(NOW + FAST + 1);
    assert_eq!(answers(), [none, good, good]);
    env.ledger().set_timestamp(NOW + SLOW);
    assert_eq!(answers(), [none, good, good]);
    env.ledger().set_timestamp(NOW + SLOW + 1);
    assert_eq!(answers(), [none; 3]);
    env.ledger().set_timestamp(NOW - 1);
    assert_eq!(answers(), [none; 3]);
    env.ledger().set_timestamp(NOW);

    for price in [0, -DOLLAR] {
        setup.publish(feeds, [price; 3]);
        assert_eq!(answers(), [none; 3]);
    }
    setup.publish(feeds, [i128::MAX; 3]);
    assert_eq!(answers()[0], Some(i128::MAX));
    let beyond = U256::from_u128(env, u128::MAX).mul(&U256::from_u32(env, 2));
    setup.put(&feeds[2], Key::Price, beyond);
    assert_eq!(answers()[1..], [none; 2]);

    setup.publish(feeds, [DOLLAR; 3]);
    setup.put(&feeds[0], Key::Decimals, 7_u32);
    setup.put(&feeds[2], Key::Decimals, 18_u64);
    assert_eq!(answers(), [none, good, none]);
    setup.put(&feeds[0], Key::Price, true);
    setup.put(&feeds[1], Key::Price, true);
    setup.put(&feeds[2], Key::Price, true);
    assert_eq!(answers(), [none; 3]);
    assert_eq!(setup.read(), Err(OracleError::Unavailable));
}

#[test]
fn usdc_is_priced_too_and_every_doubt_lowers_the_collateral() {
    let setup = Setup::new();
    setup.publish(&setup.usdc_feeds, [DOLLAR / 2; 3]);
    assert_eq!(setup.read(), Ok(2 * DOLLAR));

    setup.down(&setup.usdc_feeds[2], true);
    setup.publish(&setup.usdc_feeds, [DOLLAR, DOLLAR + CENT, 0]);
    assert_eq!(setup.read(), Ok(DOLLAR * 100 / 101));
    setup.publish(&setup.usdc_feeds, [DOLLAR + CENT, DOLLAR, 0]);
    assert_eq!(setup.read(), Ok(DOLLAR * 100 / 101));

    let dust = I256::from_i128(&setup.env, DOLLAR * 10_000 + 1);
    setup.publish(&setup.usdc_feeds, [DOLLAR; 3]);
    setup.put(&setup.usdc_feeds[1], Key::Price, dust.clone());
    assert_eq!(setup.read(), Ok(DOLLAR - 1));
    setup.publish(&setup.usdc_feeds, [DOLLAR; 3]);
    setup.down(&setup.xlm_feeds[2], true);
    setup.publish(&setup.xlm_feeds, [DOLLAR + 1, DOLLAR, 0]);
    setup.put(&setup.xlm_feeds[1], Key::Price, dust);
    assert_eq!(setup.read(), Ok(DOLLAR));

    setup.down(&setup.usdc_feeds[1], true);
    assert_eq!(setup.read(), Err(OracleError::Unavailable));
}

#[test]
fn the_cap_holds_when_all_sources_spike_and_grows_by_its_yearly_rate() {
    let setup = Setup::new();
    let cap = 2 * DOLLAR;
    setup.publish(&setup.xlm_feeds, [cap; 3]);
    assert_eq!(setup.read(), Ok(cap));
    setup.publish(&setup.xlm_feeds, [cap + CENT; 3]);
    assert_eq!(setup.read(), Ok(cap));

    setup.env.ledger().set_timestamp(NOW + 365 * DAY);
    setup.publish(&setup.xlm_feeds, [1_000 * cap; 3]);
    setup.publish(&setup.usdc_feeds, [DOLLAR; 3]);
    assert_eq!(setup.read(), Ok(cap * 11 / 10));
    setup.publish(&setup.usdc_feeds, [4 * DOLLAR; 3]);
    assert_eq!(setup.read(), Ok(cap * 11 / 40));
}

#[test]
fn a_fund_value_is_used_inside_its_band_and_refused_outside_it() {
    let setup = Setup::new();
    let feeds = &setup.xlm_feeds;
    let value_mode = |change: &dyn Fn(&mut Band)| {
        let mut band = Band {
            value: DOLLAR,
            growth_bps: 1_000,
            tolerance_bps: 100,
            discount_bps: 500,
        };
        change(&mut band);
        let mut config = setup.config(feeds);
        config.sources = config.sources.slice(0..1);
        config.quorum = 1;
        config.limit = Limit::Band(band);
        config
    };
    let set = |change: &dyn Fn(&mut Band)| {
        let config = value_mode(change);
        setup.guard.try_set_sources(&setup.xlm, &config)
    };
    let says = |price: i128| {
        setup.publish(feeds, [price, 0, 0]);
        setup.publish(&setup.usdc_feeds, [DOLLAR; 3]);
        setup.read()
    };
    let outside = Err(OracleError::Deviated);

    for wrong in [
        &(|b: &mut Band| b.value = 0) as &dyn Fn(&mut Band),
        &|b| b.tolerance_bps = 10_000,
        &|b| b.discount_bps = 10_000,
    ] {
        assert_eq!(set(wrong), Err(Ok(Error::InvalidConfig)));
    }
    let far = Err(Ok(Error::PriceOutsideLimit));
    assert_eq!(set(&|b| b.value = DOLLAR * 2), far);
    assert_eq!(set(&|b| b.value = DOLLAR / 2), far);
    assert_eq!(set(&|_| {}), Ok(Ok(())));

    for (edge, beyond) in [(95 * CENT, -1), (101 * CENT, 1)] {
        assert_eq!(says(edge), Ok(edge));
        assert_eq!(says(edge + beyond), outside);
    }
    assert_eq!(says(107 * DOLLAR), outside);

    setup.env.ledger().set_timestamp(NOW + 365 * DAY);
    let highest = DOLLAR * 11 / 10 * 101 / 100;
    assert_eq!(says(highest), Ok(highest));
    assert_eq!(says(highest + 1), outside);
    assert_eq!(says(95 * CENT - 1), outside);
    assert_eq!(says(95 * CENT), Ok(95 * CENT));
    assert_eq!(set(&|b| b.value = 95 * CENT), Ok(Ok(())));
    assert_eq!(says(95 * CENT - 1), Ok(95 * CENT - 1));
}

#[test]
fn only_the_right_role_sets_sources_and_pauses_either_side() {
    let setup = Setup::new();
    let (env, guard) = (&setup.env, &setup.guard);
    let stranger = Address::generate(env);
    let config = setup.config(&setup.xlm_feeds);
    for wrong in [&stranger, &setup.guardian] {
        let args = (setup.xlm.clone(), config.clone()).into_val(env);
        setup.sign_only(wrong, "set_sources", args);
        assert!(guard.try_set_sources(&setup.xlm, &config).is_err());
    }
    let args = (setup.xlm.clone(), true, setup.guardian.clone()).into_val(env);
    setup.sign_only(&stranger, "set_paused", args);
    assert!(guard
        .try_set_paused(&setup.xlm, &true, &setup.guardian)
        .is_err());
    env.mock_all_auths();
    for wrong in [&stranger, &setup.admin] {
        assert!(guard.try_set_paused(&setup.xlm, &true, wrong).is_err());
    }

    for token in [&setup.xlm, &setup.usdc] {
        guard.set_paused(token, &true, &setup.guardian);
        assert_eq!(setup.read(), Err(OracleError::Paused));
        guard.set_paused(token, &false, &setup.guardian);
        assert_eq!(setup.read(), Ok(DOLLAR));
    }
    let client = PriceOracleClient::new(env, &guard.address);
    assert!(client.try_price(&stranger, &setup.usdc).is_err());
    assert!(client.try_price(&setup.xlm, &stranger).is_err());
}

#[test]
fn a_source_list_that_is_unsafe_or_not_working_is_refused() {
    let setup = Setup::new();
    let good = setup.config(&setup.xlm_feeds);
    let set = |change: &dyn Fn(&mut PriceConfig)| {
        let mut config = good.clone();
        change(&mut config);
        setup.guard.try_set_sources(&setup.xlm, &config)
    };
    let refused = |error: Error| Err(Ok(error));
    let invalid = refused(Error::InvalidConfig);
    assert_eq!(set(&|c| c.quorum = 1), invalid);
    assert_eq!(set(&|c| c.quorum = 4), invalid);
    assert_eq!(set(&|c| c.max_spread_bps = 10_000), invalid);
    assert_eq!(set(&|c| c.limit = cap(0)), invalid);
    assert_eq!(
        set(&|c| {
            c.sources = c.sources.slice(0..1);
            c.quorum = 1;
        }),
        refused(Error::InvalidConfig)
    );
    let repeat = |c: &mut PriceConfig, times: u32| {
        for _ in 0..times {
            let mut source = c.sources.get_unchecked(0);
            source.contract = setup.env.register(Reflector, ());
            c.sources.push_back(source);
        }
    };
    assert_eq!(set(&|c| repeat(c, 1)), invalid);
    assert_eq!(
        set(&|c| {
            repeat(c, 3);
            c.quorum = 4;
        }),
        refused(Error::InvalidConfig)
    );
    assert_eq!(
        set(&|c| c.sources.set(1, c.sources.get_unchecked(0))),
        refused(Error::InvalidConfig)
    );

    let unusable = refused(Error::SourceUnusable);
    let edit = |c: &mut PriceConfig, i: u32, change: &dyn Fn(&mut Source)| {
        let mut source = c.sources.get_unchecked(i);
        change(&mut source);
        c.sources.set(i, source);
    };
    assert_eq!(set(&|c| edit(c, 0, &|s| s.decimals = 7)), unusable);
    assert_eq!(set(&|c| edit(c, 2, &|s| s.decimals = 14)), unusable);
    assert_eq!(
        set(&|c| edit(c, 1, &|s| s.contract = setup.xlm.clone())),
        refused(Error::SourceUnusable)
    );
    let eur = Asset::Other(Symbol::new(&setup.env, "EUR"));
    let usd = Asset::Other(Symbol::new(&setup.env, "USD"));
    setup.put(&setup.xlm_feeds[0], Key::Base, eur);
    assert_eq!(set(&|_| {}), refused(Error::SourceUnusable));
    setup.put(&setup.xlm_feeds[0], Key::Base, usd);

    setup.publish(&setup.xlm_feeds, [DOLLAR, DOLLAR, DOLLAR * 2]);
    assert_eq!(set(&|_| {}), refused(Error::SourcesDisagree));
    setup.publish(&setup.xlm_feeds, [2 * DOLLAR + 1_000_000; 3]);
    assert_eq!(set(&|_| {}), refused(Error::PriceOutsideLimit));
    assert_eq!(setup.guard.sources(&setup.xlm).unwrap().config, good);
}

#[test]
fn whatever_one_provider_says_the_price_stays_between_the_other_two() {
    let setup = Setup::new();
    let lie = prop_oneof![
        any::<i128>(),
        0..4 * DOLLAR,
        DOLLAR * 95 / 100..DOLLAR * 105 / 100,
    ];
    let honest = DOLLAR / 1_000_000..=DOLLAR * 101 / 100_000_000;
    let case = (0..3_usize, lie, honest.clone(), honest, any::<bool>());
    proptest!(ProptestConfig::with_cases(512), |((liar, lie, a, b, on_usdc) in case)| {
        let (a, b) = (a * 1_000_000, b * 1_000_000);
        let mut prices = [a, b, a];
        prices[(liar + 1) % 3] = a;
        prices[(liar + 2) % 3] = b;
        prices[liar] = lie;
        setup.publish(&setup.xlm_feeds, [DOLLAR; 3]);
        setup.publish(&setup.usdc_feeds, [DOLLAR; 3]);
        let feeds = if on_usdc { &setup.usdc_feeds } else { &setup.xlm_feeds };
        setup.publish(feeds, prices);
        let price = setup.read().unwrap();
        let (low, high) = (a.min(b), a.max(b));
        if on_usdc {
            prop_assert!(price >= DOLLAR * DOLLAR / high && price <= DOLLAR * DOLLAR / low);
        } else {
            prop_assert!(low <= price && price <= high);
        }
    });
}

#[test]
fn new_sources_cannot_move_a_working_price_more_than_a_tenth() {
    let setup = Setup::new();
    let env = &setup.env;
    let fresh = [
        env.register(Reflector, ()),
        env.register(Chainlink, ()),
        env.register(RedStone, ()),
    ];
    setup.put(&fresh[0], Key::Decimals, 14_u32);
    setup.put(&fresh[2], Key::Decimals, 8_u64);
    setup.put(&fresh[0], Key::Base, Asset::Other(Symbol::new(env, "USD")));
    let replace = |price: i128| {
        setup.publish(&fresh, [price; 3]);
        setup
            .guard
            .try_set_sources(&setup.xlm, &setup.config(&fresh))
    };

    assert_eq!(replace(DOLLAR * 11 / 10 + CENT), Err(Ok(Error::PriceJump)));
    assert_eq!(replace(DOLLAR * 9 / 10 - CENT), Err(Ok(Error::PriceJump)));
    assert_eq!(
        setup.guard.sources(&setup.xlm).unwrap().config,
        setup.config(&setup.xlm_feeds)
    );
    assert_eq!(replace(DOLLAR * 11 / 10), Ok(Ok(())));
    assert_eq!(
        setup.guard.sources(&setup.xlm).unwrap().config,
        setup.config(&fresh)
    );

    for feed in &fresh {
        setup.down(feed, true);
    }
    let rescue = [
        env.register(Reflector, ()),
        env.register(Chainlink, ()),
        env.register(RedStone, ()),
    ];
    setup.put(&rescue[0], Key::Decimals, 14_u32);
    setup.put(&rescue[2], Key::Decimals, 8_u64);
    setup.put(&rescue[0], Key::Base, Asset::Other(Symbol::new(env, "USD")));
    setup.publish(&rescue, [DOLLAR * 3 / 2; 3]);
    assert_eq!(
        setup
            .guard
            .try_set_sources(&setup.xlm, &setup.config(&rescue)),
        Ok(Ok(()))
    );
    let event = env.events().all().filter_by_contract(&setup.guard.address);
    let last = event.events().last().unwrap().clone();
    let published = SourcesSet {
        token: setup.xlm.clone(),
        config: setup.config(&rescue),
        previous: None,
    };
    assert_eq!(last, published.to_xdr(env, &setup.guard.address));
}

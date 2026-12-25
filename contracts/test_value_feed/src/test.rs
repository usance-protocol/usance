use soroban_sdk::{
    testutils::{Address as _, Ledger as _, MockAuth, MockAuthInvoke},
    Address, Bytes, Env, IntoVal, Symbol,
};
use usance_interfaces::sep40::{Asset, PriceData, PriceFeedClient};

use soroban_sdk::vec;
use usance_interfaces::oracle::{OracleError, PriceOracleClient};
use usance_oracle_guard::{Band, Feed, Limit, OracleGuard, OracleGuardClient, PriceConfig, Source};

use crate::{Error, TestValueFeed, TestValueFeedClient};

fn on(network: &[u8]) -> Env {
    let env = Env::default();
    let id = env.crypto().sha256(&Bytes::from_slice(&env, network));
    env.ledger().set_network_id(id.to_array());
    env
}

#[test]
fn the_feed_cannot_be_built_off_testnet() {
    let env = on(b"Public Global Stellar Network ; September 2015");
    let admin = Address::generate(&env);
    let usd = Asset::Other(Symbol::new(&env, "USD"));
    let refused = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
        env.register(TestValueFeed, (admin, usd, 14u32));
    }))
    .expect_err("the constructor refuses a network other than Testnet");
    let message = refused
        .downcast_ref::<std::string::String>()
        .cloned()
        .unwrap_or_default();
    assert!(message.contains("Error(Contract, #1)"), "{message}");
}

#[test]
fn only_the_admin_publishes_a_positive_value_and_readers_see_its_time() {
    let env = on(b"Test SDF Network ; September 2015");
    env.ledger().set_timestamp(1_800_000_000);
    let admin = Address::generate(&env);
    let usd = Asset::Other(Symbol::new(&env, "USD"));
    let id = env.register(TestValueFeed, (admin.clone(), usd.clone(), 14u32));
    let feed = TestValueFeedClient::new(&env, &id);
    let reader = PriceFeedClient::new(&env, &id);
    let tusdy = Asset::Stellar(Address::generate(&env));
    assert_eq!(reader.base(), usd);
    assert_eq!(reader.decimals(), 14);
    assert_eq!(reader.lastprice(&tusdy), None);

    let stranger = Address::generate(&env);
    env.mock_auths(&[MockAuth {
        address: &stranger,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "set_price",
            args: (tusdy.clone(), 112_000_000_000_000i128).into_val(&env),
            sub_invokes: &[],
        },
    }]);
    assert!(feed.try_set_price(&tusdy, &112_000_000_000_000).is_err());

    env.mock_all_auths();
    assert_eq!(feed.try_set_price(&tusdy, &0), Err(Ok(Error::InvalidPrice)));
    feed.set_price(&tusdy, &112_000_000_000_000);
    assert_eq!(
        reader.lastprice(&tusdy),
        Some(PriceData {
            price: 112_000_000_000_000,
            timestamp: 1_800_000_000,
        })
    );
}

#[test]
fn the_guard_prices_a_stand_in_from_the_feed_inside_its_band_and_never_outside() {
    let env = on(b"Test SDF Network ; September 2015");
    env.mock_all_auths();
    env.ledger().set_timestamp(1_800_000_000);
    let admin = Address::generate(&env);
    let usd = Asset::Other(Symbol::new(&env, "USD"));
    let feed_id = env.register(TestValueFeed, (admin.clone(), usd, 14u32));
    let feed = TestValueFeedClient::new(&env, &feed_id);
    let guard_id = env.register(OracleGuard, (admin.clone(), Address::generate(&env)));
    let guard = OracleGuardClient::new(&env, &guard_id);
    let tusdm1 = Address::generate(&env);
    let tusdy = Address::generate(&env);
    let par = 100_000_000_000_000i128;
    feed.set_price(&Asset::Stellar(tusdm1.clone()), &par);
    feed.set_price(&Asset::Stellar(tusdy.clone()), &(112 * par / 100));
    let band =
        |token: &Address, value: i128, growth_bps: u32, tolerance_bps: u32, discount_bps: u32| {
            guard.set_sources(
                token,
                &PriceConfig {
                    sources: vec![
                        &env,
                        Source {
                            contract: feed_id.clone(),
                            feed: Feed::Sep40(Asset::Stellar(token.clone())),
                            decimals: 14,
                            max_age: 86_400,
                        },
                    ],
                    quorum: 1,
                    max_spread_bps: 200,
                    limit: Limit::Band(Band {
                        value,
                        growth_bps,
                        tolerance_bps,
                        discount_bps,
                    }),
                },
            );
        };
    band(&tusdm1, par, 0, 50, 200);
    band(&tusdy, 112 * par / 100, 600, 100, 300);
    let prices = PriceOracleClient::new(&env, &guard_id);
    assert!(prices.price(&tusdy, &tusdm1).value > par);

    feed.set_price(&Asset::Stellar(tusdm1.clone()), &(par * 90 / 100));
    assert_eq!(
        prices.try_price(&tusdy, &tusdm1).err(),
        Some(Ok(OracleError::Deviated))
    );
    feed.set_price(&Asset::Stellar(tusdm1.clone()), &par);
    env.ledger().set_timestamp(1_800_000_000 + 86_401);
    assert!(prices.try_price(&tusdy, &tusdm1).is_err());
}

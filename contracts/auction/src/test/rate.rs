use soroban_sdk::{testutils::Address as _, Address, Vec};
use usance_interfaces::auction::Observation;
use usance_rate_feed::{Error as FeedError, Index, RateFeed, RateFeedClient};

use super::setup::{Fixture, HOUR, START, UNIT};

#[test]
fn the_feed_counts_what_the_auction_cleared_and_nothing_else() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let index = Index {
        auction: fixture.client.address.clone(),
        purchase_token: fixture.usdc.clone(),
        collaterals: Vec::from_array(env, [fixture.eurc.clone()]),
        lookback: 30 * 24 * HOUR,
        weight_cap: 10_000 * UNIT,
        min_auctions: 1,
        min_volume: 0,
    };
    let feed = RateFeedClient::new(env, &env.register(RateFeed, (index,)));
    let refused = |id: u32| match feed.try_record(&id) {
        Err(Ok(error)) => error,
        _ => panic!("expected a contract error"),
    };

    let cleared = fixture.in_commit_phase();
    let failed = fixture.client.create_auction(&fixture.config());
    let cancelled = fixture.client.create_auction(&fixture.config());
    let (_, cheap) = fixture.offer(cleared, 600 * UNIT, 300);
    let (_, offer) = fixture.offer(cleared, 1_000 * UNIT, 350);
    let (_, bid) = fixture.bid(cleared, 1_000 * UNIT, 450);
    let (_, lone) = fixture.offer(failed, 1_000 * UNIT, 350);
    fixture.client.cancel_auction(&cancelled, &fixture.guardian);
    assert_eq!(refused(cleared), FeedError::NotCleared);

    fixture.in_reveal_phase();
    fixture.reveal(cleared, cheap, 300);
    fixture.reveal(cleared, offer, 350);
    fixture.reveal(cleared, bid, 450);
    fixture.reveal(failed, lone, 350);
    fixture.after_reveal();
    assert_eq!(refused(cleared), FeedError::NotCleared);
    fixture.client.clear(&cleared);
    fixture.client.clear(&failed);

    assert_eq!(
        fixture.client.observation(&cleared),
        Some(Observation {
            purchase_token: fixture.usdc.clone(),
            collateral_token: fixture.eurc.clone(),
            term_days: 28,
            reveal_end: START + 25 * HOUR,
            rate_tick: 400,
            matched: 1_000 * UNIT,
        })
    );
    assert_eq!(refused(failed), FeedError::NotCleared);
    assert_eq!(refused(cancelled), FeedError::NotCleared);
    feed.record(&cleared);
    assert_eq!(refused(cleared), FeedError::AlreadyRecorded);

    let rate = feed.term_rate(&28);
    assert_eq!(
        (rate.rate_tick, rate.volume, rate.auctions, rate.latest),
        (400, 1_000 * UNIT, 1, START + 25 * HOUR)
    );

    let other = RateFeedClient::new(
        env,
        &env.register(
            RateFeed,
            (Index {
                auction: fixture.client.address.clone(),
                purchase_token: fixture.usdc.clone(),
                collaterals: Vec::from_array(env, [Address::generate(env)]),
                lookback: 30 * 24 * HOUR,
                weight_cap: 10_000 * UNIT,
                min_auctions: 1,
                min_volume: 0,
            },),
        ),
    );
    assert_eq!(other.try_record(&cleared), Err(Ok(FeedError::WrongMarket)));
}

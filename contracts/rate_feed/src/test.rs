use soroban_sdk::{
    contract, contractimpl, contracttype, testutils::Address as _, testutils::Ledger as _, Address,
    Env, Vec,
};
use usance_interfaces::auction::{AuctionView, Observation};

use crate::{contract::is_valid, Entry, Error, Index, RateFeed, RateFeedClient, TermRate};

const NOW: u64 = 1_800_000_000;
const DAY: u64 = 86_400;
const BILLION: i128 = 1_000_000_000;

#[contracttype]
enum MockKey {
    Seen(u32),
}

#[contract]
struct MockAuction;

#[contractimpl]
impl MockAuction {
    pub fn set(env: Env, auction_id: u32, seen: Option<Observation>) {
        env.storage()
            .instance()
            .set(&MockKey::Seen(auction_id), &seen);
    }
}

#[contractimpl]
impl AuctionView for MockAuction {
    fn observation(env: Env, auction_id: u32) -> Option<Observation> {
        env.storage()
            .instance()
            .get(&MockKey::Seen(auction_id))
            .flatten()
    }
}

struct Feed {
    env: Env,
    feed: RateFeedClient<'static>,
    auction: MockAuctionClient<'static>,
    usdc: Address,
    collateral: Address,
    next: u32,
}

impl Feed {
    fn new(weight_cap: i128, min_auctions: u32, min_volume: i128) -> Self {
        let env = Env::default();
        env.ledger().set_timestamp(NOW);
        let auction = MockAuctionClient::new(&env, &env.register(MockAuction, ()));
        let usdc = Address::generate(&env);
        let collateral = Address::generate(&env);
        let index = Index {
            auction: auction.address.clone(),
            purchase_token: usdc.clone(),
            collaterals: Vec::from_array(&env, [Address::generate(&env), collateral.clone()]),
            lookback: 7 * DAY,
            weight_cap,
            min_auctions,
            min_volume,
        };
        let feed = RateFeedClient::new(&env, &env.register(RateFeed, (index,)));
        Self {
            env,
            feed,
            auction,
            usdc,
            collateral,
            next: 0,
        }
    }

    fn seen(&self, term_days: u32, rate_tick: u32, matched: i128, reveal_end: u64) -> Observation {
        Observation {
            purchase_token: self.usdc.clone(),
            collateral_token: self.collateral.clone(),
            term_days,
            reveal_end,
            rate_tick,
            matched,
        }
    }

    fn cleared(&mut self, seen: Observation) -> u32 {
        let id = self.next;
        self.next += 1;
        self.auction.set(&id, &Some(seen));
        id
    }

    fn add(&mut self, term_days: u32, rate_tick: u32, matched: i128) -> u32 {
        let id = self.cleared(self.seen(term_days, rate_tick, matched, NOW - DAY));
        self.feed.record(&id);
        id
    }

    fn rate(&self, term_days: u32) -> Result<TermRate, Error> {
        match self.feed.try_term_rate(&term_days) {
            Ok(Ok(rate)) => Ok(rate),
            Err(Ok(error)) => Err(error),
            _ => panic!("host error"),
        }
    }

    fn refused(&self, auction_id: u32) -> Error {
        match self.feed.try_record(&auction_id) {
            Err(Ok(error)) => error,
            _ => panic!("expected a contract error"),
        }
    }
}

#[test]
fn the_rate_is_the_volume_median_the_new_york_fed_describes() {
    let mut feed = Feed::new(100 * BILLION, 1, 0);
    for (tick, volume) in [(5, 10), (10, 10), (15, 10), (20, 10), (25, 60)] {
        feed.add(1, tick, volume * BILLION);
    }
    for tick in [25, 10, 20, 15] {
        feed.add(7, tick, 20 * BILLION);
    }

    assert_eq!(
        feed.rate(1),
        Ok(TermRate {
            rate_tick: 25,
            volume: 100 * BILLION,
            auctions: 5,
            latest: NOW - DAY,
        })
    );
    assert_eq!(feed.rate(7).map(|rate| rate.rate_tick), Ok(15));
    assert_eq!(feed.rate(28), Err(Error::ThinWindow));
}

#[test]
fn one_auction_cannot_outweigh_the_rest_by_size() {
    let cap = 1_000 * BILLION;
    let mut feed = Feed::new(cap, 3, 2_000 * BILLION);
    for _ in 0..3 {
        feed.add(28, 400, cap);
    }
    feed.add(28, 5_000, 1_000_000 * BILLION);
    assert_eq!(feed.rate(28).map(|rate| rate.rate_tick), Ok(400));
    assert_eq!(feed.rate(28).map(|rate| rate.volume), Ok(4 * cap));

    feed.add(28, 5_000, cap + 1);
    feed.add(28, 5_000, i128::MAX);
    assert_eq!(feed.rate(28).map(|rate| rate.rate_tick), Ok(400));
    feed.add(28, 5_000, cap);
    assert_eq!(feed.rate(28).map(|rate| rate.rate_tick), Ok(5_000));
}

#[test]
fn only_a_cleared_auction_of_this_index_is_counted_once() {
    let mut feed = Feed::new(BILLION, 1, 0);
    let never = feed.next + 50;
    assert_eq!(feed.refused(never), Error::NotCleared);

    let empty = feed.cleared(feed.seen(1, 400, 0, NOW - DAY));
    assert_eq!(feed.refused(empty), Error::NotCleared);

    let mut foreign = feed.seen(1, 400, BILLION, NOW - DAY);
    foreign.purchase_token = Address::generate(&feed.env);
    let foreign = feed.cleared(foreign);
    assert_eq!(feed.refused(foreign), Error::WrongMarket);

    let mut unlisted = feed.seen(1, 400, BILLION, NOW - DAY);
    unlisted.collateral_token = Address::generate(&feed.env);
    let unlisted = feed.cleared(unlisted);
    assert_eq!(feed.refused(unlisted), Error::WrongMarket);

    let old = feed.cleared(feed.seen(1, 400, BILLION, NOW - 7 * DAY - 1));
    assert_eq!(feed.refused(old), Error::TooOld);
    let edge = feed.cleared(feed.seen(1, 300, BILLION, NOW - 7 * DAY));
    feed.feed.record(&edge);

    let id = feed.add(1, 200, BILLION);
    assert_eq!(feed.refused(id), Error::AlreadyRecorded);
    assert_eq!(feed.refused(edge), Error::AlreadyRecorded);
    assert_eq!(feed.rate(1).map(|rate| rate.auctions), Ok(2));

    let pending = feed.next;
    feed.next += 1;
    assert_eq!(feed.refused(pending), Error::NotCleared);
    feed.auction
        .set(&pending, &Some(feed.seen(1, 900, BILLION, NOW - DAY)));
    feed.feed.record(&pending);
    assert_eq!(feed.rate(1).map(|rate| rate.auctions), Ok(3));
}

#[test]
fn the_window_keeps_recent_entries_only() {
    let mut feed = Feed::new(BILLION, 2, 0);
    let early = feed.cleared(feed.seen(1, 100, BILLION, NOW - 6 * DAY));
    feed.feed.record(&early);
    assert_eq!(feed.rate(1), Err(Error::ThinWindow));
    for tick in 0..31 {
        let reveal_end = NOW - 2 * DAY + u64::from(tick);
        let id = feed.cleared(feed.seen(1, 500 + tick, BILLION, reveal_end));
        feed.feed.record(&id);
    }
    assert_eq!(feed.feed.last_auction(&1).map(|e| e.rate_tick), Some(530));
    assert_eq!(feed.rate(1).map(|rate| rate.auctions), Ok(32));

    let older = feed.cleared(feed.seen(1, 1, BILLION, NOW - 6 * DAY - 1));
    assert_eq!(feed.refused(older), Error::TooOld);

    let middle = feed.cleared(feed.seen(1, 9_000, BILLION, NOW - 2 * DAY + 5));
    feed.feed.record(&middle);
    let rate = feed.rate(1).unwrap();
    assert_eq!((rate.auctions, rate.rate_tick), (32, 515));
    assert_eq!(
        feed.feed.last_auction(&1),
        Some(Entry {
            auction_id: 31,
            rate_tick: 530,
            matched: BILLION,
            reveal_end: NOW - 2 * DAY + 30,
        })
    );

    let same_time = feed.cleared(feed.seen(1, 700, BILLION, NOW - 2 * DAY + 30));
    feed.feed.record(&same_time);
    assert_eq!(
        feed.feed.last_auction(&1).map(|e| e.auction_id),
        Some(same_time)
    );
    let oldest = feed.cleared(feed.seen(1, 1, BILLION, NOW - 2 * DAY + 1));
    feed.feed.record(&oldest);
    assert_eq!(feed.rate(1).map(|rate| rate.auctions), Ok(32));

    feed.env.ledger().set_timestamp(NOW + 5 * DAY);
    assert_eq!(feed.rate(1).map(|rate| rate.auctions), Ok(32));
    feed.env.ledger().set_timestamp(NOW + 5 * DAY + 16);
    assert_eq!(feed.rate(1).map(|rate| rate.auctions), Ok(16));
    feed.env.ledger().set_timestamp(NOW + 6 * DAY);
    assert_eq!(feed.rate(1), Err(Error::ThinWindow));
    assert_eq!(
        feed.feed.last_auction(&1).map(|e| e.auction_id),
        Some(same_time)
    );
}

#[test]
fn a_thin_window_gives_no_rate() {
    let mut feed = Feed::new(10 * BILLION, 3, 25 * BILLION);
    feed.add(1, 400, 10 * BILLION);
    feed.add(1, 400, 100 * BILLION);
    assert_eq!(feed.rate(1), Err(Error::ThinWindow));
    feed.add(1, 400, 4 * BILLION);
    assert_eq!(feed.rate(1), Err(Error::ThinWindow));
    feed.add(1, 410, BILLION);
    assert_eq!(feed.rate(1).map(|rate| rate.volume), Ok(25 * BILLION));
}

#[test]
fn an_index_that_could_never_work_is_refused() {
    let env = Env::default();
    let usdc = Address::generate(&env);
    let token = Address::generate(&env);
    let good = Index {
        auction: Address::generate(&env),
        purchase_token: usdc.clone(),
        collaterals: Vec::from_array(&env, [token.clone()]),
        lookback: DAY,
        weight_cap: BILLION,
        min_auctions: 1,
        min_volume: 32 * BILLION,
    };
    assert!(is_valid(&good));
    let nine: [Address; 9] = core::array::from_fn(|_| Address::generate(&env));
    let broken = [
        Index {
            collaterals: Vec::new(&env),
            ..good.clone()
        },
        Index {
            collaterals: Vec::from_array(&env, [token.clone(), token.clone()]),
            ..good.clone()
        },
        Index {
            collaterals: Vec::from_array(&env, [usdc.clone()]),
            ..good.clone()
        },
        Index {
            collaterals: Vec::from_array(&env, nine),
            ..good.clone()
        },
        Index {
            lookback: 0,
            ..good.clone()
        },
        Index {
            weight_cap: 0,
            min_volume: 0,
            ..good.clone()
        },
        Index {
            weight_cap: -BILLION,
            min_volume: -32 * BILLION,
            ..good.clone()
        },
        Index {
            weight_cap: i128::MAX / 63,
            min_volume: 0,
            ..good.clone()
        },
        Index {
            min_auctions: 0,
            ..good.clone()
        },
        Index {
            min_auctions: 33,
            ..good.clone()
        },
        Index {
            min_volume: -1,
            ..good.clone()
        },
        Index {
            min_volume: 32 * BILLION + 1,
            ..good.clone()
        },
    ];
    for index in broken {
        assert!(!is_valid(&index), "{index:?}");
    }
    assert!(is_valid(&Index {
        weight_cap: i128::MAX / 64,
        min_volume: 0,
        ..good
    }));
}

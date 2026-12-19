use proptest::prelude::*;
use usance_clearing::{add_bid, add_offer, bid_fill, clear, offer_fill, Outcome, MAX_TICK};
use usance_fenwick::MemStore;

type Orders = Vec<(u32, i128)>;

fn tick() -> impl Strategy<Value = u32> {
    prop_oneof![0..8_u32, 0..=MAX_TICK, (MAX_TICK - 4)..=MAX_TICK]
}

fn amount() -> impl Strategy<Value = i128> {
    prop_oneof![1..200_i128, 1..(i64::MAX as i128 / 64)]
}

fn orders() -> impl Strategy<Value = Orders> {
    prop::collection::vec((tick(), amount()), 0..30)
}

fn run(offers: &Orders, bids: &Orders, min_funding: i128) -> Outcome {
    let mut offer_store = MemStore::new();
    let mut bid_store = MemStore::new();
    for (tick, amount) in offers {
        add_offer(&mut offer_store, *tick, *amount).unwrap();
    }
    for (tick, amount) in bids {
        add_bid(&mut bid_store, *tick, *amount).unwrap();
    }
    clear(&offer_store, &bid_store, min_funding).unwrap()
}

fn supply(offers: &Orders, rate: u32) -> i128 {
    offers
        .iter()
        .filter(|(t, _)| *t <= rate)
        .map(|(_, a)| a)
        .sum()
}

fn demand(bids: &Orders, rate: u32) -> i128 {
    bids.iter()
        .filter(|(t, _)| *t >= rate)
        .map(|(_, a)| a)
        .sum()
}

// Fills in reveal order, giving each order the amount revealed at its tick before it.
fn fills(orders: &Orders, fill: impl Fn(u32, i128, i128) -> i128) -> Vec<i128> {
    let mut revealed = std::collections::HashMap::new();
    orders
        .iter()
        .map(|(tick, amount)| {
            let offset = revealed.entry(*tick).or_insert(0_i128);
            let filled = fill(*tick, *offset, *amount);
            *offset += amount;
            filled
        })
        .collect()
}

// Tries every tick. Returns the best volume and the first and last tick that reach it.
fn brute_force(offers: &Orders, bids: &Orders) -> (i128, u32, u32) {
    let mut best = 0;
    let mut first = 0;
    let mut last = 0;
    for rate in 0..=MAX_TICK {
        let volume = supply(offers, rate).min(demand(bids, rate));
        if volume > best {
            best = volume;
            first = rate;
        }
        if volume == best {
            last = rate;
        }
    }
    (best, first, last)
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(400))]

    #[test]
    fn clearing_matches_a_search_over_every_tick(offers in orders(), bids in orders()) {
        let (best, first, last) = brute_force(&offers, &bids);
        match run(&offers, &bids, 0) {
            Outcome::Failed { matched } => {
                prop_assert_eq!(best, 0);
                prop_assert_eq!(matched, 0);
            }
            Outcome::Cleared(clearing) => {
                prop_assert_eq!(clearing.matched, best);
                prop_assert_eq!(clearing.offers.tick, first);
                prop_assert_eq!(clearing.bids.tick, last);
                prop_assert_eq!(clearing.rate_tick, (first + last) / 2);
            }
        }
    }

    #[test]
    fn both_sides_fill_exactly_the_matched_volume(offers in orders(), bids in orders()) {
        if let Outcome::Cleared(clearing) = run(&offers, &bids, 0) {
            let lent: i128 = fills(&offers, |t, o, a| offer_fill(&clearing, t, o, a).unwrap()).iter().sum();
            let borrowed: i128 = fills(&bids, |t, o, a| bid_fill(&clearing, t, o, a).unwrap()).iter().sum();
            prop_assert_eq!(lent, clearing.matched);
            prop_assert_eq!(borrowed, clearing.matched);
        }
    }

    #[test]
    fn a_marginal_fill_is_within_one_unit_of_the_exact_share(offers in orders(), bids in orders()) {
        if let Outcome::Cleared(clearing) = run(&offers, &bids, 0) {
            let sides = [
                (&offers, &clearing.offers, fills(&offers, |t, o, a| offer_fill(&clearing, t, o, a).unwrap())),
                (&bids, &clearing.bids, fills(&bids, |t, o, a| bid_fill(&clearing, t, o, a).unwrap())),
            ];
            for (orders, marginal, filled) in sides {
                for ((tick, amount), fill) in orders.iter().zip(filled) {
                    if *tick == marginal.tick {
                        let exact = amount * marginal.fill / marginal.total;
                        prop_assert!(fill >= exact && fill <= exact + 1);
                    }
                }
            }
        }
    }

    #[test]
    fn no_order_fills_at_a_rate_worse_than_its_limit(offers in orders(), bids in orders()) {
        if let Outcome::Cleared(clearing) = run(&offers, &bids, 0) {
            let lent = fills(&offers, |t, o, a| offer_fill(&clearing, t, o, a).unwrap());
            for ((tick, amount), fill) in offers.iter().zip(lent) {
                prop_assert!(fill >= 0 && fill <= *amount);
                prop_assert!(fill == 0 || *tick <= clearing.rate_tick);
            }
            let borrowed = fills(&bids, |t, o, a| bid_fill(&clearing, t, o, a).unwrap());
            for ((tick, amount), fill) in bids.iter().zip(borrowed) {
                prop_assert!(fill >= 0 && fill <= *amount);
                prop_assert!(fill == 0 || *tick >= clearing.rate_tick);
            }
        }
    }

    #[test]
    fn the_result_does_not_depend_on_reveal_order(offers in orders(), bids in orders()) {
        let reversed_offers: Orders = offers.iter().rev().cloned().collect();
        let reversed_bids: Orders = bids.iter().rev().cloned().collect();
        prop_assert_eq!(run(&offers, &bids, 0), run(&reversed_offers, &reversed_bids, 0));
    }

    #[test]
    fn the_minimum_funding_threshold_is_exact(offers in orders(), bids in orders()) {
        let (best, _, _) = brute_force(&offers, &bids);
        if best > 0 {
            prop_assert!(matches!(run(&offers, &bids, best), Outcome::Cleared(_)));
            prop_assert_eq!(run(&offers, &bids, best + 1), Outcome::Failed { matched: best });
        }
    }
}

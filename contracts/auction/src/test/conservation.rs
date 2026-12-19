use proptest::prelude::*;
use std::vec::Vec;

use super::setup::{Fixture, EUR_USD, UNIT};
use crate::{AuctionStatus, OrderStatus, Side};

#[derive(Clone, Copy, Debug)]
enum Action {
    Reveal,
    StaySilent,
    Cancel,
}

#[derive(Clone, Copy, Debug)]
enum Feed {
    Steady,
    Falls,
    Fails,
}

fn action() -> impl Strategy<Value = Action> {
    prop_oneof![
        6 => Just(Action::Reveal),
        2 => Just(Action::StaySilent),
        1 => Just(Action::Cancel),
    ]
}

fn feed() -> impl Strategy<Value = Feed> {
    prop_oneof![Just(Feed::Steady), Just(Feed::Falls), Just(Feed::Fails)]
}

fn orders() -> impl Strategy<Value = Vec<(bool, i128, u32, Action)>> {
    prop::collection::vec((any::<bool>(), 100..3_000_i128, 0..12_u32, action()), 1..14)
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(48))]

    // Whatever people do, the contract holds exactly what it still owes and nothing else.
    #[test]
    fn the_contract_always_holds_exactly_what_it_owes(orders in orders(), feed in feed()) {
        let fixture = Fixture::new();
        let id = fixture.in_commit_phase();
        let mut placed = Vec::new();
        for (is_offer, units, step, action) in orders {
            let tick = 300 + step * 50;
            let order = if is_offer {
                fixture.offer(id, units * UNIT, tick).1
            } else {
                fixture.bid(id, units * UNIT, tick).1
            };
            placed.push((order, tick, action));
        }
        for (order, _, action) in &placed {
            if matches!(action, Action::Cancel) {
                fixture.client.cancel_commit(&id, order);
            }
        }

        fixture.in_reveal_phase();
        match feed {
            Feed::Steady => {}
            Feed::Falls => fixture.oracle.set_price(&(EUR_USD * 85 / 100)),
            Feed::Fails => fixture.oracle.set_failing(&true),
        }
        for (order, tick, action) in &placed {
            if matches!(action, Action::Reveal) {
                fixture.reveal(id, *order, *tick);
            }
        }
        fixture.after_reveal();
        let status = fixture.client.clear(&id);

        let mut owed_usdc = 0;
        let mut owed_eurc = 0;
        let mut forfeited = 0;
        for (order, _, action) in &placed {
            if matches!(action, Action::Cancel) {
                continue;
            }
            let before = fixture.client.order(&id, order);
            match fixture.client.try_refund(&id, order) {
                Ok(Ok(bond)) => {
                    forfeited += bond;
                    prop_assert!(bond == 0 || before.status == OrderStatus::Committed);
                }
                _ => {
                    prop_assert_eq!(status, AuctionStatus::Cleared);
                    prop_assert_eq!(before.status, OrderStatus::Revealed);
                    owed_usdc += before.bond;
                    match before.side {
                        Side::Offer => owed_usdc += before.amount,
                        Side::Bid => owed_eurc += before.collateral,
                    }
                }
            }
        }

        prop_assert_eq!(fixture.client.reserve(&fixture.usdc), forfeited);
        prop_assert_eq!(fixture.usdc_of(&fixture.client.address), owed_usdc + forfeited);
        prop_assert_eq!(fixture.eurc_of(&fixture.client.address), owed_eurc);
        if status != AuctionStatus::Cleared {
            prop_assert_eq!(owed_usdc + owed_eurc + forfeited, 0);
        }
    }
}

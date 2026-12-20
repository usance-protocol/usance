use proptest::prelude::*;
use soroban_sdk::Address;
use std::vec::Vec;

use super::setup::{Fixture, EUR_USD, UNIT, WINDOW_END};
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
    prop_oneof![4 => Just(Feed::Steady), 1 => Just(Feed::Falls), 1 => Just(Feed::Fails)]
}

fn orders() -> impl Strategy<Value = Vec<(bool, i128, u32, Action)>> {
    let amount = prop_oneof![100..3_000_i128, Just(1_000_i128)];
    prop::collection::vec((any::<bool>(), amount, 0..4_u32, action()), 1..14)
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(64))]

    // Whatever people do, every token is in one known place and debts cover claims.
    #[test]
    fn no_token_is_created_lost_or_left_unowned(
        orders in orders(),
        feed in feed(),
        settle_backwards in any::<bool>(),
        repaid_percent in prop_oneof![Just(0_i128), Just(37), Just(100)],
        price_percent in 20_i128..120,
    ) {
        let fixture = Fixture::new();
        let id = fixture.in_commit_phase();
        let mut placed = Vec::new();
        for (is_offer, units, step, action) in orders {
            let tick = 300 + step * 50;
            let amount = units * UNIT + i128::from(step);
            let (owner, order) = if is_offer {
                fixture.offer(id, amount, tick)
            } else {
                fixture.bid(id, amount, tick)
            };
            placed.push((owner, order, tick, action));
        }
        for (_, order, _, action) in &placed {
            if matches!(action, Action::Cancel) {
                fixture.client.cancel_commit(&id, order);
            }
        }
        placed.retain(|(_, _, _, action)| !matches!(action, Action::Cancel));

        fixture.in_reveal_phase();
        match feed {
            Feed::Steady => {}
            Feed::Falls => fixture.oracle.set_price(&(EUR_USD * 85 / 100)),
            Feed::Fails => fixture.oracle.set_failing(&true),
        }
        for (_, order, tick, action) in &placed {
            if matches!(action, Action::Reveal) {
                fixture.reveal(id, *order, *tick);
            }
        }
        fixture.oracle.set_failing(&false);
        fixture.after_reveal();
        let status = fixture.client.clear(&id);
        if settle_backwards {
            placed.reverse();
        }

        let mut lent = 0;
        let mut borrowed = 0;
        let mut forfeited = 0;
        let mut lenders: Vec<Address> = Vec::new();
        let mut borrowers: Vec<Address> = Vec::new();
        for (owner, order, _, _) in &placed {
            let before = fixture.client.order(&id, order);
            if status == AuctionStatus::Cleared && before.status == OrderStatus::Revealed {
                let fill = fixture.client.settle(&id, order);
                prop_assert!(fill >= 0 && fill <= before.amount);
                match before.side {
                    Side::Offer => lent += fill,
                    Side::Bid => borrowed += fill,
                }
                if fill > 0 {
                    match before.side {
                        Side::Offer => lenders.push(owner.clone()),
                        Side::Bid => borrowers.push(owner.clone()),
                    }
                }
            } else {
                forfeited += fixture.client.refund(&id, order);
            }
        }

        let reserve = fixture.client.reserve(&fixture.usdc);
        prop_assert_eq!(fixture.usdc_of(&fixture.client.address), reserve);
        prop_assert_eq!(fixture.eurc_of(&fixture.client.address), 0);
        prop_assert!(reserve >= forfeited);
        if status != AuctionStatus::Cleared {
            prop_assert_eq!(reserve, 0);
            prop_assert_eq!(fixture.eurc_of(&fixture.locker.address), 0);
            return Ok(());
        }

        let matched = fixture.client.result(&id).unwrap().matched;
        prop_assert_eq!(lent, matched);
        prop_assert_eq!(borrowed, matched);
        let locker = &fixture.locker;
        let series = locker.series(&id);
        let claims: i128 = lenders.iter().map(|lender| fixture.claims_of(id, lender)).sum();
        let debts: Vec<i128> = borrowers.iter().map(|b| locker.obligation(&id, b).debt).collect();
        let collateral: i128 = borrowers.iter().map(|b| locker.obligation(&id, b).collateral).sum();
        prop_assert_eq!(series.claims, claims);
        prop_assert_eq!(series.debt, debts.iter().sum::<i128>());
        prop_assert!(series.debt >= series.claims);
        prop_assert!(series.claims >= matched);
        prop_assert_eq!(fixture.eurc_of(&locker.address), collateral);
        prop_assert_eq!(fixture.usdc_of(&locker.address), 0);

        for (borrower, debt) in borrowers.iter().zip(&debts) {
            let amount = debt * repaid_percent / 100;
            if amount > 0 {
                locker.repay(&id, borrower, borrower, &amount);
            }
        }
        let collected = locker.series(&id).collected;
        prop_assert_eq!(fixture.usdc_of(&locker.address), collected);
        prop_assert_eq!(collected + locker.series(&id).debt, series.debt);

        fixture.set_time(WINDOW_END);
        fixture.oracle.set_price(&(EUR_USD * price_percent / 100));
        let buyer = fixture.funded(1_000_000 * UNIT, 0);
        for (n, (borrower, debt)) in borrowers.iter().zip(&debts).enumerate() {
            if debt * repaid_percent / 100 == *debt {
                continue;
            }
            let sale = locker.start_liquidation(&id, borrower, &buyer);
            fixture.set_time(WINDOW_END + 1_000 * (n as u64 + 1));
            let lot = locker.sale(&id, &sale).lot;
            let _ = locker.try_take(&id, &sale, &buyer, &(lot / 3), &i128::MAX);
            if locker.series(&id).open_sales > 0 {
                let on_sale = locker.sale(&id, &sale).target;
                prop_assert_eq!(locker.series(&id).on_sale, on_sale);
                locker.take(&id, &sale, &buyer, &i128::MAX, &i128::MAX);
            }
        }
        let sold = locker.series(&id);
        let penalties = locker.reserve(&fixture.usdc);
        prop_assert_eq!((sold.debt, sold.on_sale, sold.open_sales), (0, 0, 0));
        prop_assert_eq!(fixture.usdc_of(&locker.address), sold.collected + penalties);
        prop_assert_eq!(fixture.eurc_of(&locker.address), 0);
        prop_assert!(sold.collected <= series.debt);

        let par = sold.collected >= sold.claims;
        let mut paid = 0;
        for lender in &lenders {
            let held = fixture.claims_of(id, lender);
            let expected = if par { held } else { held * sold.collected / sold.claims };
            let received = locker.redeem(&id, lender, &held);
            prop_assert_eq!(received, expected);
            paid += received;
        }
        let after = locker.series(&id);
        prop_assert_eq!(after.claims, 0);
        prop_assert_eq!(after.collected, sold.collected - paid);
        prop_assert_eq!(fixture.usdc_of(&locker.address), after.collected + penalties);
        prop_assert!(par || after.collected < lenders.len() as i128);
    }
}

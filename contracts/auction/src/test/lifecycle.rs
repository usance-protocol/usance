use soroban_sdk::testutils::Address as _;
use soroban_sdk::Address;
use usance_locker::Error as LockerError;

use super::setup::{Fixture, HOUR, MATURITY, START, UNIT, WINDOW_END};
use crate::{AuctionStatus, Error, OrderKey, Phase, Side};

const K: i128 = 1_000 * UNIT;
const BOND: i128 = 5 * UNIT;

// Offers: 600 at 3.00%, 1000 and 3000 at 4.00%. Bids: 500 at 6.00%, 1100 at 5.00%, 400 at 2.00%.
const OFFERS: [(i128, u32); 3] = [(600 * UNIT, 300), (K, 400), (3 * K, 400)];
const BIDS: [(i128, u32); 3] = [(500 * UNIT, 600), (1_100 * UNIT, 500), (400 * UNIT, 200)];

// 4.50% for 28 days is 0.35%. Claims round down, debts round up, the fee is 0.30% a year.
const FILLS: [i128; 3] = [600 * UNIT, 250 * UNIT, 750 * UNIT];
const FACES: [i128; 3] = [6_021_000_000, 2_508_750_000, 7_526_250_000];
const DEBTS: [i128; 2] = [5_017_500_000, 11_038_500_000];
const FEES: [i128; 2] = [1_166_667, 2_566_667];

#[test]
fn a_loan_runs_from_sealed_bids_to_redemption_at_par() {
    let fixture = Fixture::new();
    let id = fixture.create(&fixture.config());
    assert_eq!(fixture.client.phase(&id), Phase::Pending);

    fixture.set_time(START + HOUR);
    assert_eq!(fixture.client.phase(&id), Phase::Commit);
    let offers = OFFERS.map(|(amount, tick)| fixture.offer(id, amount, tick));
    let bids = BIDS.map(|(amount, tick)| fixture.bid(id, amount, tick));
    let (silent_lender, silent_offer) = fixture.offer(id, K, 100);
    let (silent_borrower, silent_bid) = fixture.bid(id, K, 900);

    let locked_usdc: i128 = OFFERS.iter().map(|(amount, _)| amount).sum::<i128>() + K;
    let bonds = (locked_usdc + BIDS.iter().map(|(amount, _)| amount).sum::<i128>() + K) / 200;
    assert_eq!(
        fixture.usdc_of(&fixture.client.address),
        locked_usdc + bonds
    );

    fixture.in_reveal_phase();
    assert_eq!(fixture.client.phase(&id), Phase::Reveal);
    for ((_, order), (_, tick)) in offers.iter().zip(OFFERS) {
        fixture.reveal(id, order, tick);
    }
    for ((_, order), (_, tick)) in bids.iter().zip(BIDS) {
        fixture.reveal(id, order, tick);
    }
    assert_eq!(
        fixture.client.revealed_total(&id, &Side::Offer),
        4_600 * UNIT
    );
    assert_eq!(fixture.client.revealed_at(&id, &Side::Offer, &400), 4 * K);
    assert_eq!(
        fixture.client.revealed_at(&id, &Side::Bid, &500),
        1_100 * UNIT
    );

    fixture.after_reveal();
    assert_eq!(fixture.client.phase(&id), Phase::Clearable);
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Cleared);
    let result = fixture.client.result(&id).unwrap();
    assert_eq!(result.matched, 1_600 * UNIT);
    assert_eq!(
        (result.offer_tick, result.bid_tick, result.rate_tick),
        (400, 500, 450)
    );
    let params = fixture.locker.series(&id).params;
    assert_eq!((params.maturity, params.window_end), (MATURITY, WINDOW_END));

    let settle = |orders: &[(Address, OrderKey); 3]| {
        orders
            .clone()
            .map(|(_, order)| fixture.client.settle(&id, &order))
    };
    assert_eq!(settle(&offers), FILLS);
    assert_eq!(settle(&bids), [500 * UNIT, 1_100 * UNIT, 0]);
    assert_eq!(fixture.client.refund(&id, &silent_offer), BOND);
    assert_eq!(fixture.client.refund(&id, &silent_bid), BOND);

    for (n, (lender, _)) in offers.iter().enumerate() {
        assert_eq!(fixture.claims_of(id, lender), FACES[n]);
        assert_eq!(fixture.usdc_of(lender), 2 * OFFERS[n].0 - FILLS[n]);
    }
    for (n, (borrower, _)) in bids.iter().take(2).enumerate() {
        let obligation = fixture.locker.obligation(&id, borrower);
        assert_eq!(
            (obligation.debt, obligation.collateral),
            (DEBTS[n], BIDS[n].0 * 12 / 10)
        );
        assert_eq!(
            (fixture.usdc_of(borrower), fixture.eurc_of(borrower)),
            (2 * BIDS[n].0 - FEES[n], 0)
        );
    }
    let unfilled = &bids[2].0;
    assert_eq!(
        (fixture.usdc_of(unfilled), fixture.eurc_of(unfilled)),
        (400 * UNIT, 480 * UNIT)
    );
    assert_eq!(fixture.usdc_of(&silent_lender), 2 * K - BOND);
    assert_eq!(fixture.usdc_of(&silent_borrower), K - BOND);
    assert_eq!(fixture.eurc_of(&silent_borrower), K * 12 / 10);

    let reserve = 2 * BOND + FEES[0] + FEES[1];
    assert_eq!(fixture.client.reserve(&fixture.usdc), reserve);
    assert_eq!(fixture.usdc_of(&fixture.client.address), reserve);
    assert_eq!(fixture.eurc_of(&fixture.client.address), 0);
    let series = fixture.locker.series(&id);
    assert_eq!(
        (series.debt, series.claims, series.collected),
        (16_056_000_000, 16_056_000_000, 0)
    );
    assert_eq!(fixture.eurc_of(&fixture.locker.address), 1_920 * UNIT);

    let (first, second) = (&bids[0].0, &bids[1].0);
    fixture.set_time(MATURITY - 1);
    assert_eq!(
        fixture.locker.repay(&id, first, first, &(200 * UNIT)),
        DEBTS[0] - 200 * UNIT
    );
    let friend = fixture.funded(DEBTS[0], 0);
    assert_eq!(
        fixture
            .locker
            .repay(&id, first, &friend, &(DEBTS[0] - 200 * UNIT)),
        0
    );
    assert_eq!(fixture.eurc_of(first), 600 * UNIT);
    assert_eq!(
        fixture.locker.try_obligation(&id, first),
        Err(Ok(LockerError::ObligationNotFound))
    );

    fixture.set_time(WINDOW_END - 1);
    assert_eq!(fixture.locker.repay(&id, second, second, &DEBTS[1]), 0);
    assert_eq!(fixture.eurc_of(second), 1_320 * UNIT);
    assert_eq!(fixture.eurc_of(&fixture.locker.address), 0);

    fixture.set_time(WINDOW_END);
    for (n, (lender, _)) in offers.iter().enumerate() {
        fixture.locker.redeem(&id, lender, &FACES[n]);
        assert_eq!(fixture.claims_of(id, lender), 0);
        assert_eq!(
            fixture.usdc_of(lender),
            2 * OFFERS[n].0 - FILLS[n] + FACES[n]
        );
    }
    let series = fixture.locker.series(&id);
    assert_eq!((series.debt, series.claims, series.collected), (0, 0, 0));
    assert_eq!(fixture.usdc_of(&fixture.locker.address), 0);

    let treasury = Address::generate(&fixture.env);
    fixture
        .client
        .withdraw_reserve(&fixture.usdc, &treasury, &reserve);
    assert_eq!(fixture.usdc_of(&treasury), reserve);
    assert_eq!(fixture.usdc_of(&fixture.client.address), 0);
}

#[test]
fn the_result_does_not_depend_on_who_reveals_first() {
    let run = |reversed: bool| {
        let fixture = Fixture::new();
        let id = fixture.in_commit_phase();
        let mut orders = std::vec::Vec::new();
        for (amount, tick) in OFFERS {
            orders.push((fixture.offer(id, amount, tick).1, tick));
        }
        for (amount, tick) in BIDS {
            orders.push((fixture.bid(id, amount, tick).1, tick));
        }
        if reversed {
            orders.reverse();
        }
        fixture.in_reveal_phase();
        for (order, tick) in orders {
            fixture.reveal(id, &order, tick);
        }
        fixture.after_reveal();
        fixture.client.clear(&id);
        fixture.client.result(&id)
    };
    assert_eq!(run(false), run(true));
}

#[test]
fn a_failed_or_cancelled_auction_returns_every_token_to_its_owner() {
    for cancelled in [false, true] {
        let fixture = Fixture::new();
        let id = fixture.in_commit_phase();
        let (lender, offer) = fixture.offer(id, 999 * UNIT, 300);
        let (borrower, bid) = fixture.bid(id, 5 * K, 300);
        let (silent_lender, silent_offer) = fixture.offer(id, K, 100);
        let (silent_borrower, silent_bid) = fixture.bid(id, K, 900);
        fixture.in_reveal_phase();
        fixture.reveal(id, &offer, 300);
        fixture.reveal(id, &bid, 300);

        if cancelled {
            fixture.client.cancel_auction(&id, &fixture.guardian);
            assert_eq!(fixture.client.phase(&id), Phase::Cancelled);
            fixture.after_reveal();
            assert_eq!(fixture.client.try_clear(&id), Err(Ok(Error::WrongPhase)));
        } else {
            fixture.after_reveal();
            assert_eq!(fixture.client.clear(&id), AuctionStatus::Failed);
            assert_eq!(fixture.client.phase(&id), Phase::Failed);
            assert_eq!(fixture.client.result(&id), None);
            assert_eq!(
                fixture.client.try_cancel_auction(&id, &fixture.guardian),
                Err(Ok(Error::WrongPhase))
            );
        }

        for order in [offer, bid, silent_offer, silent_bid] {
            assert_eq!(fixture.client.refund(&id, &order), 0);
            assert_eq!(
                fixture.client.try_refund(&id, &order),
                Err(Ok(Error::NotRefundable))
            );
        }
        assert_eq!(fixture.usdc_of(&lender), 2 * 999 * UNIT);
        assert_eq!(fixture.usdc_of(&silent_lender), 2 * K);
        assert_eq!(
            (fixture.usdc_of(&borrower), fixture.eurc_of(&borrower)),
            (5 * K, 6 * K)
        );
        assert_eq!(fixture.eurc_of(&silent_borrower), K * 12 / 10);
        assert_eq!(fixture.usdc_of(&fixture.client.address), 0);
        assert_eq!(fixture.eurc_of(&fixture.client.address), 0);
        assert_eq!(fixture.client.reserve(&fixture.usdc), 0);
    }
}

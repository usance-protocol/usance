use soroban_sdk::testutils::Address as _;
use soroban_sdk::Address;

use super::setup::{Fixture, HOUR, START, UNIT};
use crate::{AuctionStatus, Error, OrderStatus, Phase, Side};

const K: i128 = 1_000 * UNIT;
const BOND: i128 = 5 * UNIT;

// Offers: 600 at 3.00%, 1000 and 3000 at 4.00%. Bids: 500 at 6.00%, 1100 at 5.00%, 400 at 2.00%.
const OFFERS: [(i128, u32); 3] = [(600 * UNIT, 300), (K, 400), (3 * K, 400)];
const BIDS: [(i128, u32); 3] = [(500 * UNIT, 600), (1_100 * UNIT, 500), (400 * UNIT, 200)];

#[test]
fn a_cleared_auction_sets_one_rate_rations_the_margin_and_keeps_silent_bonds() {
    let fixture = Fixture::new();
    let id = fixture.client.create_auction(&fixture.config());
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
    assert_eq!(fixture.client.auction(&id).next_order_id, 8);

    fixture.in_reveal_phase();
    assert_eq!(fixture.client.phase(&id), Phase::Reveal);
    for ((_, order), (_, tick)) in offers.iter().zip(OFFERS) {
        fixture.reveal(id, *order, tick);
    }
    for ((_, order), (_, tick)) in bids.iter().zip(BIDS) {
        fixture.reveal(id, *order, tick);
    }
    assert_eq!(
        fixture.client.revealed_total(&id, &Side::Offer),
        4_600 * UNIT
    );
    assert_eq!(fixture.client.revealed_total(&id, &Side::Bid), 2 * K);
    assert_eq!(fixture.client.revealed_at(&id, &Side::Offer, &400), 4 * K);
    assert_eq!(
        fixture.client.revealed_at(&id, &Side::Bid, &500),
        1_100 * UNIT
    );

    fixture.after_reveal();
    assert_eq!(fixture.client.phase(&id), Phase::Clearable);
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Cleared);
    assert_eq!(fixture.client.phase(&id), Phase::Cleared);

    let result = fixture.client.result(&id).unwrap();
    assert_eq!(result.matched, 1_600 * UNIT);
    assert_eq!(
        (result.offer_tick, result.bid_tick, result.rate_tick),
        (400, 500, 450)
    );

    let filled = |order: u32| fixture.client.filled(&id, &order);
    assert_eq!(
        offers.clone().map(|(_, order)| filled(order)),
        [600 * UNIT, 250 * UNIT, 750 * UNIT]
    );
    assert_eq!(
        bids.clone().map(|(_, order)| filled(order)),
        [500 * UNIT, 1_100 * UNIT, 0]
    );
    assert_eq!(filled(silent_offer), 0);
    assert_eq!(filled(silent_bid), 0);

    assert_eq!(fixture.client.refund(&id, &silent_offer), BOND);
    assert_eq!(fixture.client.refund(&id, &silent_bid), BOND);
    assert_eq!(fixture.usdc_of(&silent_lender), 2 * K - BOND);
    assert_eq!(fixture.usdc_of(&silent_borrower), K - BOND);
    assert_eq!(fixture.eurc_of(&silent_borrower), K * 12 / 10);
    assert_eq!(
        fixture.client.order(&id, &silent_bid).status,
        OrderStatus::Refunded
    );
    assert_eq!(fixture.client.reserve(&fixture.usdc), 2 * BOND);

    let treasury = Address::generate(&fixture.env);
    fixture
        .client
        .withdraw_reserve(&fixture.usdc, &treasury, &(2 * BOND));
    assert_eq!(fixture.usdc_of(&treasury), 2 * BOND);
    assert_eq!(fixture.client.reserve(&fixture.usdc), 0);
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
            fixture.reveal(id, order, tick);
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
        fixture.reveal(id, offer, 300);
        fixture.reveal(id, bid, 300);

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

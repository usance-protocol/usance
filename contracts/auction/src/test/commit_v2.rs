use soroban_sdk::{testutils::Events as _, Bytes, BytesN, Event as _};

use super::setup::{split, Fixture, HOUR, START, UNIT};
use crate::{
    commitment::{commitment, Key},
    events::Committed,
    Error, OrderStatus, Origin, Schedule, Side,
};

const DAY: u64 = 24 * HOUR;

fn daily(fixture: &Fixture, slots: u32) -> Schedule {
    let (terms, first) = split(&fixture.config());
    fixture.client.set_market(&terms);
    Schedule {
        purchase_token: terms.purchase_token,
        collateral_token: terms.collateral_token,
        term_days: terms.term_days,
        first,
        every: DAY,
        open_ahead: HOUR,
        slots,
    }
}

fn seal_for(fixture: &Fixture, key: Key, owner: &soroban_sdk::Address, tick: u32) -> BytesN<32> {
    let salt = fixture.salt(9);
    fixture.env.as_contract(&fixture.client.address, || {
        commitment(&fixture.env, key, owner, Side::Offer, tick, &salt)
    })
}

#[test]
fn a_rate_sealed_for_a_future_slot_reveals_once_that_slot_opens_and_nowhere_else() {
    let fixture = Fixture::new();
    let schedule_id = fixture.client.add_schedule(&daily(&fixture, 3));
    let lender = fixture.funded(2_000 * UNIT, 0);
    let for_slot_one = seal_for(&fixture, Key::Slot(schedule_id, 1), &lender, 400);

    fixture.set_time(START + DAY);
    let auction_id = fixture.client.open_scheduled(&schedule_id, &1);
    assert_eq!(
        fixture.client.auction(&auction_id).origin,
        Origin::Slot(schedule_id, 1)
    );
    fixture.set_time(START + DAY + HOUR);
    let keyed_by_id = seal_for(&fixture, Key::Auction(auction_id), &lender, 400);
    let good =
        fixture
            .client
            .commit_offer(&auction_id, &lender, &(100 * UNIT), &for_slot_one, &None);
    let wrong_key =
        fixture
            .client
            .commit_offer(&auction_id, &lender, &(100 * UNIT), &keyed_by_id, &None);

    fixture.set_time(START + DAY + 21 * HOUR);
    let salt = fixture.salt(9);
    assert_eq!(
        fixture
            .client
            .try_reveal(&auction_id, &wrong_key, &400, &salt),
        Err(Ok(Error::CommitmentMismatch))
    );
    assert_eq!(
        fixture.client.reveal(&auction_id, &good, &400, &salt),
        OrderStatus::Revealed
    );
}

#[test]
fn a_one_off_auction_keeps_the_auction_id_key_and_a_slot_key_never_opens_it() {
    let fixture = Fixture::new();
    let schedule_id = fixture.client.add_schedule(&daily(&fixture, 2));
    let id = fixture.in_commit_phase();
    assert_eq!(fixture.client.auction(&id).origin, Origin::Single);
    let lender = fixture.funded(2_000 * UNIT, 0);
    let by_slot = seal_for(&fixture, Key::Slot(schedule_id, 0), &lender, 400);
    let by_id = seal_for(&fixture, Key::Auction(id), &lender, 400);
    let slot_order = fixture
        .client
        .commit_offer(&id, &lender, &(100 * UNIT), &by_slot, &None);
    let id_order = fixture
        .client
        .commit_offer(&id, &lender, &(100 * UNIT), &by_id, &None);
    fixture.in_reveal_phase();
    let salt = fixture.salt(9);
    assert_eq!(
        fixture.client.try_reveal(&id, &slot_order, &400, &salt),
        Err(Ok(Error::CommitmentMismatch))
    );
    fixture.client.reveal(&id, &id_order, &400, &salt);
}

#[test]
fn a_sealed_ciphertext_is_kept_until_the_reveal_ends_published_once_and_capped() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let lender = fixture.funded(2_000 * UNIT, 0);
    let sealed = fixture.seal(id, &lender, Side::Offer, 400, 1);
    let ciphertext = Bytes::from_array(&fixture.env, &[42u8; 300]);
    let order_id = fixture.client.commit_offer(
        &id,
        &lender,
        &(100 * UNIT),
        &sealed,
        &Some(ciphertext.clone()),
    );
    let committed = Committed {
        auction_id: id,
        owner: lender.clone(),
        order_id,
        side: Side::Offer,
        amount: 100 * UNIT,
        collateral: 0,
        bond: bps(100 * UNIT),
        sealed: Some(ciphertext.clone()),
    };
    assert!(fixture
        .env
        .events()
        .all()
        .filter_by_contract(&fixture.client.address)
        .events()
        .contains(&committed.to_xdr(&fixture.env, &fixture.client.address)));
    assert_eq!(
        fixture.client.sealed(&id, &order_id),
        Some(ciphertext.clone())
    );
    fixture.in_reveal_phase();
    assert_eq!(fixture.client.sealed(&id, &order_id), Some(ciphertext));

    let too_long = Bytes::from_array(&fixture.env, &[1u8; 1_025]);
    let next = fixture.create(&{
        let mut config = fixture.config();
        config.commit_start = START + 30 * HOUR;
        config.commit_end = START + 40 * HOUR;
        config.reveal_end = START + 44 * HOUR;
        config
    });
    fixture.set_time(START + 30 * HOUR);
    assert_eq!(
        fixture
            .client
            .try_commit_offer(&next, &lender, &(100 * UNIT), &sealed, &Some(too_long)),
        Err(Ok(Error::SealedTooLong))
    );
    let plain = fixture
        .client
        .commit_offer(&next, &lender, &(100 * UNIT), &sealed, &None);
    assert_eq!(fixture.client.sealed(&next, &plain), None);
}

fn bps(amount: i128) -> i128 {
    (amount * 50 + 9_999) / 10_000
}

use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Address, BytesN, IntoVal};

use super::setup::{split, Fixture, HOUR, START, UNIT};
use crate::{AuctionConfig, AuctionStatus, Error, OrderKey, OrderStatus, Side};

const K: i128 = 1_000 * UNIT;
const BOND: i128 = 5 * UNIT;
const COLLATERAL_AT_CAP: i128 = 10_100_308_643;

#[test]
fn a_sealed_rate_cannot_be_copied_replayed_guessed_or_opened_twice() {
    let fixture = Fixture::new();
    let other_auction = fixture.create(&fixture.config());
    let id = fixture.in_commit_phase();
    let (victim, honest) = fixture.offer(id, K, 400);
    let copier = fixture.funded(8 * K, 0);
    let commit = |sealed| {
        fixture
            .client
            .commit_offer(&id, &copier, &K, &sealed, &None)
    };
    let copied = commit(fixture.seal(id, &victim, Side::Offer, 400, 1));
    let from_other_auction = commit(fixture.seal(other_auction, &copier, Side::Offer, 400, 1));
    let from_other_side = commit(fixture.seal(id, &copier, Side::Bid, 400, 1));
    let above_cap = commit(fixture.seal(id, &copier, Side::Offer, 5_001, 1));
    fixture.in_reveal_phase();

    let reveal = |order: &OrderKey, tick: u32, salt: u8| {
        fixture
            .client
            .try_reveal(&id, order, &tick, &fixture.salt(salt))
    };
    for forged in [copied, from_other_auction, from_other_side] {
        assert_eq!(reveal(&forged, 400, 1), Err(Ok(Error::CommitmentMismatch)));
    }
    assert_eq!(reveal(&honest, 399, 1), Err(Ok(Error::CommitmentMismatch)));
    assert_eq!(reveal(&honest, 400, 2), Err(Ok(Error::CommitmentMismatch)));
    assert_eq!(reveal(&above_cap, 5_001, 1), Err(Ok(Error::RateAboveCap)));
    assert_eq!(fixture.client.revealed_total(&id, &Side::Offer), 0);

    assert_eq!(reveal(&honest, 400, 1), Ok(Ok(OrderStatus::Revealed)));
    assert_eq!(reveal(&honest, 400, 1), Err(Ok(Error::WrongOrderStatus)));
    assert_eq!(fixture.client.revealed_total(&id, &Side::Offer), K);
}

#[test]
fn restricted_functions_reject_every_account_but_the_right_one() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (lender, order) = fixture.offer(id, K, 400);
    let (_, silent) = fixture.offer(id, K, 100);
    let (_, bid) = fixture.bid(id, K, 400);
    let stranger = Address::generate(&fixture.env);
    let env = &fixture.env;

    for wrong in [&stranger, &fixture.admin, &lender] {
        assert!(fixture.client.try_pause(wrong).is_err());
        assert!(fixture.client.try_cancel_auction(&id, wrong).is_err());
    }

    let config = fixture.config();
    for wrong in [&stranger, &fixture.guardian] {
        fixture.sign_only(wrong, "create_auction", split(&config).into_val(env));
        assert!(fixture.try_create(&config).is_err());
        fixture.sign_only(wrong, "cancel_commit", (id, order.clone()).into_val(env));
        assert!(fixture.client.try_cancel_commit(&id, &order).is_err());
    }
    fixture.sign_all();
    assert_eq!(
        fixture.client.order(&id, &order).status,
        OrderStatus::Committed
    );

    fixture.in_reveal_phase();
    fixture.reveal(id, &order, 400);
    fixture.reveal(id, &bid, 400);
    fixture.after_reveal();
    fixture.client.clear(&id);
    fixture.client.refund(&id, &silent);
    for wrong in [&stranger, &fixture.guardian] {
        let args = (fixture.usdc.clone(), wrong.clone(), BOND).into_val(env);
        fixture.sign_only(wrong, "withdraw_reserve", args);
        assert!(fixture
            .client
            .try_withdraw_reserve(&fixture.usdc, wrong, &BOND)
            .is_err());
    }
    fixture.sign_all();
    assert_eq!(fixture.client.reserve(&fixture.usdc), BOND);
}

#[test]
fn every_phase_boundary_is_exact_to_the_second() {
    let fixture = Fixture::new();
    let id = fixture.create(&fixture.config());
    let lender = fixture.funded(10 * K, 0);
    let commit = |salt: u8| {
        let sealed = fixture.seal(id, &lender, Side::Offer, 400, salt);
        fixture
            .client
            .try_commit_offer(&id, &lender, &K, &sealed, &None)
    };
    let reveal = |order: &OrderKey| {
        fixture
            .client
            .try_reveal(&id, order, &400, &fixture.salt(1))
    };

    fixture.set_time(START + HOUR - 1);
    assert_eq!(commit(3), Err(Ok(Error::WrongPhase)));
    fixture.set_time(START + HOUR);
    let first = commit(1).unwrap().unwrap();
    assert_eq!(reveal(&first), Err(Ok(Error::WrongPhase)));
    fixture.set_time(START + 21 * HOUR - 1);
    let second = commit(2).unwrap().unwrap();

    fixture.set_time(START + 21 * HOUR);
    assert_eq!(commit(3), Err(Ok(Error::WrongPhase)));
    assert_eq!(
        fixture.client.try_cancel_commit(&id, &first),
        Err(Ok(Error::WrongPhase))
    );
    assert_eq!(reveal(&first), Ok(Ok(OrderStatus::Revealed)));
    assert_eq!(fixture.client.try_clear(&id), Err(Ok(Error::WrongPhase)));

    fixture.set_time(START + 25 * HOUR - 1);
    assert_eq!(fixture.client.try_clear(&id), Err(Ok(Error::WrongPhase)));
    assert_eq!(
        fixture.client.try_filled(&id, &first),
        Err(Ok(Error::WrongPhase))
    );
    fixture.set_time(START + 25 * HOUR);
    assert_eq!(reveal(&second), Err(Ok(Error::WrongPhase)));
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Failed);
    assert_eq!(fixture.client.try_clear(&id), Err(Ok(Error::WrongPhase)));
}

#[test]
fn a_borrower_cannot_hold_a_bid_without_margin() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let commit = |tick: u32, collateral: i128| {
        let borrower = fixture.funded(K, COLLATERAL_AT_CAP);
        let sealed = fixture.seal(id, &borrower, Side::Bid, tick, 1);
        (
            fixture
                .client
                .try_commit_bid(&id, &borrower, &K, &collateral, &sealed, &None),
            borrower,
        )
    };

    assert_eq!(
        commit(100, COLLATERAL_AT_CAP - 1).0,
        Err(Ok(Error::InsufficientCollateral))
    );
    fixture.oracle.set_failing(&true);
    assert_eq!(
        commit(100, COLLATERAL_AT_CAP).0,
        Err(Ok(Error::OracleFailed))
    );
    fixture.oracle.set_failing(&false);
    fixture.oracle.set_price(&0);
    assert_eq!(
        commit(100, COLLATERAL_AT_CAP).0,
        Err(Ok(Error::OracleFailed))
    );
    fixture.oracle.set_price(&super::setup::EUR_USD);

    let (at_cap, at_cap_owner) = commit(5_000, COLLATERAL_AT_CAP);
    let (low_rate, _) = commit(100, COLLATERAL_AT_CAP);
    let (during_outage, outage_owner) = commit(100, COLLATERAL_AT_CAP);
    let ids = [at_cap, low_rate, during_outage].map(|order| order.unwrap().unwrap());
    assert_eq!(fixture.eurc_of(&at_cap_owner), 0);

    fixture.in_reveal_phase();
    fixture.oracle.set_price(&107_000_000_000_000);
    let reveal =
        |order: &OrderKey, tick: u32| fixture.client.reveal(&id, order, &tick, &fixture.salt(1));
    assert_eq!(reveal(&ids[0], 5_000), OrderStatus::Voided);
    assert_eq!(reveal(&ids[1], 100), OrderStatus::Revealed);
    fixture.oracle.set_failing(&true);
    assert_eq!(reveal(&ids[2], 100), OrderStatus::Voided);
    assert_eq!(fixture.client.revealed_total(&id, &Side::Bid), K);

    for (order, owner) in [(&ids[0], at_cap_owner), (&ids[2], outage_owner)] {
        assert_eq!(fixture.client.refund(&id, order), 0);
        assert_eq!(
            (fixture.usdc_of(&owner), fixture.eurc_of(&owner)),
            (K, COLLATERAL_AT_CAP)
        );
    }
}

#[test]
fn no_order_is_paid_twice_or_while_it_can_still_trade() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (_, offer) = fixture.offer(id, K, 400);
    let (_, bid) = fixture.bid(id, K, 400);
    let (silent_lender, silent) = fixture.offer(id, K, 100);
    let (canceller, cancelled) = fixture.offer(id, K, 100);
    let refund = |order: &OrderKey| fixture.client.try_refund(&id, order);

    assert_eq!(refund(&offer), Err(Ok(Error::NotRefundable)));
    fixture.client.cancel_commit(&id, &cancelled);
    assert_eq!(fixture.usdc_of(&canceller), 2 * K);
    assert_eq!(
        fixture.client.try_cancel_commit(&id, &cancelled),
        Err(Ok(Error::OrderNotFound))
    );
    assert_eq!(refund(&cancelled), Err(Ok(Error::OrderNotFound)));

    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &bid, 400);
    assert_eq!(refund(&offer), Err(Ok(Error::NotRefundable)));
    fixture.after_reveal();
    assert_eq!(refund(&silent), Err(Ok(Error::NotRefundable)));

    fixture.client.clear(&id);
    assert_eq!(refund(&offer), Err(Ok(Error::NotRefundable)));
    assert_eq!(refund(&bid), Err(Ok(Error::NotRefundable)));
    assert_eq!(refund(&silent), Ok(Ok(BOND)));
    assert_eq!(refund(&silent), Err(Ok(Error::NotRefundable)));
    assert_eq!(fixture.usdc_of(&silent_lender), 2 * K - BOND);

    let treasury = Address::generate(&fixture.env);
    let withdraw = |amount: i128| {
        fixture
            .client
            .try_withdraw_reserve(&fixture.usdc, &treasury, &amount)
    };
    assert_eq!(withdraw(BOND + 1), Err(Ok(Error::InsufficientReserve)));
    assert_eq!(withdraw(0), Err(Ok(Error::InsufficientReserve)));
    assert_eq!(withdraw(BOND), Ok(Ok(())));
    assert_eq!(withdraw(1), Err(Ok(Error::InsufficientReserve)));
    assert_eq!(fixture.usdc_of(&fixture.client.address), K + 2 * BOND);
}

#[test]
fn a_pause_stops_new_business_but_never_an_exit() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (lender, offer) = fixture.offer(id, K, 400);
    let (_, bid) = fixture.bid(id, K, 400);
    let (_, leaving) = fixture.offer(id, K, 400);
    let (_, silent) = fixture.offer(id, K, 400);

    fixture.client.pause(&fixture.guardian);
    assert!(fixture.try_create(&fixture.config()).is_err());
    assert!(fixture
        .client
        .try_commit_offer(&id, &lender, &K, &fixture.sealed(), &None)
        .is_err());
    assert!(fixture
        .client
        .try_commit_bid(&id, &lender, &K, &K, &fixture.sealed(), &None)
        .is_err());
    fixture.client.cancel_commit(&id, &leaving);

    fixture.in_reveal_phase();
    fixture.env.mock_auths(&[]);
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &bid, 400);
    fixture.after_reveal();
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Cleared);
    assert_eq!(fixture.client.refund(&id, &silent), BOND);

    fixture.sign_all();
    fixture.client.unpause(&fixture.guardian);
    fixture.create(&{
        let mut config = fixture.config();
        config.commit_end += 100 * HOUR;
        config.reveal_end += 100 * HOUR;
        config
    });
}

#[test]
fn an_auction_only_accepts_parameters_inside_their_ranges() {
    let fixture = Fixture::new();
    let rejected = |change: fn(&mut AuctionConfig)| {
        let mut config = fixture.config();
        change(&mut config);
        fixture.try_create(&config).unwrap_err().unwrap()
    };
    assert_eq!(
        rejected(|c| c.commit_start = c.commit_end),
        Error::InvalidSchedule
    );
    assert_eq!(
        rejected(|c| c.reveal_end = c.commit_end),
        Error::InvalidSchedule
    );
    assert_eq!(rejected(|c| c.commit_end = START), Error::InvalidSchedule);
    assert_eq!(
        rejected(|c| c.rate_cap_ticks = 8_191),
        Error::InvalidRateCap
    );
    assert_eq!(rejected(|c| c.term_days = 0), Error::InvalidTerm);
    assert_eq!(rejected(|c| c.min_order = 0), Error::InvalidLimits);
    assert_eq!(rejected(|c| c.min_funding = -1), Error::InvalidLimits);
    assert_eq!(rejected(|c| c.bond_bps = 10_001), Error::InvalidBond);
    assert_eq!(
        rejected(|c| c.initial_margin_bps = 9_999),
        Error::InvalidMargin
    );
    assert_eq!(
        rejected(|c| c.maintenance_margin_bps = 9_999),
        Error::InvalidMargin
    );
    assert_eq!(
        rejected(|c| c.maintenance_margin_bps = 10_501),
        Error::InvalidMargin
    );
    assert_eq!(
        rejected(|c| c.servicing_fee_bps = 10_001),
        Error::InvalidFee
    );
    assert_eq!(
        rejected(|c| c.repurchase_window = u64::MAX),
        Error::InvalidSchedule
    );
    assert_eq!(
        rejected(|c| c.collateral_token = c.purchase_token.clone()),
        Error::SameToken
    );
    assert_eq!(
        fixture.client.try_auction(&0),
        Err(Ok(Error::AuctionNotFound))
    );
    fixture.create(&fixture.config());
    assert_eq!(
        rejected(|c| std::mem::swap(&mut c.collateral_token, &mut c.purchase_token)),
        Error::TokenRoleTaken
    );

    assert_eq!(
        rejected(|c| c.liquidation.buf_bps = 9_999),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.cut_bps = 0),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.cut_bps = 10_000),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.step = 0),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.tail = 59),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.cusp_bps = 0),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.cusp_bps = 8_334),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.penalty_bps = 10_001),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.starter_share_bps = 10_001),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.dust = 0),
        Error::InvalidLiquidation
    );
    assert_eq!(
        rejected(|c| c.liquidation.cap = 0),
        Error::InvalidLiquidation
    );
    let mut config = fixture.config();
    config.rate_cap_ticks = 8_190;
    config.initial_margin_bps = 10_000;
    config.maintenance_margin_bps = 10_000;
    let id = fixture.create(&config);
    assert_eq!(fixture.client.auction(&id).purchase_decimals, 7);
    fixture.set_time(START + HOUR);
    let (_, bid) = fixture.bid(id, K, 8_190);
    fixture.in_reveal_phase();
    fixture.reveal(id, &bid, 8_190);
    assert_eq!(fixture.client.revealed_at(&id, &Side::Bid, &8_190), K);
    assert_eq!(
        fixture.client.try_revealed_at(&id, &Side::Bid, &8_191),
        Err(Ok(Error::RateAboveCap))
    );
}

#[test]
fn hostile_amounts_and_unknown_ids_are_rejected_and_move_nothing() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let attacker = fixture.funded(K, K);
    let offer = |amount: i128| {
        fixture
            .client
            .try_commit_offer(&id, &attacker, &amount, &fixture.sealed(), &None)
    };
    let bid = |amount: i128, collateral: i128| {
        fixture.client.try_commit_bid(
            &id,
            &attacker,
            &amount,
            &collateral,
            &fixture.sealed(),
            &None,
        )
    };

    assert_eq!(offer(-K), Err(Ok(Error::AmountTooSmall)));
    assert_eq!(offer(0), Err(Ok(Error::AmountTooSmall)));
    assert_eq!(offer(100 * UNIT - 1), Err(Ok(Error::AmountTooSmall)));
    assert_eq!(offer(i128::MAX), Err(Ok(Error::Arithmetic)));
    assert!(offer(2 * K).is_err());
    assert_eq!(bid(100 * UNIT, 0), Err(Ok(Error::InsufficientCollateral)));
    assert_eq!(bid(100 * UNIT, -K), Err(Ok(Error::Arithmetic)));
    assert_eq!(bid(100 * UNIT, i128::MAX), Err(Ok(Error::Arithmetic)));
    assert_eq!(bid(i128::MAX, K), Err(Ok(Error::Arithmetic)));
    assert!(bid(100 * UNIT, 2 * K).is_err());

    assert_eq!(
        fixture
            .client
            .try_commit_offer(&9, &attacker, &K, &fixture.sealed(), &None),
        Err(Ok(Error::AuctionNotFound))
    );
    let never_stored = OrderKey {
        owner: attacker.clone(),
        commitment: fixture.sealed(),
    };
    assert_eq!(
        fixture.client.try_cancel_commit(&id, &never_stored),
        Err(Ok(Error::OrderNotFound))
    );
    assert_eq!(
        fixture
            .client
            .try_reveal(&id, &never_stored, &1, &fixture.salt(1)),
        Err(Ok(Error::OrderNotFound))
    );
    assert_eq!(
        fixture.client.try_refund(&id, &never_stored),
        Err(Ok(Error::OrderNotFound))
    );
    assert_eq!(
        fixture.client.try_clear(&9),
        Err(Ok(Error::AuctionNotFound))
    );

    assert_eq!(
        (fixture.usdc_of(&attacker), fixture.eurc_of(&attacker)),
        (K, K)
    );
    assert_eq!(fixture.usdc_of(&fixture.client.address), 0);
    assert_eq!(
        fixture.client.try_order(&id, &never_stored),
        Err(Ok(Error::OrderNotFound))
    );
}

#[test]
fn nobody_can_block_an_auction_by_filling_it_with_orders() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let attacker = fixture.funded(1_000 * K, 0);
    for n in 0..300u32 {
        let mut commitment = [0u8; 32];
        commitment[..4].copy_from_slice(&n.to_be_bytes());
        let commitment = BytesN::from_array(&fixture.env, &commitment);
        fixture
            .client
            .commit_offer(&id, &attacker, &(100 * UNIT), &commitment, &None);
    }
    let (_, offer) = fixture.offer(id, K, 400);
    let (_, bid) = fixture.bid(id, K, 400);
    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &bid, 400);
    fixture.after_reveal();
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Cleared);
    assert_eq!(fixture.client.result(&id).unwrap().matched, K);
}

#[test]
fn clearing_reads_the_same_entries_for_8_orders_and_for_240() {
    let cost = |orders: u32| {
        let fixture = Fixture::new();
        let id = fixture.in_commit_phase();
        let mut placed = std::vec::Vec::new();
        for n in 0..orders {
            placed.push((fixture.offer(id, K, (n * 37) % 5_000).1, (n * 37) % 5_000));
            placed.push((
                fixture.bid(id, K, (n * 37 + 11) % 5_000).1,
                (n * 37 + 11) % 5_000,
            ));
        }
        fixture.in_reveal_phase();
        for (order, tick) in placed {
            fixture.reveal(id, &order, tick);
        }
        fixture.after_reveal();
        assert_eq!(fixture.client.clear(&id), AuctionStatus::Cleared);
        fixture.env.cost_estimate().resources()
    };
    let small = cost(4);
    let large = cost(120);
    assert!(small.memory_read_entries <= 60);
    assert!(large.memory_read_entries <= 60);
    assert!(large.write_entries <= 4);
    assert!(large.instructions < 40_000_000);
}

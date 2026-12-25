use soroban_sdk::testutils::{Address as _, IssuerFlags};
use soroban_sdk::token::{StellarAssetClient, TokenClient};
use soroban_sdk::{Address, IntoVal, String};
use usance_interfaces::claim::ClaimTokenClient;
use usance_locker::{Backing, Error as LockerError};

use super::setup::{claim_wasm, Fixture, EUR_USD, LOAN_DEBT, LOAN_FACE, UNIT, WINDOW_END};
use crate::{AuctionStatus, Error, OrderKey, OrderStatus, Side};

const K: i128 = 1_000 * UNIT;
const COLLATERAL: i128 = 1_200 * UNIT;
const ANY_PRICE: i128 = i128::MAX;

// One lender and one borrower per amount, all settled at 4.00%.
fn loans(fixture: &Fixture, amounts: &[i128]) -> (u32, Address, std::vec::Vec<Address>) {
    let id = fixture.in_commit_phase();
    let (lender, offer) = fixture.offer(id, amounts.iter().sum(), 400);
    let bids: std::vec::Vec<_> = amounts.iter().map(|a| fixture.bid(id, *a, 400)).collect();
    fixture.in_reveal_phase();
    let orders = || core::iter::once(&offer).chain(bids.iter().map(|(_, order)| order));
    orders().for_each(|order| fixture.reveal(id, order, 400));
    fixture.after_reveal();
    fixture.client.clear(&id);
    orders().for_each(|order| {
        fixture.client.settle(&id, order);
    });
    let borrowers = bids.into_iter().map(|(borrower, _)| borrower).collect();
    (id, lender, borrowers)
}

fn repay_all(fixture: &Fixture, id: u32, borrower: &Address) -> i128 {
    let debt = fixture.locker.obligation(&id, borrower).debt;
    let before = fixture.eurc_of(borrower);
    let friend = fixture.funded(debt, 0);
    fixture.locker.repay(&id, borrower, &friend, &debt);
    fixture.eurc_of(borrower) - before
}

#[test]
fn a_bid_is_refused_whole_when_the_issuer_has_not_approved_the_locker() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let borrower = fixture.funded(K, COLLATERAL);
    fixture.eurc_issuer.set_flag(IssuerFlags::RequiredFlag);
    let sealed = fixture.seal(id, &borrower, Side::Bid, 400, 1);
    let commit = || {
        fixture
            .client
            .try_commit_bid(&id, &borrower, &K, &COLLATERAL, &sealed, &None)
    };
    assert!(commit().is_err());
    let never_stored = OrderKey {
        owner: borrower.clone(),
        commitment: sealed.clone(),
    };
    assert_eq!(
        fixture.client.try_order(&id, &never_stored),
        Err(Ok(Error::OrderNotFound))
    );
    assert_eq!(fixture.eurc_of(&borrower), COLLATERAL);
    assert_eq!(fixture.locker.backing(&fixture.eurc).recorded, 0);

    fixture.freeze(&fixture.eurc, &fixture.locker.address, false);
    assert!(commit().is_ok());
    assert_eq!(fixture.eurc_of(&fixture.client.address), 0);
    assert_eq!(fixture.eurc_of(&fixture.locker.address), COLLATERAL);
}

#[test]
fn a_freeze_at_any_step_delays_collateral_but_blocks_nobody() {
    let fixture = Fixture::new();
    let (eurc, locker) = (&fixture.eurc, &fixture.locker);
    let id = fixture.in_commit_phase();
    let (lender, offer) = fixture.offer(id, 2 * K, 400);
    let [repays, defaults, unmatched, leaves] = [(K, 400), (K, 400), (K, 100), (K, 400)]
        .map(|(amount, tick)| fixture.bid(id, amount, tick));
    fixture.freeze(eurc, &locker.address, true);
    fixture.client.cancel_commit(&id, &leaves.1);
    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &repays.1, 400);
    fixture.reveal(id, &defaults.1, 400);
    fixture.reveal(id, &unmatched.1, 100);
    fixture.after_reveal();
    assert_eq!(fixture.client.clear(&id), AuctionStatus::Cleared);
    for order in [&offer, &repays.1, &defaults.1, &unmatched.1] {
        fixture.client.settle(&id, order);
    }
    assert_eq!(repay_all(&fixture, id, &repays.0), 0);

    fixture.set_time(WINDOW_END);
    let sale = locker.start_liquidation(&id, &defaults.0, &lender);
    let buyer = fixture.funded(2 * K, 0);
    let take = || locker.try_take(&id, &sale, &buyer, &COLLATERAL, &ANY_PRICE);
    assert!(take().is_err());
    assert_eq!(fixture.usdc_of(&buyer), 2 * K);

    fixture.freeze(eurc, &locker.address, false);
    fixture.freeze(eurc, &buyer, true);
    assert!(take().is_err());
    assert_eq!(fixture.usdc_of(&buyer), 2 * K);
    fixture.freeze(eurc, &buyer, false);
    assert!(take().is_ok());
    for (owner, _) in [&repays, &unmatched, &leaves] {
        assert_eq!(locker.held(eurc, owner), COLLATERAL);
        assert_eq!(locker.withdraw_held(eurc, owner, owner), COLLATERAL);
    }
    assert_eq!(locker.redeem(&id, &lender, &(2 * LOAN_FACE)), 2 * LOAN_FACE);
    let empty = Backing {
        recorded: 0,
        balance: 0,
    };
    assert_eq!(locker.backing(eurc), empty);
}

#[test]
fn a_clawback_costs_every_borrower_the_same_share_whoever_leaves_first() {
    let amounts = [K, 2 * K, 500 * UNIT + 7];
    for taken_bps in [1, 3_333, 5_000, 9_999] {
        for order in [[0, 1, 2], [2, 1, 0], [1, 0, 2]] {
            let fixture = Fixture::new();
            let (id, _, borrowers) = loans(&fixture, &amounts);
            let locker = &fixture.locker;
            let full = locker.backing(&fixture.eurc).recorded;
            fixture.claw_back(&locker.address, full * taken_bps / 10_000);
            let left = fixture.eurc_of(&locker.address);

            let mut paid = 0;
            for n in order {
                let units = locker.obligation(&id, &borrowers[n]).collateral;
                let now = locker.backing(&fixture.eurc);
                let received = repay_all(&fixture, id, &borrowers[n]);
                assert_eq!(received, units * now.balance / now.recorded);
                assert!((received - units * left / full).abs() <= 1);
                paid += received;
            }
            assert_eq!(paid, left);
            assert_eq!(locker.backing(&fixture.eurc).recorded, 0);
        }
    }
}

#[test]
fn a_token_that_is_short_takes_no_new_collateral_and_lets_none_out_early() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let (id, borrower, locker) = (loan.id, &loan.borrower, &fixture.locker);
    let friend = fixture.funded(0, K);
    fixture.claw_back(&locker.address, 1);
    let short = Err(Ok(LockerError::CollateralShort));
    assert_eq!(locker.try_withdraw_collateral(&id, borrower, &1), short);
    assert_eq!(
        locker.try_add_collateral(&id, borrower, &friend, &UNIT),
        short
    );
    assert_eq!(fixture.eurc_of(&friend), K);
    let mut config = fixture.config();
    config.commit_start += 100_000;
    config.commit_end += 100_000;
    config.reveal_end += 100_000;
    let next = fixture.create(&config);
    fixture.set_time(config.commit_start);
    let newcomer = fixture.funded(K, COLLATERAL);
    let bid = || {
        fixture
            .client
            .try_commit_bid(&next, &newcomer, &K, &COLLATERAL, &fixture.sealed(), &None)
    };
    assert!(bid().is_err());
    assert_eq!(fixture.eurc_of(&newcomer), COLLATERAL);

    // A gift repairs the shortage and nothing more: the extra belongs to nobody.
    StellarAssetClient::new(&fixture.env, &fixture.eurc).mint(&locker.address, &K);
    assert_eq!(locker.backed(&fixture.eurc, &COLLATERAL), COLLATERAL);
    assert!(bid().is_ok());
    assert_eq!(repay_all(&fixture, id, borrower), COLLATERAL);
}

#[test]
fn lost_collateral_voids_a_bid_and_makes_a_loan_unsafe_at_once() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (borrower, bid) = fixture.bid(id, K, 400);
    fixture.claw_back(&fixture.locker.address, COLLATERAL / 2);
    fixture.in_reveal_phase();
    fixture.reveal(id, &bid, 400);
    assert_eq!(fixture.client.order(&id, &bid).status, OrderStatus::Voided);
    fixture.client.refund(&id, &bid);
    assert_eq!(fixture.eurc_of(&borrower), COLLATERAL / 2);

    let fixture = Fixture::new();
    let loan = fixture.loan();
    let (id, locker) = (loan.id, &fixture.locker);
    fixture.claw_back(&locker.address, COLLATERAL / 2);
    let health = locker.health(&id, &loan.borrower);
    assert_eq!(health.collateral_value, 648 * UNIT);
    let sale = locker.start_liquidation(&id, &loan.borrower, &loan.borrower);
    let buyer = fixture.funded(10 * K, 0);
    let price = locker.sale_price(&id, &sale).value;
    let first = locker.take(&id, &sale, &buyer, &(200 * UNIT), &price);
    assert_eq!(first.collateral, 200 * UNIT);
    fixture.claw_back(&locker.address, 100 * UNIT);
    let third = locker.take(&id, &sale, &buyer, &(100 * UNIT), &price);
    assert_eq!(third.collateral, 100 * UNIT);
    let recorded = locker.backing(&fixture.eurc).recorded;
    assert_eq!(recorded, 800 * UNIT - 2_666_666_667);
    let rest = locker.take(&id, &sale, &buyer, &i128::MAX, &price);
    assert_eq!(rest.collateral, 200 * UNIT);
    assert_eq!(
        first.paid + third.paid + rest.paid,
        500 * UNIT * 1_296 / 1_000
    );
    assert_eq!(fixture.eurc_of(&buyer), 500 * UNIT);
    assert_eq!(locker.backing(&fixture.eurc).recorded, 0);
    assert_eq!(locker.series(&id).open_sales, 0);
}

#[test]
fn a_full_clawback_still_lets_lenders_share_what_was_repaid() {
    let fixture = Fixture::new();
    let (id, lender, borrowers) = loans(&fixture, &[K, K, K]);
    let locker = &fixture.locker;
    let [honest, defaults, other] = [&borrowers[0], &borrowers[1], &borrowers[2]];
    let friend = fixture.funded(3 * K, 0);
    fixture.set_time(WINDOW_END - 1);
    locker.repay(&id, other, &friend, &(LOAN_DEBT / 2));
    fixture.claw_back(&locker.address, 3 * COLLATERAL);
    assert_eq!(repay_all(&fixture, id, honest), 0);

    fixture.oracle.set_failing(&true);
    let sale = locker.start_liquidation(&id, defaults, &lender);
    let take = || locker.try_take(&id, &sale, &friend, &i128::MAX, &ANY_PRICE);
    assert!(take().is_err());
    let write_off = |sale: u32| locker.try_write_off(&id, &sale);
    StellarAssetClient::new(&fixture.env, &fixture.eurc).mint(&locker.address, &UNIT);
    assert_eq!(write_off(sale), Err(Ok(LockerError::CollateralLeft)));
    fixture.claw_back(&locker.address, UNIT);
    locker.set_sale_breaker(&3, &fixture.guardian);
    assert_eq!(write_off(sale), Err(Ok(LockerError::SalesStopped)));
    locker.set_sale_breaker(&0, &fixture.guardian);
    let last = locker.start_liquidation(&id, other, &lender);
    fixture.set_time(WINDOW_END);
    let claims = fixture.claims_of(id, &lender);
    let redeem = || locker.try_redeem(&id, &lender, &claims);
    assert_eq!(write_off(sale), Ok(Ok(())));
    assert_eq!(redeem(), Err(Ok(LockerError::SeriesNotResolved)));
    assert_eq!(write_off(last), Ok(Ok(())));
    assert_eq!(write_off(last), Err(Ok(LockerError::SaleNotFound)));
    assert_eq!(redeem(), Ok(Ok(LOAN_DEBT + LOAN_DEBT / 2)));

    // What the issuer gives back later reaches the borrower who had repaid.
    let nothing = Err(Ok(LockerError::NothingOwed));
    let collect = || locker.try_withdraw_held(&fixture.eurc, honest, honest);
    assert_eq!(collect(), nothing);
    StellarAssetClient::new(&fixture.env, &fixture.eurc).mint(&locker.address, &COLLATERAL);
    let args = (fixture.eurc.clone(), honest.clone(), friend.clone()).into_val(&fixture.env);
    fixture.sign_only_at(&locker.address, &friend, "withdraw_held", args);
    assert!(locker
        .try_withdraw_held(&fixture.eurc, honest, &friend)
        .is_err());
    fixture.sign_all();
    assert_eq!(collect(), Ok(Ok(COLLATERAL)));
    assert_eq!(locker.backing(&fixture.eurc).recorded, 0);
}

#[test]
fn a_loan_of_ten_million_tokens_with_18_decimals_can_be_made_and_sold() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let name = String::from_str(env, "Test fund share");
    let issuer = Address::generate(env);
    let share = env.register(
        claim_wasm::WASM,
        (issuer, 18_u32, name.clone(), name.clone()),
    );
    let whole = 10_i128.pow(18);
    let amount = 9_000_000 * UNIT;
    let collateral = 10_000_000 * whole;
    let borrower = fixture.funded(amount, 0);
    ClaimTokenClient::new(env, &share).mint(&borrower, &collateral);

    let mut config = fixture.config();
    config.collateral_token = share.clone();
    let id = fixture.create(&config);
    fixture.set_time(config.commit_start);
    let (lender, offer) = fixture.offer(id, amount, 400);
    let sealed = fixture.seal(id, &borrower, Side::Bid, 400, 1);
    let bid = fixture
        .client
        .commit_bid(&id, &borrower, &amount, &collateral, &sealed, &None);
    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &bid, 400);
    fixture.after_reveal();
    fixture.client.clear(&id);
    fixture.client.settle(&id, &offer);
    fixture.client.settle(&id, &bid);

    fixture.set_time(WINDOW_END);
    fixture.oracle.set_price(&(EUR_USD * 1_000));
    let locker = &fixture.locker;
    let sale = locker.start_liquidation(&id, &borrower, &lender);
    let buyer = fixture.funded(2 * amount, 0);
    let target = locker.sale(&id, &sale).target;
    let bought = locker.take(&id, &sale, &buyer, &i128::MAX, &ANY_PRICE);
    assert_eq!(bought.paid, target);
    let shares = TokenClient::new(env, &share);
    assert_eq!(shares.balance(&buyer), bought.collateral);
    assert_eq!(shares.balance(&borrower), collateral - bought.collateral);
    let claims = fixture.claims_of(id, &lender);
    assert_eq!(locker.redeem(&id, &lender, &claims), claims);
}

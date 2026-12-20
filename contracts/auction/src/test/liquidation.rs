use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Address, IntoVal};
use usance_locker::Error as LockerError;

use super::setup::{Fixture, Loan, EUR_USD, LOAN_DEBT, LOAN_FACE, MATURITY, UNIT, WINDOW_END};

const K: i128 = 1_000 * UNIT;
const COLLATERAL: i128 = 1_200 * UNIT;
const PENALTY: i128 = 501_555_556;
const TARGET: i128 = LOAN_DEBT + PENALTY;
const STARTER_SHARE: i128 = 100_311_111;
const DUST: i128 = 50 * UNIT;
const ANY_PRICE: i128 = i128::MAX;
// The highest price at which 1,200 EURC no longer covers maintenance margin.
const UNSAFE_PRICE: i128 = 85_682_407_416_666;

fn at_risk(fixture: &Fixture) -> (Loan, u32, Address) {
    let loan = fixture.loan();
    let starter = fixture.funded(0, 0);
    fixture.oracle.set_price(&85_000_000_000_000);
    let sale = fixture
        .locker
        .start_liquidation(&loan.id, &loan.borrower, &starter);
    (loan, sale, starter)
}

#[test]
fn a_margin_sale_pays_lenders_then_starter_then_reserve_and_returns_the_surplus() {
    let fixture = Fixture::new();
    let (loan, sale, starter) = at_risk(&fixture);
    let (id, locker) = (loan.id, &fixture.locker);
    let started = fixture.env.ledger().timestamp();
    assert_eq!(locker.sale_price(&id, &sale).value, 102_000_000_000_000);
    assert_eq!(locker.sale(&id, &sale).target, TARGET);
    assert_eq!(locker.series(&id).debt, 0);
    assert_eq!(
        locker.try_repay(&id, &loan.borrower, &loan.borrower, &1),
        Err(Ok(LockerError::ObligationNotFound))
    );

    let buyer = fixture.funded(20 * K, 0);
    let first = locker.take(&id, &sale, &buyer, &(500 * UNIT), &102_000_000_000_000);
    assert_eq!((first.collateral, first.paid), (500 * UNIT, 510 * UNIT));
    assert_eq!(fixture.usdc_of(&starter), 0);

    fixture.set_time(started + 119);
    assert_eq!(locker.sale_price(&id, &sale).value, 100_980_000_000_000);
    let rest = locker.take(&id, &sale, &buyer, &COLLATERAL, &ANY_PRICE);
    assert_eq!(rest.paid, TARGET - 510 * UNIT);
    assert_eq!(rest.collateral, 5_379_943_225);
    assert_eq!(
        locker.try_take(&id, &sale, &buyer, &1, &ANY_PRICE),
        Err(Ok(LockerError::SaleNotFound))
    );

    let surplus = COLLATERAL - 500 * UNIT - rest.collateral;
    assert_eq!(fixture.eurc_of(&loan.borrower), surplus);
    assert_eq!(fixture.eurc_of(&buyer), COLLATERAL - surplus);
    assert_eq!(fixture.usdc_of(&starter), STARTER_SHARE);
    let reserve = PENALTY - STARTER_SHARE;
    assert_eq!(locker.reserve(&fixture.usdc), reserve);
    let series = locker.series(&id);
    assert_eq!((series.collected, series.on_sale), (LOAN_DEBT, 0));
    assert_eq!(series.open_sales, 0);

    fixture.set_time(WINDOW_END);
    assert_eq!(locker.redeem(&id, &loan.lender, &LOAN_FACE), LOAN_FACE);
    let treasury = Address::generate(&fixture.env);
    let args = (fixture.usdc.clone(), starter.clone(), reserve).into_val(&fixture.env);
    fixture.sign_only_at(&locker.address, &fixture.guardian, "withdraw_reserve", args);
    assert!(locker
        .try_withdraw_reserve(&fixture.usdc, &starter, &reserve)
        .is_err());
    fixture.sign_all();
    assert_eq!(
        locker.try_withdraw_reserve(&fixture.usdc, &treasury, &(reserve + 1)),
        Err(Ok(LockerError::InsufficientReserve))
    );
    locker.withdraw_reserve(&fixture.usdc, &treasury, &reserve);
    assert_eq!(fixture.usdc_of(&locker.address), LOAN_DEBT - LOAN_FACE);
    assert_eq!(fixture.eurc_of(&locker.address), 0);
}

#[test]
fn a_default_with_a_shortfall_pays_every_holder_the_same_share() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (small, small_offer) = fixture.offer(id, K, 400);
    let (large, large_offer) = fixture.offer(id, 3 * K, 400);
    let (payer, paid_bid) = fixture.bid(id, 2 * K, 400);
    let (defaulter, unpaid_bid) = fixture.bid(id, 2 * K, 400);
    let orders = [small_offer, large_offer, paid_bid, unpaid_bid];
    fixture.in_reveal_phase();
    for order in orders {
        fixture.reveal(id, order, 400);
    }
    fixture.after_reveal();
    fixture.client.clear(&id);
    for order in orders {
        fixture.client.settle(&id, &order);
    }
    let locker = &fixture.locker;
    let debt = locker.obligation(&id, &payer).debt;
    locker.repay(&id, &payer, &payer, &fixture.usdc_of(&payer).min(debt));

    let start = || locker.try_start_liquidation(&id, &defaulter, &defaulter);
    fixture.set_time(WINDOW_END - 1);
    assert_eq!(start(), Err(Ok(LockerError::Healthy)));
    fixture.set_time(WINDOW_END);
    let redeem = |holder: &Address, amount: i128| locker.try_redeem(&id, holder, &amount);
    assert_eq!(redeem(&small, 1), Err(Ok(LockerError::SeriesNotResolved)));
    fixture.oracle.set_price(&(EUR_USD / 4));
    let sale = start().unwrap().unwrap();
    assert_eq!(redeem(&small, 1), Err(Ok(LockerError::SeriesNotResolved)));
    let buyer = fixture.funded(10 * K, 0);
    let bought = locker.take(&id, &sale, &buyer, &i128::MAX, &ANY_PRICE);
    assert_eq!(
        (bought.collateral, bought.paid),
        (2_400 * UNIT, 7_776_000_000)
    );
    assert_eq!(fixture.usdc_of(&fixture.locker.address), debt + bought.paid);

    let (claims, cash) = (locker.series(&id).claims, locker.series(&id).collected);
    assert_eq!(cash, debt + bought.paid);
    let held = [&small, &large].map(|holder| fixture.claims_of(id, holder));
    assert_eq!(
        redeem(&large, held[1] / 2),
        Ok(Ok(held[1] / 2 * cash / claims))
    );
    assert_eq!(redeem(&small, held[0]), Ok(Ok(held[0] * cash / claims)));
    let rest = held[1] - held[1] / 2;
    assert_eq!(redeem(&large, rest), Ok(Ok(rest * cash / claims)));
    assert!(locker.series(&id).collected < 3);
    assert_eq!(locker.series(&id).claims, 0);
}

#[test]
fn a_sale_starts_only_on_an_unsafe_loan_with_a_working_price_under_the_cap() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let (id, locker) = (loan.id, &fixture.locker);
    let starter = fixture.funded(0, 0);
    let start = |borrower: &Address| locker.try_start_liquidation(&id, borrower, &starter);

    assert_eq!(start(&loan.borrower), Err(Ok(LockerError::Healthy)));
    fixture.oracle.set_price(&(UNSAFE_PRICE + 1));
    assert_eq!(start(&loan.borrower), Err(Ok(LockerError::Healthy)));
    fixture.oracle.set_price(&UNSAFE_PRICE);
    assert_eq!(start(&starter), Err(Ok(LockerError::ObligationNotFound)));
    fixture.oracle.set_failing(&true);
    assert_eq!(start(&loan.borrower), Err(Ok(LockerError::OracleFailed)));
    fixture.set_time(WINDOW_END);
    assert_eq!(start(&loan.borrower), Err(Ok(LockerError::OracleFailed)));
    fixture.oracle.set_failing(&false);
    assert_eq!(start(&loan.borrower), Ok(Ok(0)));
    assert_eq!(
        start(&loan.borrower),
        Err(Ok(LockerError::ObligationNotFound))
    );

    let fixture = Fixture::new();
    let mut config = fixture.config();
    config.liquidation.cap = TARGET + 1;
    let id = fixture.client.create_auction(&config);
    fixture.set_time(config.commit_start);
    let offer = fixture.offer(id, 3 * K, 400).1;
    let bids = [2 * K, K].map(|amount| fixture.bid(id, amount, 400));
    fixture.in_reveal_phase();
    for order in [offer, bids[0].1, bids[1].1] {
        fixture.reveal(id, order, 400);
    }
    fixture.after_reveal();
    fixture.client.clear(&id);
    for order in [offer, bids[0].1, bids[1].1] {
        fixture.client.settle(&id, &order);
    }
    fixture.oracle.set_price(&85_000_000_000_000);
    let locker = &fixture.locker;
    let start = |n: usize| locker.try_start_liquidation(&id, &bids[n].0, &bids[n].0);
    assert_eq!(start(0), Ok(Ok(0)));
    assert_eq!(start(1), Err(Ok(LockerError::SaleCapReached)));
    let buyer = fixture.funded(30 * K, 0);
    locker.take(&id, &0, &buyer, &i128::MAX, &ANY_PRICE);
    assert_eq!(start(1), Ok(Ok(1)));
}

#[test]
fn a_buyer_cannot_underpay_leave_dust_or_use_a_worn_out_price() {
    let fixture = Fixture::new();
    let (loan, sale, _) = at_risk(&fixture);
    let (id, locker) = (loan.id, &fixture.locker);
    let started = fixture.env.ledger().timestamp();
    let buyer = fixture.funded(20 * K, 0);
    let poor = fixture.funded(1, 0);
    let top = locker.sale_price(&id, &sale).value;
    let take = |amount: i128, price: i128| locker.try_take(&id, &sale, &buyer, &amount, &price);

    assert_eq!(take(K, top - 1), Err(Ok(LockerError::PriceTooHigh)));
    assert_eq!(take(0, top), Err(Ok(LockerError::InvalidAmount)));
    assert!(take(-K, top).is_err());
    assert!(locker.try_take(&id, &sale, &poor, &K, &top).is_err());
    assert_eq!(
        locker.try_restart_liquidation(&id, &sale),
        Err(Ok(LockerError::RestartNotNeeded))
    );

    let trimmed = take(1_030 * UNIT, top).unwrap().unwrap();
    assert_eq!(trimmed.paid, TARGET - DUST);
    assert!(trimmed.collateral < 1_030 * UNIT);
    assert_eq!(locker.sale(&id, &sale).target, DUST);
    assert_eq!(take(1, top), Err(Ok(LockerError::LeavesDust)));

    fixture.set_time(started + 3_000);
    assert_eq!(take(K, top).unwrap().unwrap().paid, DUST);

    let fixture = Fixture::new();
    let (loan, sale, _) = at_risk(&fixture);
    let (id, locker) = (loan.id, &fixture.locker);
    let started = fixture.env.ledger().timestamp();
    let buyer = fixture.funded(20 * K, 0);
    fixture.set_time(started + 50 * 60);
    assert!(!locker.sale_price(&id, &sale).needs_restart);
    fixture.set_time(started + 51 * 60);
    assert!(locker.sale_price(&id, &sale).needs_restart);
    let take = || locker.try_take(&id, &sale, &buyer, &COLLATERAL, &ANY_PRICE);
    assert_eq!(take(), Err(Ok(LockerError::RestartNeeded)));
    fixture.oracle.set_failing(&true);
    assert_eq!(
        locker.try_restart_liquidation(&id, &sale),
        Err(Ok(LockerError::OracleFailed))
    );
    fixture.oracle.set_failing(&false);
    fixture.oracle.set_price(&80_000_000_000_000);
    locker.restart_liquidation(&id, &sale);
    assert_eq!(locker.sale_price(&id, &sale).value, 96_000_000_000_000);
    assert!(take().is_ok());
}

#[test]
fn the_sale_breaker_stops_exactly_what_its_level_says_and_nothing_else() {
    let fixture = Fixture::new();
    let (loan, sale, _) = at_risk(&fixture);
    let (id, locker) = (loan.id, &fixture.locker);
    let started = fixture.env.ledger().timestamp();
    let buyer = fixture.funded(20 * K, 0);
    let set = |level: u32, caller: &Address| locker.try_set_sale_breaker(&level, caller);
    let stopped = LockerError::SalesStopped;

    for wrong in [&fixture.admin, &buyer] {
        assert!(set(3, wrong).is_err());
    }
    assert_eq!(
        set(4, &fixture.guardian),
        Err(Ok(LockerError::InvalidLevel))
    );
    let take = || locker.try_take(&id, &sale, &buyer, &(100 * UNIT), &ANY_PRICE);
    let restart = || locker.try_restart_liquidation(&id, &sale);
    set(3, &fixture.guardian).unwrap().unwrap();
    assert_eq!(take(), Err(Ok(stopped)));
    set(2, &fixture.guardian).unwrap().unwrap();
    assert!(take().is_ok());
    fixture.set_time(started + 3_601);
    assert_eq!(restart(), Err(Ok(stopped)));
    set(1, &fixture.guardian).unwrap().unwrap();
    assert!(restart().is_ok());

    let fixture = Fixture::new();
    let loan = fixture.loan();
    let locker = &fixture.locker;
    locker.set_sale_breaker(&3, &fixture.guardian);
    let borrower = &loan.borrower;
    fixture.oracle.set_price(&UNSAFE_PRICE);
    assert_eq!(
        locker.try_start_liquidation(&loan.id, borrower, borrower),
        Err(Ok(stopped))
    );
    fixture.set_time(MATURITY);
    let friend = fixture.funded(2 * K, K);
    locker.add_collateral(&loan.id, borrower, &friend, &UNIT);
    locker.repay(&loan.id, borrower, &friend, &LOAN_DEBT);
    fixture.set_time(WINDOW_END);
    assert_eq!(locker.redeem(&loan.id, &loan.lender, &LOAN_FACE), LOAN_FACE);
}

#[test]
fn a_borrower_or_starter_who_cannot_be_paid_cannot_block_a_sale_or_a_repayment() {
    let fixture = Fixture::new();
    let (loan, sale, starter) = at_risk(&fixture);
    let (id, locker) = (loan.id, &fixture.locker);
    fixture.freeze(&fixture.eurc, &loan.borrower, true);
    fixture.freeze(&fixture.usdc, &starter, true);
    let buyer = fixture.funded(20 * K, 0);
    let bought = locker.take(&id, &sale, &buyer, &COLLATERAL, &ANY_PRICE);
    let surplus = COLLATERAL - bought.collateral;
    assert_eq!(bought.paid, TARGET);
    assert_eq!(locker.held(&fixture.eurc, &loan.borrower), surplus);
    assert_eq!(locker.held(&fixture.usdc, &starter), STARTER_SHARE);

    let safe = fixture.funded(0, 0);
    let args = (fixture.eurc.clone(), loan.borrower.clone(), buyer.clone()).into_val(&fixture.env);
    fixture.sign_only_at(&locker.address, &buyer, "withdraw_held", args);
    assert!(locker
        .try_withdraw_held(&fixture.eurc, &loan.borrower, &buyer)
        .is_err());
    fixture.sign_all();
    assert_eq!(
        locker.withdraw_held(&fixture.eurc, &loan.borrower, &safe),
        surplus
    );
    assert_eq!(
        locker.try_withdraw_held(&fixture.eurc, &loan.borrower, &safe),
        Err(Ok(LockerError::NothingOwed))
    );
    assert_eq!(fixture.eurc_of(&locker.address), 0);

    let fixture = Fixture::new();
    let loan = fixture.loan();
    let friend = fixture.funded(2 * K, 0);
    fixture.freeze(&fixture.eurc, &loan.borrower, true);
    fixture
        .locker
        .repay(&loan.id, &loan.borrower, &friend, &LOAN_DEBT);
    assert_eq!(
        fixture.locker.held(&fixture.eurc, &loan.borrower),
        COLLATERAL
    );
}

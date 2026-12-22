use soroban_sdk::{testutils::Address as _, token::TokenClient, Address};
use usance_locker::Error as LockerError;

use super::setup::{Fixture, EUR_USD, WINDOW_END};
use crate::{AuctionContract, AuctionContractClient, Error};

const ANY_PRICE: i128 = i128::MAX;

#[test]
fn claims_burned_outside_redeem_leave_no_recovered_cash_behind() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let locker = &fixture.locker;
    fixture.set_time(WINDOW_END);
    fixture.oracle.set_price(&(EUR_USD / 4));
    let sale = locker.start_liquidation(&loan.id, &loan.borrower, &loan.borrower);
    let buyer = fixture.funded(100_000 * super::setup::UNIT, 0);
    locker.take(&loan.id, &sale, &buyer, &i128::MAX, &ANY_PRICE);
    let cash = locker.series(&loan.id).collected;
    let claims = fixture.claims_of(loan.id, &loan.lender);
    assert!(cash < claims);

    let claim_token = TokenClient::new(&fixture.env, &locker.series(&loan.id).claim_token);
    claim_token.burn(&loan.lender, &(claims / 2));
    let paid = locker.redeem(&loan.id, &loan.lender, &(claims - claims / 2));
    assert_eq!(paid, cash);
    assert_eq!(locker.series(&loan.id).collected, 0);
}

#[test]
fn a_defaulted_borrower_cannot_take_collateral_out_before_its_sale() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let locker = &fixture.locker;
    fixture.set_time(WINDOW_END);
    let held = locker.obligation(&loan.id, &loan.borrower).collateral;
    assert_eq!(
        locker.try_withdraw_collateral(&loan.id, &loan.borrower, &(held / 10)),
        Err(Ok(LockerError::WindowClosed))
    );
    assert_eq!(locker.obligation(&loan.id, &loan.borrower).collateral, held);
}

#[test]
fn an_auction_takes_only_a_locker_built_for_it() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    let fresh = AuctionContractClient::new(
        env,
        &env.register(
            AuctionContract,
            (
                fixture.admin.clone(),
                fixture.guardian.clone(),
                fixture.oracle.address.clone(),
            ),
        ),
    );
    assert_eq!(
        fresh.try_set_locker(&fixture.locker.address),
        Err(Ok(Error::WrongLocker))
    );
    assert!(fresh.try_set_locker(&Address::generate(env)).is_err());
    assert_eq!(fresh.locker(), None);
}

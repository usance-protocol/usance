use soroban_sdk::token::TokenClient;

use super::setup::{Fixture, EUR_USD, WINDOW_END};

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

use soroban_sdk::{testutils::Address as _, token::TokenClient, Address};
use usance_auction::{OrderStatus, Side};

use super::setup::{Fixture, DAY, UNIT};
use crate::Account;

const K: i128 = 1_000 * UNIT;

fn invariant(fixture: &Fixture, lenders: &[&Address]) {
    let recorded: i128 = lenders
        .iter()
        .map(|lender| fixture.vault.account(lender).b_tokens)
        .sum();
    assert_eq!(fixture.vault.shares(), recorded);
    let held = fixture
        .pool
        .get_positions(&fixture.vault.address)
        .supply
        .get(fixture.vault.config().reserve_index)
        .unwrap_or(0);
    assert!(held >= recorded);
    assert_eq!(fixture.usdc_of(&fixture.vault.address), 0);
}

#[test]
fn a_lender_earns_in_blend_lends_through_a_sealed_slot_and_is_repaid_into_blend() {
    let fixture = Fixture::new();
    let ada = fixture.lender(3 * K);
    let bea = fixture.lender(3 * K);
    fixture.vault.deposit(&ada, &(2 * K));
    fixture.vault.deposit(&bea, &(2 * K));
    let ada_in = fixture.vault.value(&ada);
    assert!((2 * K - 2..=2 * K).contains(&ada_in));
    invariant(&fixture, &[&ada, &bea]);

    let ada_seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 1);
    let bea_seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 500, 2);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &0, &K, &ada_seal, &None);
    fixture
        .vault
        .queue_offer(&bea, &fixture.schedule_id, &0, &K, &bea_seal, &None);
    assert_eq!(fixture.vault.account(&ada).queued, 1);

    let id = fixture.open(0);
    let keeper = Address::generate(&fixture.env);
    let _ = keeper;
    let ada_order = fixture.vault.commit_queued(&ada, &fixture.schedule_id, &0);
    let bea_order = fixture.vault.commit_queued(&bea, &fixture.schedule_id, &0);
    assert_eq!(fixture.vault.queued(&ada, &fixture.schedule_id, &0), None);
    let ada_account: Account = fixture.vault.account(&ada);
    assert_eq!((ada_account.queued, ada_account.orders), (0, 1));
    invariant(&fixture, &[&ada, &bea]);

    let borrower = fixture.borrower(10 * K, 2 * K);
    let bid_seal = fixture.seal_slot(0, &borrower, Side::Bid, 400, 3);
    let bid = fixture
        .auction
        .commit_bid(&id, &borrower, &K, &(1_200 * UNIT), &bid_seal, &None);

    fixture.to_reveal(0);
    fixture.auction.reveal(
        &id,
        &fixture.vault_order(&ada_order),
        &300,
        &fixture.salt(1),
    );
    fixture.auction.reveal(
        &id,
        &fixture.vault_order(&bea_order),
        &500,
        &fixture.salt(2),
    );
    fixture.auction.reveal(&id, &bid, &400, &fixture.salt(3));
    fixture.to_clear(0);
    fixture.auction.clear(&id);
    fixture
        .auction
        .settle(&id, &fixture.vault_order(&ada_order));
    let bea_cash = fixture.vault.collect(&id, &bea_order);
    let ada_cash = fixture.vault.collect(&id, &ada_order);
    fixture.auction.settle(&id, &bid);

    assert_eq!(ada_cash, K / 200);
    assert_eq!(bea_cash, K + K / 200);
    let face = fixture.vault.claims(&ada, &id);
    assert!(face > K);
    assert_eq!(fixture.vault.claims(&bea, &id), 0);
    assert_eq!(
        fixture
            .auction
            .order(&id, &fixture.vault_order(&ada_order))
            .status,
        OrderStatus::Settled
    );
    assert_eq!(fixture.vault.position(&id, &ada_order), None);
    assert!(fixture.vault.try_collect(&id, &ada_order).is_err());
    let series = fixture.locker.series(&id);
    assert_eq!(
        TokenClient::new(&fixture.env, &series.claim_token).balance(&fixture.vault.address),
        face
    );
    invariant(&fixture, &[&ada, &bea]);

    fixture.set_time(fixture.maturity(0) - DAY);
    let debt = fixture.locker.obligation(&id, &borrower).debt;
    fixture.locker.repay(&id, &borrower, &borrower, &debt);
    fixture.set_time(fixture.maturity(0) + DAY);
    let paid = fixture.vault.redeem_matured(&ada, &id);
    assert_eq!(paid, face);
    assert_eq!(fixture.vault.account(&ada).series, 0);
    invariant(&fixture, &[&ada, &bea]);

    for (lender, start) in [(&ada, 3 * K), (&bea, 3 * K)] {
        let shares = fixture.vault.account(lender).b_tokens;
        fixture.vault.withdraw(lender, &shares, lender);
        assert_eq!(fixture.vault.account(lender).b_tokens, 0);
        assert!(fixture.usdc_of(lender) > start - 2);
    }
    assert!(fixture.usdc_of(&ada) > 3 * K + face - K - 2);
    invariant(&fixture, &[&ada, &bea]);
    assert_eq!(fixture.vault.shares(), 0);
}

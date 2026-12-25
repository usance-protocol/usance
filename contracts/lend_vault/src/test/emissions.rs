use super::setup::{jump, Fixture, DAY, UNIT};
use crate::Error;

const K: i128 = 1_000 * UNIT;

#[test]
fn blnd_follows_each_lenders_b_tokens_over_time_and_never_exceeds_what_blend_paid() {
    let fixture = Fixture::new();
    let ada = fixture.lender(500 * K);
    let bea = fixture.lender(500 * K);
    fixture.vault.deposit(&ada, &(500 * K));
    jump(&fixture.env, DAY);
    fixture.vault.deposit(&bea, &(500 * K));
    let ada_alone = fixture.vault.claim_blnd(&ada, &ada);
    assert!(ada_alone > 0);
    assert_eq!(fixture.vault.account(&bea).blnd, 0);
    jump(&fixture.env, DAY);

    let ada_shared = fixture.vault.claim_blnd(&ada, &ada);
    let bea_shared = fixture.vault.claim_blnd(&bea, &bea);
    assert!(bea_shared > 0);
    assert!((ada_shared - bea_shared).abs() * 1_000 <= bea_shared);
    assert!(ada_alone > ada_shared);
    assert_eq!(fixture.blnd_of(&ada), ada_alone + ada_shared);
    assert_eq!(fixture.blnd_of(&bea), bea_shared);

    let (claimed, paid) = fixture.vault.emissions();
    assert_eq!(paid, ada_alone + ada_shared + bea_shared);
    assert!(paid <= claimed);
    assert_eq!(fixture.blnd_of(&fixture.vault.address), claimed - paid);
    assert!(claimed - paid <= 2);
    assert_eq!(
        fixture.vault.try_claim_blnd(&bea, &bea),
        Err(Ok(Error::NothingOwed))
    );
}

#[test]
fn b_tokens_away_in_an_offer_earn_no_blnd_while_away() {
    let fixture = Fixture::new();
    let ada = fixture.lender(500 * K);
    let bea = fixture.lender(500 * K);
    fixture.vault.deposit(&ada, &(500 * K));
    fixture.vault.deposit(&bea, &(500 * K));
    let seal = fixture.seal_slot(
        0,
        &fixture.vault.address,
        usance_auction::Side::Offer,
        300,
        1,
    );
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &0, &(400 * K), &seal, &None);
    fixture.open(0);
    fixture.vault.commit_queued(&ada, &fixture.schedule_id, &0);
    fixture.vault.claim_blnd(&ada, &ada);
    fixture.vault.claim_blnd(&bea, &bea);
    jump(&fixture.env, 6 * 3_600);
    let ada_away = fixture.vault.claim_blnd(&ada, &ada);
    let bea_home = fixture.vault.claim_blnd(&bea, &bea);
    let ada_left = fixture.vault.account(&ada).b_tokens;
    let bea_left = fixture.vault.account(&bea).b_tokens;
    assert!(ada_left * 4 < bea_left);
    assert!((ada_away * bea_left - bea_home * ada_left).abs() * 100 <= bea_home * ada_left);
}

use super::setup::{Fixture, UNIT};
use crate::{Error, OrderKey, OrderStatus, Side};

#[test]
fn an_order_lands_where_its_simulation_said_when_another_commit_lands_first() {
    let f = Fixture::new();
    f.sign_all();
    let id = f.in_commit_phase();
    let amount = 1_000 * UNIT;
    let first = f.funded(2 * amount, 0);
    let second = f.funded(2 * amount, 0);
    let first_sealed = f.seal(id, &first, Side::Offer, 400, 1);
    let second_sealed = f.seal(id, &second, Side::Offer, 410, 2);

    let simulated = OrderKey {
        owner: first.clone(),
        commitment: first_sealed.clone(),
    };
    f.client
        .commit_offer(&id, &second, &amount, &second_sealed, &None);
    let landed = f
        .client
        .commit_offer(&id, &first, &amount, &first_sealed, &None);

    assert_eq!(landed, simulated);
}

#[test]
fn the_same_owner_cannot_commit_the_same_commitment_twice() {
    let f = Fixture::new();
    f.sign_all();
    let id = f.in_commit_phase();
    let amount = 1_000 * UNIT;
    let lender = f.funded(4 * amount, 0);
    let sealed = f.seal(id, &lender, Side::Offer, 400, 1);
    f.client.commit_offer(&id, &lender, &amount, &sealed, &None);

    assert_eq!(
        f.client
            .try_commit_offer(&id, &lender, &amount, &sealed, &None),
        Err(Ok(Error::DuplicateOrder))
    );
    assert_eq!(
        f.usdc_of(&lender),
        4 * amount
            - amount
            - f.client
                .order(
                    &id,
                    &OrderKey {
                        owner: lender.clone(),
                        commitment: sealed.clone()
                    }
                )
                .bond
    );
}

#[test]
fn a_copied_commitment_from_another_account_neither_blocks_nor_reveals_the_original() {
    let f = Fixture::new();
    f.sign_all();
    let id = f.in_commit_phase();
    let amount = 1_000 * UNIT;
    let victim = f.funded(2 * amount, 0);
    let copier = f.funded(2 * amount, 0);
    let sealed = f.seal(id, &victim, Side::Offer, 400, 1);

    let copied = f.client.commit_offer(&id, &copier, &amount, &sealed, &None);
    let original = f.client.commit_offer(&id, &victim, &amount, &sealed, &None);
    assert_ne!(copied, original);

    f.in_reveal_phase();
    assert_eq!(
        f.client.try_reveal(&id, &copied, &400, &f.salt(1)),
        Err(Ok(Error::CommitmentMismatch))
    );
    assert_eq!(
        f.client.reveal(&id, &original, &400, &f.salt(1)),
        OrderStatus::Revealed
    );
}

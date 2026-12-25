use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    Address, IntoVal,
};
use usance_auction::Side;

use super::setup::{mint, Fixture, UNIT};
use crate::Error;

const K: i128 = 1_000 * UNIT;

fn only(
    fixture: &Fixture,
    signer: &Address,
    fn_name: &str,
    args: soroban_sdk::Vec<soroban_sdk::Val>,
) {
    fixture.env.mock_auths(&[MockAuth {
        address: signer,
        invoke: &MockAuthInvoke {
            contract: &fixture.vault.address,
            fn_name,
            args,
            sub_invokes: &[],
        },
    }]);
}

#[test]
fn nobody_moves_another_lenders_balance_offers_claims_or_blnd() {
    let fixture = Fixture::new();
    let ada = fixture.lender(2 * K);
    let eve = fixture.lender(2 * K);
    fixture.vault.deposit(&ada, &K);
    let shares = fixture.vault.account(&ada).b_tokens;
    let seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 1);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &0, &(100 * UNIT), &seal, &None);

    only(
        &fixture,
        &eve,
        "withdraw",
        (&ada, shares, &eve).into_val(&fixture.env),
    );
    assert!(fixture.vault.try_withdraw(&ada, &shares, &eve).is_err());
    only(
        &fixture,
        &eve,
        "cancel_queued",
        (&ada, fixture.schedule_id, 0u32).into_val(&fixture.env),
    );
    assert!(fixture
        .vault
        .try_cancel_queued(&ada, &fixture.schedule_id, &0)
        .is_err());
    only(
        &fixture,
        &eve,
        "claim_blnd",
        (&ada, &eve).into_val(&fixture.env),
    );
    assert!(fixture.vault.try_claim_blnd(&ada, &eve).is_err());
    only(
        &fixture,
        &eve,
        "take_claims",
        (&ada, 0u32, &eve).into_val(&fixture.env),
    );
    assert!(fixture.vault.try_take_claims(&ada, &0, &eve).is_err());
    fixture.env.mock_all_auths();

    assert_eq!(
        fixture.vault.try_withdraw(&eve, &shares, &eve),
        Err(Ok(Error::InsufficientBalance))
    );
    assert_eq!(fixture.vault.account(&ada).b_tokens, shares);
    assert!(fixture
        .vault
        .queued(&ada, &fixture.schedule_id, &0)
        .is_some());

    let id = fixture.open(0);
    let order = fixture.vault.commit_queued(&ada, &fixture.schedule_id, &0);
    assert_eq!(
        fixture.vault.try_cancel_committed(&eve, &id, &order),
        Err(Ok(Error::NotOwner))
    );
    fixture.vault.cancel_committed(&ada, &id, &order);
    assert_eq!(fixture.vault.account(&ada).orders, 0);
    assert!(fixture.vault.value(&ada) >= K - 3);
}

#[test]
fn a_donation_changes_no_balance_and_the_cap_counts_only_recorded_b_tokens() {
    let fixture = Fixture::new();
    let ada = fixture.lender(2 * K);
    fixture.vault.deposit(&ada, &K);
    let before = fixture.vault.account(&ada).b_tokens;
    mint(&fixture.env, &fixture.usdc, &fixture.vault.address, 5 * K);
    assert_eq!(fixture.vault.account(&ada).b_tokens, before);
    assert_eq!(fixture.vault.shares(), before);

    fixture.vault.set_cap(&(K + 10 * UNIT));
    assert_eq!(
        fixture.vault.try_deposit(&ada, &(20 * UNIT)),
        Err(Ok(Error::CapReached))
    );
    fixture.vault.deposit(&ada, &(5 * UNIT));
    only(&fixture, &ada, "set_cap", (0i128,).into_val(&fixture.env));
    assert!(fixture.vault.try_set_cap(&0).is_err());
}

#[test]
fn a_pause_stops_new_money_and_never_an_exit() {
    let fixture = Fixture::new();
    let ada = fixture.lender(3 * K);
    fixture.vault.deposit(&ada, &(2 * K));
    let seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 1);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &0, &K, &seal, &None);
    let seal_two = fixture.seal_slot(1, &fixture.vault.address, Side::Offer, 300, 1);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &1, &K, &seal_two, &None);
    let id = fixture.open(0);
    let order = fixture.vault.commit_queued(&ada, &fixture.schedule_id, &0);

    fixture.vault.pause(&fixture.guardian);
    assert!(fixture.vault.try_deposit(&ada, &K).is_err());
    assert!(fixture
        .vault
        .try_queue_offer(&ada, &fixture.schedule_id, &2, &K, &seal, &None)
        .is_err());

    fixture.to_reveal(0);
    fixture.to_clear(0);
    fixture.auction.clear(&id);
    assert_eq!(fixture.vault.collect(&id, &order), K + K / 200);
    fixture.vault.cancel_queued(&ada, &fixture.schedule_id, &1);
    let shares = fixture.vault.account(&ada).b_tokens;
    fixture.vault.withdraw(&ada, &shares, &ada);
    assert_eq!(fixture.vault.account(&ada).b_tokens, 0);
    assert!(fixture.usdc_of(&ada) >= 3 * K - 3);
}

#[test]
fn a_commit_blend_cannot_pay_fails_whole_and_the_offer_waits() {
    let fixture = Fixture::new();
    let ada = fixture.lender(400 * K);
    fixture.vault.deposit(&ada, &(400 * K));
    let seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 1);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &0, &(300 * K), &seal, &None);
    let shares = fixture.vault.account(&ada).b_tokens;
    let id = fixture.open(0);

    let reserve = fixture.pool.get_reserve(&fixture.usdc);
    let supplied = reserve.data.b_supply * reserve.data.b_rate / 1_000_000_000_000;
    let owed = reserve.data.d_supply * reserve.data.d_rate / 1_000_000_000_000;
    fixture.blend_borrower(0, supplied * 94 / 100 - owed);

    assert_eq!(
        fixture
            .vault
            .try_commit_queued(&ada, &fixture.schedule_id, &0)
            .err(),
        Some(Err(soroban_sdk::InvokeError::Contract(1207)))
    );
    assert_eq!(fixture.vault.account(&ada).b_tokens, shares);
    assert!(fixture
        .vault
        .queued(&ada, &fixture.schedule_id, &0)
        .is_some());
    assert_eq!(
        fixture
            .auction
            .try_order(&id, &fixture.vault_order(&seal))
            .err(),
        Some(Ok(usance_auction::Error::OrderNotFound))
    );
}

#[test]
fn every_list_a_lender_grows_is_bounded() {
    let fixture = Fixture::new();
    let ada = fixture.lender(2 * K);
    fixture.vault.deposit(&ada, &K);
    let seal = |slot: u32| fixture.seal_slot(slot, &fixture.vault.address, Side::Offer, 300, 1);
    for slot in 0..26u32 {
        fixture.vault.queue_offer(
            &ada,
            &fixture.schedule_id,
            &slot,
            &(10 * UNIT),
            &seal(slot),
            &None,
        );
    }
    assert_eq!(
        fixture.vault.try_queue_offer(
            &ada,
            &fixture.schedule_id,
            &26,
            &(10 * UNIT),
            &seal(26),
            &None
        ),
        Err(Ok(Error::TooManyQueued))
    );
    assert_eq!(
        fixture.vault.try_queue_offer(
            &ada,
            &fixture.schedule_id,
            &0,
            &(10 * UNIT),
            &seal(0),
            &None
        ),
        Err(Ok(Error::AlreadyQueued))
    );
    let too_long = soroban_sdk::Bytes::from_array(&fixture.env, &[0u8; 1_025]);
    let bea = Address::generate(&fixture.env);
    assert_eq!(
        fixture.vault.try_queue_offer(
            &bea,
            &fixture.schedule_id,
            &0,
            &(10 * UNIT),
            &seal(0),
            &Some(too_long)
        ),
        Err(Ok(Error::SealedTooLong))
    );
}

#[test]
fn an_unrevealed_vault_offer_costs_only_its_own_lenders_bond() {
    let fixture = Fixture::new();
    let ada = fixture.lender(2 * K);
    let bea = fixture.lender(2 * K);
    fixture.vault.deposit(&ada, &(2 * K));
    fixture.vault.deposit(&bea, &(2 * K));
    let ada_seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 1);
    let bea_seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 2);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &0, &K, &ada_seal, &None);
    fixture
        .vault
        .queue_offer(&bea, &fixture.schedule_id, &0, &K, &bea_seal, &None);
    let id = fixture.open(0);
    let ada_order = fixture.vault.commit_queued(&ada, &fixture.schedule_id, &0);
    let bea_order = fixture.vault.commit_queued(&bea, &fixture.schedule_id, &0);
    let borrower = fixture.borrower(10 * K, 2 * K);
    let bid_seal = fixture.seal_slot(0, &borrower, Side::Bid, 400, 3);
    let bid = fixture
        .auction
        .commit_bid(&id, &borrower, &K, &(1_200 * UNIT), &bid_seal, &None);
    fixture.to_reveal(0);
    fixture.auction.reveal(
        &id,
        &fixture.vault_order(&bea_order),
        &300,
        &fixture.salt(2),
    );
    fixture.auction.reveal(&id, &bid, &400, &fixture.salt(3));
    fixture.to_clear(0);
    fixture.auction.clear(&id);
    assert_eq!(fixture.vault.collect(&id, &ada_order), K);
    assert_eq!(fixture.vault.collect(&id, &bea_order), K / 200);
    assert!(fixture.vault.claims(&bea, &id) > K);
    assert_eq!(fixture.vault.claims(&ada, &id), 0);
}

#[test]
fn an_exit_never_waits_on_blend_rewards() {
    let fixture = Fixture::new();
    let wrong_blnd = fixture
        .env
        .register_stellar_asset_contract_v2(Address::generate(&fixture.env))
        .address();
    let vault = crate::LendVaultClient::new(
        &fixture.env,
        &fixture.env.register(
            crate::LendVault,
            (
                Address::generate(&fixture.env),
                fixture.guardian.clone(),
                crate::VaultSetup {
                    auction: fixture.auction.address.clone(),
                    pool: fixture.pool.address.clone(),
                    asset: fixture.usdc.clone(),
                    blnd: wrong_blnd,
                    cap: super::setup::CAP,
                },
            ),
        ),
    );
    let ada = fixture.lender(500 * K);
    vault.deposit(&ada, &(500 * K));
    super::setup::jump(&fixture.env, super::setup::DAY);
    let shares = vault.account(&ada).b_tokens;
    vault.withdraw(&ada, &shares, &ada);
    assert_eq!(vault.account(&ada).b_tokens, 0);
    assert!(fixture.usdc_of(&ada) >= 500 * K - 2);
}

#[test]
fn nothing_can_be_sent_to_the_vault_itself_where_it_would_belong_to_nobody() {
    let fixture = Fixture::new();
    let ada = fixture.lender(2 * K);
    fixture.vault.deposit(&ada, &K);
    let shares = fixture.vault.account(&ada).b_tokens;
    let vault = fixture.vault.address.clone();
    assert_eq!(
        fixture.vault.try_withdraw(&ada, &shares, &vault),
        Err(Ok(Error::InvalidRecipient))
    );
    assert_eq!(
        fixture.vault.try_claim_blnd(&ada, &vault),
        Err(Ok(Error::InvalidRecipient))
    );
    assert_eq!(
        fixture.vault.try_take_claims(&ada, &0, &vault),
        Err(Ok(Error::InvalidRecipient))
    );
    assert_eq!(fixture.vault.account(&ada).b_tokens, shares);
}

#[test]
fn a_queued_offer_commits_only_inside_its_own_slots_commit_window() {
    let fixture = Fixture::new();
    let ada = fixture.lender(2 * K);
    fixture.vault.deposit(&ada, &K);
    let seal = fixture.seal_slot(1, &fixture.vault.address, Side::Offer, 300, 1);
    fixture
        .vault
        .queue_offer(&ada, &fixture.schedule_id, &1, &(100 * UNIT), &seal, &None);
    assert_eq!(
        fixture
            .vault
            .try_commit_queued(&ada, &fixture.schedule_id, &1),
        Err(Ok(Error::SlotNotOpen))
    );
    assert_eq!(
        fixture
            .vault
            .try_commit_queued(&ada, &fixture.schedule_id, &0),
        Err(Ok(Error::NotQueued))
    );
    fixture.open(1);
    fixture.to_reveal(1);
    assert_eq!(
        fixture
            .vault
            .try_commit_queued(&ada, &fixture.schedule_id, &1),
        Err(Ok(Error::WrongPhase))
    );
    assert!(fixture
        .vault
        .queued(&ada, &fixture.schedule_id, &1)
        .is_some());
}

#[test]
fn a_lender_cannot_block_another_by_copying_a_queued_commitment() {
    let fixture = Fixture::new();
    let ada = fixture.lender(400 * K);
    let mallory = fixture.lender(400 * K);
    fixture.vault.deposit(&ada, &(400 * K));
    fixture.vault.deposit(&mallory, &(400 * K));
    let seal = fixture.seal_slot(0, &fixture.vault.address, Side::Offer, 300, 1);
    let ciphertext = soroban_sdk::Bytes::from_array(&fixture.env, &[9u8; 64]);
    fixture.vault.queue_offer(
        &ada,
        &fixture.schedule_id,
        &0,
        &(100 * K),
        &seal,
        &Some(ciphertext.clone()),
    );
    let copied = fixture
        .vault
        .queued(&ada, &fixture.schedule_id, &0)
        .unwrap();
    let mallory_queued = fixture.vault.try_queue_offer(
        &mallory,
        &fixture.schedule_id,
        &0,
        &K,
        &copied.commitment,
        &copied.sealed,
    );
    let id = fixture.open(0);
    if mallory_queued.is_ok() {
        let _ = fixture
            .vault
            .try_commit_queued(&mallory, &fixture.schedule_id, &0);
    }

    assert_eq!(
        fixture
            .vault
            .try_commit_queued(&ada, &fixture.schedule_id, &0)
            .map_err(|_| ()),
        Ok(Ok(seal.clone()))
    );
    assert_eq!(fixture.vault.position(&id, &seal).unwrap().lender, ada);
    assert_eq!(
        mallory_queued.map_err(|error| error.ok()),
        Err(Some(Error::CommitmentTaken))
    );
}

use soroban_sdk::testutils::{Address as _, MockAuth, MockAuthInvoke};
use soroban_sdk::token::{StellarAssetClient, TokenClient};
use soroban_sdk::{Address, Error as HostError, IntoVal};
use usance_interfaces::claim::ClaimTokenClient;
use usance_locker::{Error as LockerError, Health};

use super::setup::{split, Fixture, EUR_USD, LOAN_DEBT, LOAN_FACE, UNIT, WINDOW_END};
use crate::{AuctionContract, AuctionContractClient, Error, OrderKey, OrderStatus};

const K: i128 = 1_000 * UNIT;
const FEE: i128 = 2_333_334;
const COLLATERAL: i128 = 1_200 * UNIT;
const FREE_COLLATERAL: i128 = 2_247_530_862;

#[test]
fn a_matched_order_settles_once_for_its_owner_whoever_calls_and_even_when_paused() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (lender, offer) = fixture.offer(id, K, 400);
    let (borrower, bid) = fixture.bid(id, K, 400);
    let (_, silent) = fixture.offer(id, K, 100);
    let (_, voided) = fixture.bid(id, K, 400);
    let settle = |order: &OrderKey| fixture.client.try_settle(&id, order);

    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &bid, 400);
    fixture.oracle.set_price(&(EUR_USD / 2));
    fixture.reveal(id, &voided, 400);
    assert_eq!(
        fixture.client.order(&id, &voided).status,
        OrderStatus::Voided
    );
    assert_eq!(settle(&offer), Err(Ok(Error::WrongPhase)));
    fixture.after_reveal();
    assert_eq!(settle(&offer), Err(Ok(Error::WrongPhase)));

    fixture.client.clear(&id);
    fixture.client.pause(&fixture.guardian);
    fixture.env.mock_auths(&[]);
    assert_eq!(settle(&offer), Ok(Ok(K)));
    assert_eq!(settle(&bid), Ok(Ok(K)));
    for order in [&offer, &bid, &silent, &voided] {
        assert_eq!(settle(order), Err(Ok(Error::WrongOrderStatus)));
    }
    let never_stored = OrderKey {
        owner: lender.clone(),
        commitment: fixture.sealed(),
    };
    assert_eq!(settle(&never_stored), Err(Ok(Error::OrderNotFound)));
    assert_eq!(
        fixture.client.try_refund(&id, &offer),
        Err(Ok(Error::NotRefundable))
    );
    assert_eq!(
        fixture.client.try_refund(&id, &bid),
        Err(Ok(Error::NotRefundable))
    );

    assert_eq!(
        (fixture.usdc_of(&lender), fixture.claims_of(id, &lender)),
        (K, LOAN_FACE)
    );
    assert_eq!(
        (fixture.usdc_of(&borrower), fixture.eurc_of(&borrower)),
        (2 * K - FEE, 0)
    );
    let obligation = fixture.locker.obligation(&id, &borrower);
    assert_eq!(
        (obligation.debt, obligation.collateral),
        (LOAN_DEBT, COLLATERAL)
    );
    assert_eq!(fixture.client.reserve(&fixture.usdc), FEE);
}

#[test]
fn only_the_auction_can_open_series_debts_and_claims() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let env = &fixture.env;
    let stranger = fixture.funded(K, K);
    let locker = &fixture.locker;
    let series = locker.series(&loan.id);
    let claim = ClaimTokenClient::new(env, &series.claim_token);

    for signer in [
        None,
        Some(&stranger),
        Some(&fixture.admin),
        Some(&loan.lender),
    ] {
        let sign = |fn_name: &str, args| match signer {
            Some(signer) => fixture.sign_only_at(&locker.address, signer, fn_name, args),
            None => env.mock_auths(&[]),
        };
        sign("open_series", (7_u32, series.params.clone()).into_val(env));
        assert!(locker.try_open_series(&7, &series.params).is_err());
        sign(
            "open_obligation",
            (loan.id, stranger.clone(), 1_i128, 1_i128, 0_i128).into_val(env),
        );
        assert!(locker
            .try_open_obligation(&loan.id, &stranger, &1, &1, &0)
            .is_err());
        sign(
            "mint_claim",
            (loan.id, stranger.clone(), K, K).into_val(env),
        );
        assert!(locker.try_mint_claim(&loan.id, &stranger, &1, &K).is_err());
        let move_collateral = (fixture.eurc.clone(), stranger.clone(), 1_i128);
        if let Some(signer) = signer {
            let gift = (stranger.clone(), locker.address.clone(), 1_i128).into_val(env);
            let transfer = MockAuthInvoke {
                contract: &fixture.eurc,
                fn_name: "transfer",
                args: gift,
                sub_invokes: &[],
            };
            let lock = MockAuthInvoke {
                contract: &locker.address,
                fn_name: "lock_collateral",
                args: move_collateral.clone().into_val(env),
                sub_invokes: &[],
            };
            env.mock_auths(&[
                MockAuth {
                    address: signer,
                    invoke: &lock,
                },
                MockAuth {
                    address: &stranger,
                    invoke: &transfer,
                },
            ]);
        }
        assert!(locker
            .try_lock_collateral(&fixture.eurc, &stranger, &1)
            .is_err());
        sign("release_collateral", move_collateral.into_val(env));
        assert!(locker
            .try_release_collateral(&fixture.eurc, &stranger, &1)
            .is_err());
        if let Some(signer) = signer {
            fixture.sign_only_at(
                &claim.address,
                signer,
                "mint",
                (stranger.clone(), K).into_val(env),
            );
        }
        assert!(claim.try_mint(&stranger, &K).is_err());
    }
    fixture.sign_all();

    let as_auction = |call: &dyn Fn() -> bool| env.as_contract(&fixture.client.address, call);
    let exists = Err(Ok(HostError::from_contract_error(
        LockerError::SeriesExists as u32,
    )));
    assert!(as_auction(&|| locker
        .try_open_series(&loan.id, &series.params)
        == exists));
    assert!(as_auction(&|| locker
        .try_open_obligation(&loan.id, &stranger, &1, &0, &0)
        .is_err()));
    assert!(as_auction(&|| locker
        .try_open_obligation(&9, &stranger, &1, &1, &0)
        .is_err()));
    assert!(as_auction(&|| locker
        .try_mint_claim(&loan.id, &stranger, &1, &0)
        .is_err()));

    assert_eq!(locker.series(&loan.id), series);
    assert_eq!(fixture.claims_of(loan.id, &stranger), 0);
    assert_eq!(
        locker.try_obligation(&loan.id, &stranger),
        Err(Ok(LockerError::ObligationNotFound))
    );

    let other = Address::generate(env);
    assert_eq!(
        fixture.client.try_set_locker(&other),
        Err(Ok(Error::LockerAlreadySet))
    );
    let bare = env.register(
        AuctionContract,
        (
            fixture.admin.clone(),
            fixture.guardian.clone(),
            fixture.oracle.address.clone(),
        ),
    );
    let bare = AuctionContractClient::new(env, &bare);
    assert_eq!(
        {
            let (terms, window) = split(&fixture.config());
            bare.try_create_auction(&terms, &window)
        },
        Err(Ok(Error::LockerNotSet))
    );
    fixture.sign_only_at(
        &bare.address,
        &stranger,
        "set_locker",
        (other.clone(),).into_val(env),
    );
    assert!(bare.try_set_locker(&other).is_err());
}

#[test]
fn a_borrower_cannot_overpay_pay_late_or_strip_collateral() {
    let fixture = Fixture::new();
    let loan = fixture.loan();
    let (id, borrower) = (loan.id, &loan.borrower);
    let locker = &fixture.locker;
    let stranger = fixture.funded(K, K);
    let repay = |amount: i128| locker.try_repay(&id, borrower, borrower, &amount);
    let withdraw = |amount: i128| locker.try_withdraw_collateral(&id, borrower, &amount);

    assert_eq!(repay(0), Err(Ok(LockerError::InvalidAmount)));
    assert_eq!(repay(-K), Err(Ok(LockerError::InvalidAmount)));
    assert_eq!(repay(LOAN_DEBT + 1), Err(Ok(LockerError::RepayAboveDebt)));
    assert_eq!(repay(i128::MAX), Err(Ok(LockerError::RepayAboveDebt)));
    assert_eq!(
        locker.try_repay(&id, &stranger, &stranger, &1),
        Err(Ok(LockerError::ObligationNotFound))
    );
    assert_eq!(
        locker.try_repay(&9, borrower, borrower, &1),
        Err(Ok(LockerError::SeriesNotFound))
    );

    assert_eq!(withdraw(0), Err(Ok(LockerError::InvalidAmount)));
    assert_eq!(
        withdraw(COLLATERAL + 1),
        Err(Ok(LockerError::InvalidAmount))
    );
    assert_eq!(
        withdraw(FREE_COLLATERAL + 1),
        Err(Ok(LockerError::InsufficientCollateral))
    );
    fixture.oracle.set_failing(&true);
    assert_eq!(withdraw(1), Err(Ok(LockerError::OracleFailed)));
    fixture.oracle.set_failing(&false);
    fixture.oracle.set_price(&0);
    assert_eq!(withdraw(1), Err(Ok(LockerError::OracleFailed)));
    fixture.oracle.set_price(&EUR_USD);
    let args = (id, borrower.clone(), 1_i128).into_val(&fixture.env);
    fixture.sign_only_at(&locker.address, &stranger, "withdraw_collateral", args);
    assert!(withdraw(1).is_err());
    fixture.sign_all();

    assert_eq!(withdraw(FREE_COLLATERAL), Ok(Ok(())));
    assert_eq!(withdraw(1), Err(Ok(LockerError::InsufficientCollateral)));
    assert_eq!(fixture.eurc_of(borrower), FREE_COLLATERAL);
    let healthy = Health {
        collateral_value: 10_532_666_669,
        maintenance_required: 10_281_888_890,
    };
    assert_eq!(locker.health(&id, borrower), healthy);

    assert_eq!(
        locker.try_add_collateral(&id, borrower, &stranger, &0),
        Err(Ok(LockerError::InvalidAmount))
    );
    locker.add_collateral(&id, borrower, &stranger, &(100 * UNIT));
    assert_eq!(withdraw(100 * UNIT), Ok(Ok(())));
    assert_eq!(repay(LOAN_DEBT / 2), Ok(Ok(LOAN_DEBT - LOAN_DEBT / 2)));
    assert_eq!(withdraw(COLLATERAL / 3), Ok(Ok(())));
    let held = locker.obligation(&id, borrower).collateral;
    assert_eq!(fixture.eurc_of(&locker.address), held);
    assert_eq!(held, COLLATERAL - FREE_COLLATERAL - COLLATERAL / 3);

    fixture.set_time(WINDOW_END);
    assert_eq!(repay(1), Err(Ok(LockerError::WindowClosed)));
    assert_eq!(
        locker.obligation(&id, borrower).debt,
        LOAN_DEBT - LOAN_DEBT / 2
    );
}

#[test]
fn a_holder_cannot_redeem_early_twice_or_from_an_unpaid_series() {
    for repaid in [false, true] {
        let fixture = Fixture::new();
        let loan = fixture.loan();
        let (id, lender, borrower) = (loan.id, &loan.lender, &loan.borrower);
        let locker = &fixture.locker;
        let buyer = Address::generate(&fixture.env);
        let stranger = fixture.funded(0, 0);
        let sold = LOAN_FACE * 4 / 10;
        TokenClient::new(&fixture.env, &locker.series(&id).claim_token)
            .transfer(lender, &buyer, &sold);
        let redeem = |holder: &Address, amount: i128| locker.try_redeem(&id, holder, &amount);

        StellarAssetClient::new(&fixture.env, &fixture.usdc).mint(borrower, &K);
        let paid = if repaid { LOAN_DEBT } else { LOAN_DEBT / 2 };
        locker.repay(&id, borrower, borrower, &paid);
        fixture.set_time(WINDOW_END - 1);
        assert_eq!(redeem(lender, 1), Err(Ok(LockerError::WindowOpen)));
        fixture.set_time(WINDOW_END);

        if !repaid {
            StellarAssetClient::new(&fixture.env, &fixture.usdc).mint(&locker.address, &LOAN_DEBT);
            assert_eq!(redeem(lender, 1), Err(Ok(LockerError::SeriesNotResolved)));
            assert_eq!(
                redeem(&buyer, sold),
                Err(Ok(LockerError::SeriesNotResolved))
            );
            assert_eq!(fixture.claims_of(id, &buyer), sold);
            assert_eq!(locker.series(&id).collected, paid);
            continue;
        }

        assert_eq!(redeem(lender, 0), Err(Ok(LockerError::InvalidAmount)));
        assert_eq!(
            redeem(lender, LOAN_FACE + 1),
            Err(Ok(LockerError::InvalidAmount))
        );
        assert!(redeem(lender, LOAN_FACE - sold + 1).is_err());
        assert!(redeem(&stranger, 1).is_err());
        assert_eq!(redeem(&buyer, sold), Ok(Ok(sold)));
        assert_eq!(redeem(lender, LOAN_FACE - sold), Ok(Ok(LOAN_FACE - sold)));
        assert_eq!(redeem(lender, 1), Err(Ok(LockerError::InvalidAmount)));
        assert_eq!(redeem(&buyer, 1), Err(Ok(LockerError::InvalidAmount)));

        assert_eq!(fixture.usdc_of(&buyer), sold);
        assert_eq!(fixture.usdc_of(lender), K + LOAN_FACE - sold);
        let series = locker.series(&id);
        assert_eq!((series.debt, series.claims, series.collected), (0, 0, 1));
        assert_eq!(fixture.usdc_of(&locker.address), 1);
        assert_eq!(fixture.eurc_of(borrower), COLLATERAL);
    }
}

#[test]
fn an_early_redeemer_cannot_be_paid_before_every_matched_order_is_settled() {
    const LATE_OFFER: usize = 1;
    const UNPAID_BID: usize = 3;
    for missing in [LATE_OFFER, UNPAID_BID] {
        let fixture = Fixture::new();
        let id = fixture.in_commit_phase();
        let (early, first_offer) = fixture.offer(id, K, 400);
        let (_, late_offer) = fixture.offer(id, K, 400);
        let (payer, paid_bid) = fixture.bid(id, K, 400);
        let (_, unpaid_bid) = fixture.bid(id, K, 400);
        let orders = [first_offer, late_offer, paid_bid, unpaid_bid];
        fixture.in_reveal_phase();
        for order in &orders {
            fixture.reveal(id, order, 400);
        }
        fixture.after_reveal();
        fixture.client.clear(&id);
        for (n, order) in orders.iter().enumerate() {
            if n != missing {
                fixture.client.settle(&id, order);
            }
        }
        fixture.locker.repay(&id, &payer, &payer, &LOAN_DEBT);
        fixture.set_time(WINDOW_END);

        let redeem = || fixture.locker.try_redeem(&id, &early, &LOAN_FACE);
        assert_eq!(redeem(), Err(Ok(LockerError::SeriesNotResolved)));
        fixture.client.settle(&id, &orders[missing]);
        assert_eq!(redeem(), Err(Ok(LockerError::SeriesNotResolved)));
    }
}

#[test]
fn an_owner_who_cannot_receive_a_token_cannot_block_settlement() {
    let fixture = Fixture::new();
    let id = fixture.in_commit_phase();
    let (lender, offer) = fixture.offer(id, K, 400);
    let (borrower, bid) = fixture.bid(id, K, 400);
    fixture.in_reveal_phase();
    fixture.reveal(id, &offer, 400);
    fixture.reveal(id, &bid, 400);
    fixture.after_reveal();
    fixture.client.clear(&id);

    fixture.freeze(&fixture.usdc, &lender, true);
    fixture.freeze(&fixture.usdc, &borrower, true);
    assert_eq!(fixture.client.try_settle(&id, &offer), Ok(Ok(K)));
    assert_eq!(fixture.client.try_settle(&id, &bid), Ok(Ok(K)));
    assert_eq!(fixture.claims_of(id, &lender), LOAN_FACE);
    assert_eq!(fixture.locker.obligation(&id, &borrower).debt, LOAN_DEBT);

    let client = &fixture.client;
    let (owed_lender, owed_borrower) = (5 * UNIT, K - FEE + 5 * UNIT);
    assert_eq!(client.held(&fixture.usdc, &lender), owed_lender);
    assert_eq!(client.held(&fixture.usdc, &borrower), owed_borrower);
    let safe = Address::generate(&fixture.env);
    let args = (fixture.usdc.clone(), borrower.clone(), safe.clone()).into_val(&fixture.env);
    fixture.sign_only(&lender, "withdraw_held", args);
    assert!(client
        .try_withdraw_held(&fixture.usdc, &borrower, &safe)
        .is_err());
    fixture.sign_all();
    assert!(client
        .try_withdraw_held(&fixture.usdc, &borrower, &borrower)
        .is_err());
    assert_eq!(
        client.withdraw_held(&fixture.usdc, &borrower, &safe),
        owed_borrower
    );
    assert_eq!(
        client.withdraw_held(&fixture.usdc, &lender, &safe),
        owed_lender
    );
    let again = client.try_withdraw_held(&fixture.usdc, &borrower, &safe);
    assert_eq!(again, Err(Ok(Error::NothingOwed)));
    assert_eq!(fixture.usdc_of(&safe), owed_borrower + owed_lender);
    assert_eq!(
        fixture.usdc_of(&client.address),
        client.reserve(&fixture.usdc)
    );
}

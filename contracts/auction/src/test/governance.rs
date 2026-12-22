use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::TokenClient,
    vec, Address, BytesN, Env, IntoVal, Symbol, Val, Vec,
};
use usance_locker::LockerContract;
use usance_mldsa_verifier::MlDsaVerifier;
use usance_timelock::{Timelock, TimelockClient};

use super::admin::{both, call, entry, hybrid, Ed25519Verifier, Hybrid};
use super::setup::{claim_wasm, Fixture, LOAN_DEBT, LOAN_FACE, WINDOW_END};
use crate::{AuctionContract, AuctionContractClient};

const DELAY: u32 = 120;
const START: u32 = 1_000;

fn zero(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[0; 32])
}

fn salt(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

fn schedule_as(
    env: &Env,
    timelock: &TimelockClient,
    by: &Hybrid,
    target: &Address,
    function: &str,
    args: &Vec<Val>,
    salt_byte: u8,
) -> bool {
    let function = Symbol::new(env, function);
    let request: Vec<Val> = (
        target.clone(),
        function.clone(),
        args.clone(),
        zero(env),
        salt(env, salt_byte),
        DELAY,
        by.address.clone(),
    )
        .into_val(env);
    let invoke = call(&timelock.address, "schedule", request);
    env.set_auths(&[entry(env, &by.address, &invoke, |d| both(env, by, d))]);
    matches!(
        timelock.try_schedule(
            target,
            &function,
            args,
            &zero(env),
            &salt(env, salt_byte),
            &DELAY,
            &by.address,
        ),
        Ok(Ok(_))
    )
}

fn execute(
    env: &Env,
    timelock: &TimelockClient,
    target: &Address,
    function: &str,
    args: &Vec<Val>,
    salt_byte: u8,
) -> bool {
    env.set_auths(&[]);
    timelock
        .try_execute(
            target,
            &Symbol::new(env, function),
            args,
            &zero(env),
            &salt(env, salt_byte),
        )
        .is_ok()
}

#[test]
fn only_the_timelock_changes_the_market_and_only_after_its_delay() {
    let env = Env::default();
    let env = &env;
    env.ledger().set_sequence_number(START);
    let ed_verifier = env.register(Ed25519Verifier, ());
    let pq_verifier = env.register(MlDsaVerifier, ());
    let admin = hybrid(env, &ed_verifier, &pq_verifier, 1);
    let guardian = hybrid(env, &ed_verifier, &pq_verifier, 2);
    let timelock = TimelockClient::new(
        env,
        &env.register(
            Timelock,
            (
                DELAY,
                vec![env, admin.address.clone()],
                vec![env, guardian.address.clone()],
            ),
        ),
    );
    let auction = AuctionContractClient::new(
        env,
        &env.register(
            AuctionContract,
            (
                timelock.address.clone(),
                guardian.address.clone(),
                Address::generate(env),
            ),
        ),
    );
    let claim = env.deployer().upload_contract_wasm(claim_wasm::WASM);
    let locker = env.register(
        LockerContract,
        (
            timelock.address.clone(),
            guardian.address.clone(),
            auction.address.clone(),
            claim,
        ),
    );
    let set_locker: Vec<Val> = (locker.clone(),).into_val(env);

    let direct = call(&auction.address, "set_locker", set_locker.clone());
    env.set_auths(&[entry(env, &admin.address, &direct, |d| {
        both(env, &admin, d)
    })]);
    assert!(auction.try_set_locker(&locker).is_err());
    let target = auction.address.clone();
    assert!(!schedule_as(
        env,
        &timelock,
        &guardian,
        &target,
        "set_locker",
        &set_locker,
        1
    ));
    assert!(schedule_as(
        env,
        &timelock,
        &admin,
        &target,
        "set_locker",
        &set_locker,
        1
    ));
    assert!(!execute(
        env,
        &timelock,
        &target,
        "set_locker",
        &set_locker,
        1
    ));
    assert_eq!(auction.locker(), None);
    env.ledger().set_sequence_number(START + DELAY);
    assert!(execute(
        env,
        &timelock,
        &target,
        "set_locker",
        &set_locker,
        1
    ));
    assert_eq!(auction.locker(), Some(locker));

    let stranger = Address::generate(env);
    let role = Symbol::new(env, "guardian");
    let grant: Vec<Val> = (stranger.clone(), role.clone(), timelock.address.clone()).into_val(env);
    assert!(schedule_as(
        env,
        &timelock,
        &admin,
        &target,
        "grant_role",
        &grant,
        2
    ));
    let id = timelock.hash_operation(
        &target,
        &Symbol::new(env, "grant_role"),
        &grant,
        &zero(env),
        &salt(env, 2),
    );
    let pause = call(&target, "pause", (guardian.address.clone(),).into_val(env));
    env.set_auths(&[entry(env, &guardian.address, &pause, |d| {
        both(env, &guardian, d)
    })]);
    auction.pause(&guardian.address);
    assert!(auction.paused());
    let cancel = call(
        &timelock.address,
        "cancel",
        (id.clone(), guardian.address.clone()).into_val(env),
    );
    env.set_auths(&[entry(env, &guardian.address, &cancel, |d| {
        both(env, &guardian, d)
    })]);
    timelock.cancel(&id, &guardian.address);
    env.ledger().set_sequence_number(START + 3 * DELAY);
    assert!(!execute(env, &timelock, &target, "grant_role", &grant, 2));
    assert_eq!(auction.has_role(&stranger, &role), None);
}

#[test]
fn a_live_market_moves_under_the_timelock_and_exits_never_wait() {
    let fixture = Fixture::new();
    let env = &fixture.env;
    env.ledger().set_sequence_number(START);
    let proposer = Address::generate(env);
    let timelock = TimelockClient::new(
        env,
        &env.register(
            Timelock,
            (
                DELAY,
                vec![env, proposer.clone()],
                vec![env, fixture.guardian.clone()],
            ),
        ),
    );
    let loan = fixture.loan();
    let usdc = fixture.usdc.clone();
    let reserve = fixture.client.reserve(&usdc);
    assert!(reserve > 0);

    let handover = START + 4 * DELAY;
    fixture
        .client
        .transfer_admin_role(&timelock.address, &handover);
    fixture
        .locker
        .transfer_admin_role(&timelock.address, &handover);
    let nothing: Vec<Val> = Vec::new(env);
    for (contract, byte) in [(&fixture.client.address, 1), (&fixture.locker.address, 2)] {
        timelock.schedule(
            contract,
            &Symbol::new(env, "accept_admin_transfer"),
            &nothing,
            &zero(env),
            &salt(env, byte),
            &DELAY,
            &proposer,
        );
    }
    env.ledger().set_sequence_number(START + DELAY);
    for (contract, byte) in [(&fixture.client.address, 1), (&fixture.locker.address, 2)] {
        assert!(execute(
            env,
            &timelock,
            contract,
            "accept_admin_transfer",
            &nothing,
            byte
        ));
    }
    assert_eq!(fixture.client.get_admin(), Some(timelock.address.clone()));
    assert_eq!(fixture.locker.get_admin(), Some(timelock.address.clone()));

    let treasury = Address::generate(env);
    let withdraw: Vec<Val> = (usdc.clone(), treasury.clone(), reserve).into_val(env);
    fixture.sign_only(&fixture.admin, "withdraw_reserve", withdraw.clone());
    assert!(fixture
        .client
        .try_withdraw_reserve(&usdc, &treasury, &reserve)
        .is_err());
    fixture.sign_all();
    timelock.schedule(
        &fixture.client.address,
        &Symbol::new(env, "withdraw_reserve"),
        &withdraw,
        &zero(env),
        &salt(env, 3),
        &DELAY,
        &proposer,
    );

    fixture
        .locker
        .repay(&loan.id, &loan.borrower, &loan.borrower, &LOAN_DEBT);
    fixture.set_time(WINDOW_END);
    assert_eq!(
        fixture.locker.redeem(&loan.id, &loan.lender, &LOAN_FACE),
        LOAN_FACE
    );

    env.ledger().set_sequence_number(START + 2 * DELAY);
    assert!(execute(
        env,
        &timelock,
        &fixture.client.address,
        "withdraw_reserve",
        &withdraw,
        3
    ));
    assert_eq!(TokenClient::new(env, &usdc).balance(&treasury), reserve);
}

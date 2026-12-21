use soroban_sdk::{
    contract, contractimpl, symbol_short,
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    vec,
    xdr::{ScVal, SorobanAuthorizationEntry, SorobanCredentials},
    Address, BytesN, Env, IntoVal, Symbol, TryFromVal, Val, Vec,
};
use stellar_access::access_control::{self as access_control, AccessControlClient};
use stellar_governance::timelock::OperationState;
use stellar_macros::only_admin;

use crate::{Error, OperationMeta, Timelock, TimelockClient, GRACE_PERIOD, MAX_DELAY, PROPOSER};

const DELAY: u32 = 120;

#[contract]
struct Target;

#[contractimpl]
impl Target {
    pub fn __constructor(e: &Env, admin: Address) {
        access_control::set_admin(e, &admin);
    }

    #[only_admin]
    pub fn set_value(e: &Env, value: u32) {
        e.storage().instance().set(&symbol_short!("value"), &value);
    }

    pub fn value(e: &Env) -> u32 {
        e.storage()
            .instance()
            .get(&symbol_short!("value"))
            .unwrap_or(0)
    }
}

struct Setup {
    env: Env,
    timelock: TimelockClient<'static>,
    target: TargetClient<'static>,
    admin: Address,
    backup: Address,
    guardian: Address,
}

fn zero(env: &Env) -> BytesN<32> {
    BytesN::from_array(env, &[0; 32])
}

fn salt(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

impl Setup {
    fn new() -> Self {
        let env = Env::default();
        let admin = Address::generate(&env);
        let backup = Address::generate(&env);
        let guardian = Address::generate(&env);
        let id = env.register(
            Timelock,
            (
                DELAY,
                vec![&env, admin.clone(), backup.clone()],
                vec![&env, guardian.clone()],
            ),
        );
        let timelock = TimelockClient::new(&env, &id);
        let target = TargetClient::new(&env, &env.register(Target, (id,)));
        Setup {
            env,
            timelock,
            target,
            admin,
            backup,
            guardian,
        }
    }

    fn at(&self, ledger: u32) {
        self.env.ledger().set_sequence_number(ledger);
    }

    fn try_schedule(
        &self,
        by: &Address,
        target: &Address,
        function: &str,
        args: Vec<Val>,
        salt_byte: u8,
        delay: u32,
    ) -> Result<BytesN<32>, ()> {
        let env = &self.env;
        let call: Vec<Val> = (
            target.clone(),
            Symbol::new(env, function),
            args.clone(),
            zero(env),
            salt(env, salt_byte),
            delay,
            by.clone(),
        )
            .into_val(env);
        env.mock_auths(&[MockAuth {
            address: by,
            invoke: &MockAuthInvoke {
                contract: &self.timelock.address,
                fn_name: "schedule",
                args: call,
                sub_invokes: &[],
            },
        }]);
        match self.timelock.try_schedule(
            target,
            &Symbol::new(env, function),
            &args,
            &zero(env),
            &salt(env, salt_byte),
            &delay,
            by,
        ) {
            Ok(Ok(id)) => Ok(id),
            _ => Err(()),
        }
    }

    fn try_execute(&self, target: &Address, function: &str, args: Vec<Val>, salt_byte: u8) -> bool {
        let env = &self.env;
        env.mock_auths(&[]);
        self.timelock
            .try_execute(
                target,
                &Symbol::new(env, function),
                &args,
                &zero(env),
                &salt(env, salt_byte),
            )
            .is_ok()
    }

    fn try_cancel(&self, by: &Address, id: &BytesN<32>) -> bool {
        let env = &self.env;
        env.mock_auths(&[MockAuth {
            address: by,
            invoke: &MockAuthInvoke {
                contract: &self.timelock.address,
                fn_name: "cancel",
                args: (id.clone(), by.clone()).into_val(env),
                sub_invokes: &[],
            },
        }]);
        matches!(self.timelock.try_cancel(id, by), Ok(Ok(())))
    }

    fn as_timelock(&self, contract: &Address, function: &str, args: Vec<Val>, salt_byte: u8) {
        let env = &self.env;
        let invoke = MockAuthInvoke {
            contract,
            fn_name: function,
            args,
            sub_invokes: &[],
        };
        let mut entry: SorobanAuthorizationEntry = (&MockAuth {
            address: &self.timelock.address,
            invoke: &invoke,
        })
            .into();
        let SorobanCredentials::Address(credentials) = &mut entry.credentials else {
            panic!("address credentials");
        };
        let metas = vec![
            env,
            OperationMeta {
                predecessor: zero(env),
                salt: salt(env, salt_byte),
            },
        ];
        credentials.signature =
            ScVal::try_from_val(env, &IntoVal::<Env, Val>::into_val(&metas, env)).unwrap();
        env.set_auths(&[entry]);
    }
}

#[test]
fn a_call_runs_only_after_its_delay_and_only_once() {
    let s = Setup::new();
    let target = s.target.address.clone();
    let args: Vec<Val> = (7_u32,).into_val(&s.env);
    s.at(1_000);

    s.env.mock_auths(&[MockAuth {
        address: &s.admin,
        invoke: &MockAuthInvoke {
            contract: &target,
            fn_name: "set_value",
            args: args.clone(),
            sub_invokes: &[],
        },
    }]);
    assert!(s.target.try_set_value(&7).is_err());

    let id = s
        .try_schedule(&s.admin, &target, "set_value", args.clone(), 1, DELAY)
        .unwrap();
    assert_eq!(s.timelock.operation_ledger(&id), 1_000 + DELAY);
    assert_eq!(s.timelock.scheduled_by(&id), Some(s.admin.clone()));
    s.at(1_000 + DELAY - 1);
    assert!(!s.try_execute(&target, "set_value", args.clone(), 1));
    s.at(1_000 + DELAY);
    assert!(s.try_execute(&target, "set_value", args.clone(), 1));
    assert_eq!(s.target.value(), 7);
    assert_eq!(s.timelock.operation_state(&id), OperationState::Done);
    assert!(!s.try_execute(&target, "set_value", args, 1));
    assert!(s
        .try_schedule(
            &s.admin,
            &target,
            "set_value",
            (8_u32,).into_val(&s.env),
            2,
            DELAY - 1
        )
        .is_err());
}

#[test]
fn only_proposers_queue_and_only_cancellers_or_the_author_cancel() {
    let s = Setup::new();
    let target = s.target.address.clone();
    let stranger = Address::generate(&s.env);
    let args = |value: u32| -> Vec<Val> { (value,).into_val(&s.env) };
    s.at(1_000);

    assert!(s
        .try_schedule(&s.guardian, &target, "set_value", args(1), 1, DELAY)
        .is_err());
    assert!(s
        .try_schedule(&stranger, &target, "set_value", args(1), 1, DELAY)
        .is_err());

    let by_admin = s
        .try_schedule(&s.admin, &target, "set_value", args(1), 1, DELAY)
        .unwrap();
    assert!(!s.try_cancel(&stranger, &by_admin));
    assert!(!s.try_cancel(&s.backup, &by_admin));
    assert!(s.try_cancel(&s.admin, &by_admin));

    let by_backup = s
        .try_schedule(&s.backup, &target, "set_value", args(2), 2, DELAY)
        .unwrap();
    assert!(s.try_cancel(&s.guardian, &by_backup));
    s.at(1_000 + DELAY);
    assert!(!s.try_execute(&target, "set_value", args(1), 1));
    assert!(!s.try_execute(&target, "set_value", args(2), 2));
    assert_eq!(s.target.value(), 0);
    assert!(!s.try_cancel(&s.guardian, &by_backup));
}

#[test]
fn a_call_left_ready_too_long_goes_stale() {
    let s = Setup::new();
    let target = s.target.address.clone();
    let args = |value: u32| -> Vec<Val> { (value,).into_val(&s.env) };
    s.at(1_000);
    s.try_schedule(&s.admin, &target, "set_value", args(1), 1, DELAY)
        .unwrap();
    s.try_schedule(&s.admin, &target, "set_value", args(2), 2, DELAY)
        .unwrap();
    let timelock = s.timelock.address.clone();
    let slower: Vec<Val> = (DELAY * 2,).into_val(&s.env);
    s.try_schedule(
        &s.admin,
        &timelock,
        "update_delay",
        slower.clone(),
        3,
        DELAY,
    )
    .unwrap();

    s.at(1_000 + DELAY + GRACE_PERIOD);
    assert!(s.try_execute(&target, "set_value", args(1), 1));
    s.at(1_000 + DELAY + GRACE_PERIOD + 1);
    assert!(matches!(
        s.timelock.try_execute(
            &target,
            &Symbol::new(&s.env, "set_value"),
            &args(2),
            &zero(&s.env),
            &salt(&s.env, 2),
        ),
        Err(Ok(Error::Stale))
    ));
    assert_eq!(s.target.value(), 1);
    s.as_timelock(&timelock, "update_delay", slower, 3);
    assert!(s.timelock.try_update_delay(&(DELAY * 2)).is_err());
    assert_eq!(s.timelock.min_delay(), DELAY);
}

#[test]
fn the_delay_stays_in_bounds_and_changes_only_through_the_timelock() {
    let s = Setup::new();
    let env = &s.env;
    let timelock = s.timelock.address.clone();
    let target = s.target.address.clone();
    s.at(1_000);

    let proposers = vec![env, s.admin.clone()];
    let cancellers = vec![env, s.guardian.clone()];
    let refused = |min_delay: u32, proposers: Vec<Address>| {
        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            env.register(Timelock, (min_delay, proposers, cancellers.clone()))
        }))
        .is_err()
    };
    assert!(refused(MAX_DELAY + 1, proposers.clone()));
    assert!(refused(DELAY, Vec::new(env)));
    assert!(!refused(MAX_DELAY, proposers));
    assert!(s
        .try_schedule(
            &s.admin,
            &target,
            "set_value",
            (1_u32,).into_val(env),
            1,
            MAX_DELAY + 1
        )
        .is_err());

    env.mock_auths(&[MockAuth {
        address: &s.admin,
        invoke: &MockAuthInvoke {
            contract: &timelock,
            fn_name: "update_delay",
            args: (DELAY * 2,).into_val(env),
            sub_invokes: &[],
        },
    }]);
    assert!(s.timelock.try_update_delay(&(DELAY * 2)).is_err());

    let update = |value: u32, salt_byte: u8| {
        let args: Vec<Val> = (value,).into_val(env);
        s.try_schedule(
            &s.admin,
            &timelock,
            "update_delay",
            args.clone(),
            salt_byte,
            DELAY,
        )
        .unwrap();
        args
    };
    let below = update(DELAY - 1, 1);
    let above = update(MAX_DELAY + 1, 2);
    let doubled = update(DELAY * 2, 3);
    s.at(1_000 + DELAY);
    s.as_timelock(&timelock, "update_delay", below, 1);
    assert_eq!(
        s.timelock.try_update_delay(&(DELAY - 1)),
        Err(Ok(Error::DelayBelowFloor))
    );
    s.as_timelock(&timelock, "update_delay", above, 2);
    assert_eq!(
        s.timelock.try_update_delay(&(MAX_DELAY + 1)),
        Err(Ok(Error::DelayAboveMaximum))
    );
    s.as_timelock(&timelock, "update_delay", doubled.clone(), 3);
    s.timelock.update_delay(&(DELAY * 2));
    assert_eq!(s.timelock.min_delay(), DELAY * 2);
    s.as_timelock(&timelock, "update_delay", doubled, 3);
    assert!(s.timelock.try_update_delay(&(DELAY * 2)).is_err());
}

#[test]
fn the_backup_proposer_replaces_a_lost_admin_through_the_delay() {
    let s = Setup::new();
    let env = &s.env;
    let timelock = s.timelock.address.clone();
    let roles = AccessControlClient::new(env, &timelock);
    let fresh = Address::generate(env);
    s.at(1_000);

    let grant: Vec<Val> = (fresh.clone(), PROPOSER, timelock.clone()).into_val(env);
    let revoke: Vec<Val> = (s.admin.clone(), PROPOSER, timelock.clone()).into_val(env);
    s.try_schedule(&s.backup, &timelock, "grant_role", grant.clone(), 1, DELAY)
        .unwrap();
    s.try_schedule(
        &s.backup,
        &timelock,
        "revoke_role",
        revoke.clone(),
        2,
        DELAY,
    )
    .unwrap();

    s.as_timelock(&timelock, "grant_role", grant.clone(), 1);
    assert!(roles.try_grant_role(&fresh, &PROPOSER, &timelock).is_err());
    s.at(1_000 + DELAY);
    s.as_timelock(&timelock, "grant_role", grant, 1);
    roles.grant_role(&fresh, &PROPOSER, &timelock);
    s.as_timelock(&timelock, "revoke_role", revoke, 2);
    roles.revoke_role(&s.admin, &PROPOSER, &timelock);

    let target = s.target.address.clone();
    assert!(s
        .try_schedule(
            &s.admin,
            &target,
            "set_value",
            (1_u32,).into_val(env),
            3,
            DELAY
        )
        .is_err());
    assert!(s
        .try_schedule(
            &fresh,
            &target,
            "set_value",
            (1_u32,).into_val(env),
            3,
            DELAY
        )
        .is_ok());
}

#[test]
fn the_timelock_vouches_for_nothing_but_its_own_ready_calls() {
    let s = Setup::new();
    let env = &s.env;
    let timelock = s.timelock.address.clone();
    let target = s.target.address.clone();
    let args: Vec<Val> = (5_u32,).into_val(env);
    s.at(1_000);
    s.try_schedule(&s.admin, &target, "set_value", args.clone(), 1, DELAY)
        .unwrap();
    s.at(1_000 + DELAY);

    s.as_timelock(&target, "set_value", args.clone(), 1);
    assert!(s.target.try_set_value(&5).is_err());
    let unscheduled: Vec<Val> = (s.guardian.clone(), PROPOSER, timelock.clone()).into_val(env);
    s.as_timelock(&timelock, "grant_role", unscheduled, 9);
    assert!(AccessControlClient::new(env, &timelock)
        .try_grant_role(&s.guardian, &PROPOSER, &timelock)
        .is_err());
    assert_eq!(s.target.value(), 0);
    assert!(s.try_execute(&target, "set_value", args, 1));
    assert_eq!(s.target.value(), 5);
}

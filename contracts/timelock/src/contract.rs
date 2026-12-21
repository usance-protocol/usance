use soroban_sdk::{
    auth::{Context, ContractContext, CustomAccountInterface},
    contract, contractimpl, contracttype,
    crypto::Hash,
    panic_with_error, symbol_short, Address, BytesN, Env, Symbol, Val, Vec,
};
use stellar_access::access_control::{self as access_control, AccessControl};
use stellar_governance::timelock::{
    self as timelock, cancel_operation, execute_operation, schedule_operation,
    set_execute_operation, Operation, OperationState,
};
use stellar_macros::{only_admin, only_role};

use crate::{errors::Error, storage};

pub const PROPOSER: Symbol = symbol_short!("proposer");
pub const CANCELLER: Symbol = symbol_short!("canceller");
const DAY_IN_LEDGERS: u32 = 17_280;
pub const MAX_DELAY: u32 = 30 * DAY_IN_LEDGERS;
pub const GRACE_PERIOD: u32 = 14 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OperationMeta {
    pub predecessor: BytesN<32>,
    pub salt: BytesN<32>,
}

#[contract]
pub struct Timelock;

#[contractimpl]
impl Timelock {
    pub fn __constructor(
        e: &Env,
        min_delay: u32,
        proposers: Vec<Address>,
        cancellers: Vec<Address>,
    ) {
        if proposers.is_empty() {
            panic_with_error!(e, Error::NoProposer);
        }
        if cancellers.is_empty() {
            panic_with_error!(e, Error::NoCanceller);
        }
        if min_delay > MAX_DELAY {
            panic_with_error!(e, Error::DelayAboveMaximum);
        }
        let this = e.current_contract_address();
        access_control::set_admin(e, &this);
        for proposer in proposers.iter() {
            access_control::grant_role_no_auth(e, &proposer, &PROPOSER, &this);
        }
        for canceller in cancellers.iter() {
            access_control::grant_role_no_auth(e, &canceller, &CANCELLER, &this);
        }
        storage::set_floor(e, min_delay);
        timelock::set_min_delay(e, min_delay);
    }

    /// Queues a call to run after `delay` ledgers. Proposers only.
    #[allow(clippy::too_many_arguments)]
    #[only_role(proposer, "proposer")]
    pub fn schedule(
        e: &Env,
        target: Address,
        function: Symbol,
        args: Vec<Val>,
        predecessor: BytesN<32>,
        salt: BytesN<32>,
        delay: u32,
        proposer: Address,
    ) -> Result<BytesN<32>, Error> {
        if delay > MAX_DELAY {
            return Err(Error::DelayAboveMaximum);
        }
        let operation = Operation {
            target,
            function,
            args,
            predecessor,
            salt,
        };
        let id = schedule_operation(e, &operation, delay);
        storage::set_scheduled_by(e, &id, &proposer);
        storage::extend_instance(e);
        Ok(id)
    }

    /// Runs a queued call once it is ready. Anyone may call.
    pub fn execute(
        e: &Env,
        target: Address,
        function: Symbol,
        args: Vec<Val>,
        predecessor: BytesN<32>,
        salt: BytesN<32>,
    ) -> Result<Val, Error> {
        let operation = Operation {
            target,
            function,
            args,
            predecessor,
            salt,
        };
        let id = timelock::hash_operation(e, &operation);
        ensure_fresh(e, &id)?;
        storage::clear_scheduled_by(e, &id);
        storage::extend_instance(e);
        Ok(execute_operation(e, &operation))
    }

    /// Drops a queued call. Cancellers, or the proposer who queued it.
    pub fn cancel(e: &Env, operation_id: BytesN<32>, caller: Address) -> Result<(), Error> {
        caller.require_auth();
        let allowed = access_control::has_role(e, &caller, &CANCELLER).is_some()
            || (access_control::has_role(e, &caller, &PROPOSER).is_some()
                && storage::scheduled_by(e, &operation_id) == Some(caller.clone()));
        if !allowed {
            return Err(Error::NotAllowedToCancel);
        }
        cancel_operation(e, &operation_id);
        storage::clear_scheduled_by(e, &operation_id);
        Ok(())
    }

    /// Changes the minimum delay. Only through the timelock itself.
    #[only_admin]
    pub fn update_delay(e: &Env, new_delay: u32) -> Result<(), Error> {
        if new_delay < storage::floor(e) {
            return Err(Error::DelayBelowFloor);
        }
        if new_delay > MAX_DELAY {
            return Err(Error::DelayAboveMaximum);
        }
        timelock::set_min_delay(e, new_delay);
        Ok(())
    }

    /// Returns the minimum delay in ledgers.
    pub fn min_delay(e: &Env) -> u32 {
        timelock::get_min_delay(e)
    }

    /// Returns the lowest minimum delay this timelock can ever be set to.
    pub fn floor(e: &Env) -> u32 {
        storage::floor(e)
    }

    /// Returns the id of a call with these parameters.
    pub fn hash_operation(
        e: &Env,
        target: Address,
        function: Symbol,
        args: Vec<Val>,
        predecessor: BytesN<32>,
        salt: BytesN<32>,
    ) -> BytesN<32> {
        timelock::hash_operation(
            e,
            &Operation {
                target,
                function,
                args,
                predecessor,
                salt,
            },
        )
    }

    /// Returns the state of a call.
    pub fn operation_state(e: &Env, operation_id: BytesN<32>) -> OperationState {
        timelock::get_operation_state(e, &operation_id)
    }

    /// Returns the ledger from which a queued call may run.
    pub fn operation_ledger(e: &Env, operation_id: BytesN<32>) -> u32 {
        timelock::get_operation_ledger(e, &operation_id)
    }

    /// Returns the proposer who queued a call that has not yet run or been cancelled.
    pub fn scheduled_by(e: &Env, operation_id: BytesN<32>) -> Option<Address> {
        storage::scheduled_by(e, &operation_id)
    }
}

#[contractimpl]
impl CustomAccountInterface for Timelock {
    type Error = Error;
    type Signature = Vec<OperationMeta>;

    fn __check_auth(
        e: Env,
        _signature_payload: Hash<32>,
        metas: Vec<OperationMeta>,
        contexts: Vec<Context>,
    ) -> Result<(), Error> {
        if metas.len() != contexts.len() {
            return Err(Error::ContextMismatch);
        }
        for (context, meta) in contexts.iter().zip(metas.iter()) {
            let Context::Contract(ContractContext {
                contract,
                fn_name,
                args,
            }) = context
            else {
                return Err(Error::NotSelf);
            };
            if contract != e.current_contract_address() {
                return Err(Error::NotSelf);
            }
            let operation = Operation {
                target: contract,
                function: fn_name,
                args,
                predecessor: meta.predecessor,
                salt: meta.salt,
            };
            let id = timelock::hash_operation(&e, &operation);
            ensure_fresh(&e, &id)?;
            set_execute_operation(&e, &operation);
            storage::clear_scheduled_by(&e, &id);
        }
        Ok(())
    }
}

#[contractimpl(contracttrait)]
impl AccessControl for Timelock {}

fn ensure_fresh(e: &Env, id: &BytesN<32>) -> Result<(), Error> {
    if timelock::get_operation_state(e, id) != OperationState::Ready {
        return Ok(());
    }
    let ready = timelock::get_operation_ledger(e, id);
    if e.ledger().sequence() > ready.saturating_add(GRACE_PERIOD) {
        return Err(Error::Stale);
    }
    Ok(())
}

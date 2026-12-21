use soroban_sdk::{contracttype, Address, Env, IntoVal, TryFromVal, Val};

use usance_interfaces::ttl;

use crate::types::PriceRecord;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Record(Address),
    Paused(Address),
}

fn get<T: TryFromVal<Env, Val>>(env: &Env, key: &DataKey) -> Option<T> {
    let value = env.storage().persistent().get(key);
    if value.is_some() {
        ttl::extend_shared(env, key);
    }
    value
}

fn set<T: IntoVal<Env, Val>>(env: &Env, key: &DataKey, value: &T) {
    env.storage().persistent().set(key, value);
    ttl::extend_shared(env, key);
}

pub fn extend_instance(env: &Env) {
    ttl::extend_instance(env);
}

pub fn get_record(env: &Env, token: &Address) -> Option<PriceRecord> {
    get(env, &DataKey::Record(token.clone()))
}

pub fn set_record(env: &Env, token: &Address, record: &PriceRecord) {
    set(env, &DataKey::Record(token.clone()), record);
}

pub fn is_paused(env: &Env, token: &Address) -> bool {
    get(env, &DataKey::Paused(token.clone())).unwrap_or(false)
}

pub fn set_paused(env: &Env, token: &Address, paused: bool) {
    set(env, &DataKey::Paused(token.clone()), &paused);
}

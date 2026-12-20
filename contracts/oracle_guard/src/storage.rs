use soroban_sdk::{contracttype, Address, Env, IntoVal, TryFromVal, Val};

use crate::types::PriceRecord;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 120 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 150 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Record(Address),
    Paused(Address),
}

fn get<T: TryFromVal<Env, Val>>(env: &Env, key: &DataKey) -> Option<T> {
    let value = env.storage().persistent().get(key);
    if value.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    value
}

fn set<T: IntoVal<Env, Val>>(env: &Env, key: &DataKey, value: &T) {
    env.storage().persistent().set(key, value);
    env.storage()
        .persistent()
        .extend_ttl(key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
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

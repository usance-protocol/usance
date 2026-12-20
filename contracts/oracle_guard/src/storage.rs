use soroban_sdk::{contracttype, Address, Env, IntoVal, TryFromVal, Val};
use usance_interfaces::sep40::Asset;

use crate::types::Feed;

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 120 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 150 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Feed(Address),
    Quote(Address),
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

pub fn get_feed(env: &Env, token: &Address) -> Option<Feed> {
    get(env, &DataKey::Feed(token.clone()))
}

pub fn set_feed(env: &Env, token: &Address, feed: &Feed) {
    set(env, &DataKey::Feed(token.clone()), feed);
}

pub fn get_quote(env: &Env, token: &Address) -> Option<Asset> {
    get(env, &DataKey::Quote(token.clone()))
}

pub fn set_quote(env: &Env, token: &Address, unit: &Asset) {
    set(env, &DataKey::Quote(token.clone()), unit);
}

pub fn is_paused(env: &Env, token: &Address) -> bool {
    get(env, &DataKey::Paused(token.clone())).unwrap_or(false)
}

pub fn set_paused(env: &Env, token: &Address, paused: bool) {
    set(env, &DataKey::Paused(token.clone()), &paused);
}

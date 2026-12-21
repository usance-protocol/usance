use soroban_sdk::{contracttype, Env, Vec};

use usance_interfaces::ttl;

use crate::types::{Entry, Index};

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Index,
    Entries(u32),
    Recorded(u32),
}

pub fn extend_instance(env: &Env) {
    ttl::extend_instance(env);
}

pub fn get_index(env: &Env) -> Index {
    env.storage()
        .instance()
        .get(&DataKey::Index)
        .expect("set in the constructor")
}

pub fn set_index(env: &Env, index: &Index) {
    env.storage().instance().set(&DataKey::Index, index);
}

pub fn get_entries(env: &Env, term_days: u32) -> Vec<Entry> {
    let key = DataKey::Entries(term_days);
    let entries = env.storage().persistent().get(&key);
    if entries.is_some() {
        ttl::extend_shared(env, &key);
    }
    entries.unwrap_or_else(|| Vec::new(env))
}

pub fn set_entries(env: &Env, term_days: u32, entries: &Vec<Entry>) {
    let key = DataKey::Entries(term_days);
    env.storage().persistent().set(&key, entries);
    ttl::extend_shared(env, &key);
}

pub fn is_recorded(env: &Env, auction_id: u32) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Recorded(auction_id))
}

pub fn set_recorded(env: &Env, auction_id: u32) {
    let key = DataKey::Recorded(auction_id);
    env.storage().persistent().set(&key, &());
    ttl::extend_shared(env, &key);
}

use soroban_sdk::{contracttype, Address, BytesN, Env, IntoVal, TryFromVal, Val};

use usance_interfaces::ttl;

use crate::types::{Obligation, Sale, Series};

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Auction,
    ClaimWasm,
    Breaker,
    Series(u32),
    Obligation(u32, Address),
    Sale(u32, u32),
    Held(Address, Address),
    Reserve(Address),
    Recorded(Address),
}

fn extend(env: &Env, key: &DataKey) {
    match key {
        DataKey::Obligation(..) | DataKey::Held(..) => ttl::extend_user(env, key),
        _ => ttl::extend_shared(env, key),
    }
}

fn get<T: TryFromVal<Env, Val>>(env: &Env, key: &DataKey) -> Option<T> {
    let value = env.storage().persistent().get(key);
    if value.is_some() {
        extend(env, key);
    }
    value
}

fn set<T: IntoVal<Env, Val>>(env: &Env, key: &DataKey, value: &T) {
    env.storage().persistent().set(key, value);
    extend(env, key);
}

pub fn save_links(env: &Env, auction: &Address, claim_wasm: &BytesN<32>) {
    env.storage().instance().set(&DataKey::Auction, auction);
    env.storage()
        .instance()
        .set(&DataKey::ClaimWasm, claim_wasm);
}

pub fn extend_instance(env: &Env) {
    ttl::extend_instance(env);
}

pub fn auction(env: &Env) -> Address {
    env.storage()
        .instance()
        .get(&DataKey::Auction)
        .expect("auction is set by the constructor")
}

pub fn claim_wasm(env: &Env) -> BytesN<32> {
    env.storage()
        .instance()
        .get(&DataKey::ClaimWasm)
        .expect("claim wasm is set by the constructor")
}

pub fn breaker(env: &Env) -> u32 {
    env.storage().instance().get(&DataKey::Breaker).unwrap_or(0)
}

pub fn set_breaker(env: &Env, level: u32) {
    env.storage().instance().set(&DataKey::Breaker, &level);
}

pub fn get_series(env: &Env, series_id: u32) -> Option<Series> {
    get(env, &DataKey::Series(series_id))
}

pub fn set_series(env: &Env, series_id: u32, series: &Series) {
    set(env, &DataKey::Series(series_id), series);
}

pub fn get_obligation(env: &Env, series_id: u32, borrower: &Address) -> Option<Obligation> {
    get(env, &DataKey::Obligation(series_id, borrower.clone()))
}

pub fn set_obligation(env: &Env, series_id: u32, borrower: &Address, obligation: &Obligation) {
    set(
        env,
        &DataKey::Obligation(series_id, borrower.clone()),
        obligation,
    );
}

pub fn remove_obligation(env: &Env, series_id: u32, borrower: &Address) {
    env.storage()
        .persistent()
        .remove(&DataKey::Obligation(series_id, borrower.clone()));
}

pub fn get_sale(env: &Env, series_id: u32, sale_id: u32) -> Option<Sale> {
    get(env, &DataKey::Sale(series_id, sale_id))
}

pub fn set_sale(env: &Env, series_id: u32, sale_id: u32, sale: &Sale) {
    set(env, &DataKey::Sale(series_id, sale_id), sale);
}

pub fn remove_sale(env: &Env, series_id: u32, sale_id: u32) {
    env.storage()
        .persistent()
        .remove(&DataKey::Sale(series_id, sale_id));
}

pub fn get_held(env: &Env, token: &Address, owner: &Address) -> i128 {
    get(env, &DataKey::Held(token.clone(), owner.clone())).unwrap_or(0)
}

pub fn set_held(env: &Env, token: &Address, owner: &Address, amount: i128) {
    set(env, &DataKey::Held(token.clone(), owner.clone()), &amount);
}

pub fn get_recorded(env: &Env, token: &Address) -> i128 {
    get(env, &DataKey::Recorded(token.clone())).unwrap_or(0)
}

pub fn set_recorded(env: &Env, token: &Address, amount: i128) {
    set(env, &DataKey::Recorded(token.clone()), &amount);
}

pub fn get_reserve(env: &Env, token: &Address) -> i128 {
    get(env, &DataKey::Reserve(token.clone())).unwrap_or(0)
}

pub fn set_reserve(env: &Env, token: &Address, amount: i128) {
    set(env, &DataKey::Reserve(token.clone()), &amount);
}

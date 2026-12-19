use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::types::{Obligation, Series};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 120 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 150 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Auction,
    ClaimWasm,
    Series(u32),
    Obligation(u32, Address),
}

pub fn init(env: &Env, auction: &Address, claim_wasm: &BytesN<32>) {
    env.storage().instance().set(&DataKey::Auction, auction);
    env.storage()
        .instance()
        .set(&DataKey::ClaimWasm, claim_wasm);
}

pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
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

pub fn get_series(env: &Env, series_id: u32) -> Option<Series> {
    let key = DataKey::Series(series_id);
    let series = env.storage().persistent().get(&key);
    if series.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    series
}

pub fn set_series(env: &Env, series_id: u32, series: &Series) {
    let key = DataKey::Series(series_id);
    env.storage().persistent().set(&key, series);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn get_obligation(env: &Env, series_id: u32, borrower: &Address) -> Option<Obligation> {
    let key = DataKey::Obligation(series_id, borrower.clone());
    let obligation = env.storage().persistent().get(&key);
    if obligation.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    obligation
}

pub fn set_obligation(env: &Env, series_id: u32, borrower: &Address, obligation: &Obligation) {
    let key = DataKey::Obligation(series_id, borrower.clone());
    env.storage().persistent().set(&key, obligation);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn remove_obligation(env: &Env, series_id: u32, borrower: &Address) {
    env.storage()
        .persistent()
        .remove(&DataKey::Obligation(series_id, borrower.clone()));
}

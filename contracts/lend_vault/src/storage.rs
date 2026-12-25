use soroban_sdk::{contracttype, Address, BytesN, Env};
use usance_interfaces::ttl;

use crate::types::{Account, Position, Queued, VaultConfig};

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Config,
    Cap,
    Shares,
    Index,
    Unassigned,
    Claimed,
    Paid,
    Account(Address),
    Queued(Address, u32, u32),
    Position(u32, BytesN<32>),
    Claims(Address, u32),
    Reserved(BytesN<32>),
}

pub fn config(e: &Env) -> VaultConfig {
    ttl::extend_instance(e);
    e.storage()
        .instance()
        .get(&DataKey::Config)
        .expect("set by the constructor")
}

pub fn set_config(e: &Env, config: &VaultConfig) {
    e.storage().instance().set(&DataKey::Config, config);
}

fn instance_i128(e: &Env, key: &DataKey) -> i128 {
    e.storage().instance().get(key).unwrap_or(0)
}

pub fn cap(e: &Env) -> i128 {
    instance_i128(e, &DataKey::Cap)
}

pub fn set_cap(e: &Env, cap: i128) {
    e.storage().instance().set(&DataKey::Cap, &cap);
}

pub fn shares(e: &Env) -> i128 {
    instance_i128(e, &DataKey::Shares)
}

pub fn set_shares(e: &Env, shares: i128) {
    e.storage().instance().set(&DataKey::Shares, &shares);
}

pub fn index(e: &Env) -> i128 {
    instance_i128(e, &DataKey::Index)
}

pub fn set_index(e: &Env, index: i128) {
    e.storage().instance().set(&DataKey::Index, &index);
}

pub fn unassigned(e: &Env) -> i128 {
    instance_i128(e, &DataKey::Unassigned)
}

pub fn set_unassigned(e: &Env, amount: i128) {
    e.storage().instance().set(&DataKey::Unassigned, &amount);
}

pub fn claimed(e: &Env) -> i128 {
    instance_i128(e, &DataKey::Claimed)
}

pub fn set_claimed(e: &Env, amount: i128) {
    e.storage().instance().set(&DataKey::Claimed, &amount);
}

pub fn paid(e: &Env) -> i128 {
    instance_i128(e, &DataKey::Paid)
}

pub fn set_paid(e: &Env, amount: i128) {
    e.storage().instance().set(&DataKey::Paid, &amount);
}

pub fn account(e: &Env, lender: &Address) -> Account {
    let key = DataKey::Account(lender.clone());
    let account = e.storage().persistent().get(&key);
    if account.is_some() {
        ttl::extend_user(e, &key);
    }
    account.unwrap_or_default()
}

pub fn set_account(e: &Env, lender: &Address, account: &Account) {
    let key = DataKey::Account(lender.clone());
    e.storage().persistent().set(&key, account);
    ttl::extend_user(e, &key);
}

pub fn queued(e: &Env, lender: &Address, schedule_id: u32, slot: u32) -> Option<Queued> {
    let key = DataKey::Queued(lender.clone(), schedule_id, slot);
    let queued = e.storage().persistent().get(&key);
    if queued.is_some() {
        ttl::extend_user(e, &key);
    }
    queued
}

pub fn set_queued(e: &Env, lender: &Address, schedule_id: u32, slot: u32, queued: &Queued) {
    let key = DataKey::Queued(lender.clone(), schedule_id, slot);
    e.storage().persistent().set(&key, queued);
    ttl::extend_user(e, &key);
}

pub fn reserved(e: &Env, commitment: &BytesN<32>) -> bool {
    e.storage()
        .persistent()
        .has(&DataKey::Reserved(commitment.clone()))
}

pub fn reserve(e: &Env, commitment: &BytesN<32>, lender: &Address) {
    let key = DataKey::Reserved(commitment.clone());
    e.storage().persistent().set(&key, lender);
    ttl::extend_user(e, &key);
}

pub fn keep_reserved(e: &Env, commitment: &BytesN<32>) {
    ttl::extend_user(e, &DataKey::Reserved(commitment.clone()));
}

pub fn release(e: &Env, commitment: &BytesN<32>) {
    e.storage()
        .persistent()
        .remove(&DataKey::Reserved(commitment.clone()));
}

pub fn remove_queued(e: &Env, lender: &Address, schedule_id: u32, slot: u32) {
    e.storage()
        .persistent()
        .remove(&DataKey::Queued(lender.clone(), schedule_id, slot));
}

pub fn position(e: &Env, auction_id: u32, commitment: &BytesN<32>) -> Option<Position> {
    let key = DataKey::Position(auction_id, commitment.clone());
    let position = e.storage().persistent().get(&key);
    if position.is_some() {
        ttl::extend_user(e, &key);
    }
    position
}

pub fn set_position(e: &Env, auction_id: u32, commitment: &BytesN<32>, position: &Position) {
    let key = DataKey::Position(auction_id, commitment.clone());
    e.storage().persistent().set(&key, position);
    ttl::extend_user(e, &key);
}

pub fn remove_position(e: &Env, auction_id: u32, commitment: &BytesN<32>) {
    e.storage()
        .persistent()
        .remove(&DataKey::Position(auction_id, commitment.clone()));
}

pub fn claims(e: &Env, lender: &Address, series_id: u32) -> i128 {
    let key = DataKey::Claims(lender.clone(), series_id);
    let claims = e.storage().persistent().get(&key);
    if claims.is_some() {
        ttl::extend_user(e, &key);
    }
    claims.unwrap_or(0)
}

pub fn set_claims(e: &Env, lender: &Address, series_id: u32, claims: i128) {
    let key = DataKey::Claims(lender.clone(), series_id);
    if claims == 0 {
        e.storage().persistent().remove(&key);
    } else {
        e.storage().persistent().set(&key, &claims);
        ttl::extend_user(e, &key);
    }
}

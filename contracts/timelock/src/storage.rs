use soroban_sdk::{contracttype, Address, BytesN, Env};
use usance_interfaces::ttl;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Floor,
    ScheduledBy(BytesN<32>),
}

pub fn extend_instance(env: &Env) {
    ttl::extend_instance(env);
}

pub fn floor(env: &Env) -> u32 {
    env.storage()
        .instance()
        .get(&DataKey::Floor)
        .unwrap_or_default()
}

pub fn set_floor(env: &Env, floor: u32) {
    env.storage().instance().set(&DataKey::Floor, &floor);
}

pub fn scheduled_by(env: &Env, id: &BytesN<32>) -> Option<Address> {
    let key = DataKey::ScheduledBy(id.clone());
    let proposer = env.storage().persistent().get(&key);
    if proposer.is_some() {
        ttl::extend_shared(env, &key);
    }
    proposer
}

pub fn set_scheduled_by(env: &Env, id: &BytesN<32>, proposer: &Address) {
    let key = DataKey::ScheduledBy(id.clone());
    env.storage().persistent().set(&key, proposer);
    ttl::extend_shared(env, &key);
}

pub fn clear_scheduled_by(env: &Env, id: &BytesN<32>) {
    env.storage()
        .persistent()
        .remove(&DataKey::ScheduledBy(id.clone()));
}

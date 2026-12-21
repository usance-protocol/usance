use soroban_sdk::{contracttype, Address, BytesN, Env};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 120 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 150 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Floor,
    ScheduledBy(BytesN<32>),
}

pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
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
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    proposer
}

pub fn set_scheduled_by(env: &Env, id: &BytesN<32>, proposer: &Address) {
    let key = DataKey::ScheduledBy(id.clone());
    env.storage().persistent().set(&key, proposer);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn clear_scheduled_by(env: &Env, id: &BytesN<32>) {
    env.storage()
        .persistent()
        .remove(&DataKey::ScheduledBy(id.clone()));
}

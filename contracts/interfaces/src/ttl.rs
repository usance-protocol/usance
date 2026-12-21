use soroban_sdk::{Env, IntoVal, Val};

const DAY_IN_LEDGERS: u32 = 17_280;
pub const INSTANCE_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
pub const INSTANCE_EXTEND_TO: u32 = 31 * DAY_IN_LEDGERS;
pub const SHARED_THRESHOLD: u32 = 45 * DAY_IN_LEDGERS;
pub const SHARED_EXTEND_TO: u32 = 46 * DAY_IN_LEDGERS;
pub const USER_THRESHOLD: u32 = 100 * DAY_IN_LEDGERS;
pub const USER_EXTEND_TO: u32 = 120 * DAY_IN_LEDGERS;

pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_THRESHOLD, INSTANCE_EXTEND_TO);
}

pub fn extend_shared<K: IntoVal<Env, Val>>(env: &Env, key: &K) {
    env.storage()
        .persistent()
        .extend_ttl(key, SHARED_THRESHOLD, SHARED_EXTEND_TO);
}

pub fn extend_user<K: IntoVal<Env, Val>>(env: &Env, key: &K) {
    env.storage()
        .persistent()
        .extend_ttl(key, USER_THRESHOLD, USER_EXTEND_TO);
}

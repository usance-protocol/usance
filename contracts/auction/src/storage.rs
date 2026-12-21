use soroban_sdk::{contracttype, Address, Env};
use usance_fenwick::NodeStore;

use crate::types::{Auction, ClearingResult, Order, Side};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_THRESHOLD: u32 = 120 * DAY_IN_LEDGERS;
const TTL_EXTEND_TO: u32 = 150 * DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    NextAuctionId,
    Auction(u32),
    Order(u32, u32),
    Node(u32, Side, u32),
    Result(u32),
    Reserve(Address),
    Locker,
    Held(Address, Address),
    Role(Address),
}

pub fn extend_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn get_locker(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Locker)
}

pub fn set_locker(env: &Env, locker: &Address) {
    env.storage().instance().set(&DataKey::Locker, locker);
}

pub fn get_role(env: &Env, token: &Address) -> Option<Side> {
    let key = DataKey::Role(token.clone());
    let role = env.storage().persistent().get(&key);
    if role.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    role
}

pub fn set_role(env: &Env, token: &Address, role: Side) {
    let key = DataKey::Role(token.clone());
    env.storage().persistent().set(&key, &role);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn take_auction_id(env: &Env) -> Option<u32> {
    let id = env
        .storage()
        .instance()
        .get(&DataKey::NextAuctionId)
        .unwrap_or(0_u32);
    env.storage()
        .instance()
        .set(&DataKey::NextAuctionId, &id.checked_add(1)?);
    Some(id)
}

pub fn get_auction(env: &Env, auction_id: u32) -> Option<Auction> {
    let key = DataKey::Auction(auction_id);
    let auction = env.storage().persistent().get(&key);
    if auction.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    auction
}

pub fn set_auction(env: &Env, auction_id: u32, auction: &Auction) {
    let key = DataKey::Auction(auction_id);
    env.storage().persistent().set(&key, auction);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn get_order(env: &Env, auction_id: u32, order_id: u32) -> Option<Order> {
    let key = DataKey::Order(auction_id, order_id);
    let order = env.storage().persistent().get(&key);
    if order.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    order
}

pub fn set_order(env: &Env, auction_id: u32, order_id: u32, order: &Order) {
    let key = DataKey::Order(auction_id, order_id);
    env.storage().persistent().set(&key, order);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn remove_order(env: &Env, auction_id: u32, order_id: u32) {
    env.storage()
        .persistent()
        .remove(&DataKey::Order(auction_id, order_id));
}

pub fn get_result(env: &Env, auction_id: u32) -> Option<ClearingResult> {
    let key = DataKey::Result(auction_id);
    let result = env.storage().persistent().get(&key);
    if result.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    result
}

pub fn set_result(env: &Env, auction_id: u32, result: &ClearingResult) {
    let key = DataKey::Result(auction_id);
    env.storage().persistent().set(&key, result);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn get_reserve(env: &Env, token: &Address) -> i128 {
    let key = DataKey::Reserve(token.clone());
    let reserve: Option<i128> = env.storage().persistent().get(&key);
    if reserve.is_some() {
        env.storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
    reserve.unwrap_or(0)
}

pub fn set_reserve(env: &Env, token: &Address, amount: i128) {
    let key = DataKey::Reserve(token.clone());
    env.storage().persistent().set(&key, &amount);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub fn get_held(env: &Env, token: &Address, owner: &Address) -> i128 {
    let key = DataKey::Held(token.clone(), owner.clone());
    env.storage().persistent().get(&key).unwrap_or(0)
}

pub fn set_held(env: &Env, token: &Address, owner: &Address, amount: i128) {
    let key = DataKey::Held(token.clone(), owner.clone());
    env.storage().persistent().set(&key, &amount);
    env.storage()
        .persistent()
        .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

pub struct Tree<'a> {
    env: &'a Env,
    auction_id: u32,
    side: Side,
}

impl<'a> Tree<'a> {
    pub fn new(env: &'a Env, auction_id: u32, side: Side) -> Self {
        Self {
            env,
            auction_id,
            side,
        }
    }

    fn key(&self, node: u32) -> DataKey {
        DataKey::Node(self.auction_id, self.side, node)
    }
}

impl NodeStore for Tree<'_> {
    fn get(&self, node: u32) -> i128 {
        let key = self.key(node);
        let value: Option<i128> = self.env.storage().persistent().get(&key);
        if value.is_some() {
            self.env
                .storage()
                .persistent()
                .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
        }
        value.unwrap_or(0)
    }

    fn set(&mut self, node: u32, value: i128) {
        let key = self.key(node);
        self.env.storage().persistent().set(&key, &value);
        self.env
            .storage()
            .persistent()
            .extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }
}

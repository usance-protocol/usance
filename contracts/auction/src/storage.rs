use soroban_sdk::{contracttype, Address, Bytes, Env};
use usance_fenwick::NodeStore;
use usance_interfaces::ttl;

use crate::types::{Auction, Calendar, ClearingResult, Market, Order, OrderKey, Side};

#[contracttype]
#[derive(Clone)]
enum DataKey {
    NextAuctionId,
    Auction(u32),
    Order(u32, OrderKey),
    Node(u32, Side, u32),
    Result(u32),
    Reserve(Address),
    Locker,
    Held(Address, Address),
    Role(Address),
    Oracle,
    NextScheduleId,
    Market(Address, Address, u32),
    Schedule(u32),
    Opened(u32, u32),
    Sealed(u32, OrderKey),
}

pub fn extend_instance(env: &Env) {
    ttl::extend_instance(env);
}

pub fn get_locker(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Locker)
}

pub fn set_locker(env: &Env, locker: &Address) {
    env.storage().instance().set(&DataKey::Locker, locker);
}

pub fn get_oracle(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Oracle)
}

pub fn set_oracle(env: &Env, oracle: &Address) {
    env.storage().instance().set(&DataKey::Oracle, oracle);
}

pub fn get_market(
    env: &Env,
    purchase: &Address,
    collateral: &Address,
    term_days: u32,
) -> Option<Market> {
    let key = DataKey::Market(purchase.clone(), collateral.clone(), term_days);
    let market = env.storage().persistent().get(&key);
    if market.is_some() {
        ttl::extend_shared(env, &key);
    }
    market
}

pub fn set_market(env: &Env, market: &Market) {
    let terms = &market.terms;
    let key = DataKey::Market(
        terms.purchase_token.clone(),
        terms.collateral_token.clone(),
        terms.term_days,
    );
    env.storage().persistent().set(&key, market);
    ttl::extend_shared(env, &key);
}

pub fn take_schedule_id(env: &Env) -> Option<u32> {
    let id = env
        .storage()
        .instance()
        .get(&DataKey::NextScheduleId)
        .unwrap_or(0_u32);
    env.storage()
        .instance()
        .set(&DataKey::NextScheduleId, &id.checked_add(1)?);
    Some(id)
}

pub fn get_calendar(env: &Env, schedule_id: u32) -> Option<Calendar> {
    let key = DataKey::Schedule(schedule_id);
    let calendar = env.storage().persistent().get(&key);
    if calendar.is_some() {
        ttl::extend_shared(env, &key);
    }
    calendar
}

pub fn set_calendar(env: &Env, schedule_id: u32, calendar: &Calendar) {
    let key = DataKey::Schedule(schedule_id);
    env.storage().persistent().set(&key, calendar);
    ttl::extend_shared(env, &key);
}

pub fn get_opened(env: &Env, schedule_id: u32, slot: u32) -> Option<u32> {
    let key = DataKey::Opened(schedule_id, slot);
    let opened = env.storage().persistent().get(&key);
    if opened.is_some() {
        ttl::extend_shared(env, &key);
    }
    opened
}

pub fn set_opened(env: &Env, schedule_id: u32, slot: u32, auction_id: u32) {
    let key = DataKey::Opened(schedule_id, slot);
    env.storage().persistent().set(&key, &auction_id);
    ttl::extend_shared(env, &key);
}

pub fn get_role(env: &Env, token: &Address) -> Option<Side> {
    let key = DataKey::Role(token.clone());
    let role = env.storage().persistent().get(&key);
    if role.is_some() {
        ttl::extend_shared(env, &key);
    }
    role
}

pub fn set_role(env: &Env, token: &Address, role: Side) {
    let key = DataKey::Role(token.clone());
    env.storage().persistent().set(&key, &role);
    ttl::extend_shared(env, &key);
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
        ttl::extend_shared(env, &key);
    }
    auction
}

pub fn set_auction(env: &Env, auction_id: u32, auction: &Auction) {
    let key = DataKey::Auction(auction_id);
    env.storage().persistent().set(&key, auction);
    ttl::extend_shared(env, &key);
}

pub fn has_order(env: &Env, auction_id: u32, order: &OrderKey) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Order(auction_id, order.clone()))
}

pub fn get_order(env: &Env, auction_id: u32, order: &OrderKey) -> Option<Order> {
    let key = DataKey::Order(auction_id, order.clone());
    let order = env.storage().persistent().get(&key);
    if order.is_some() {
        ttl::extend_user(env, &key);
    }
    order
}

pub fn set_order(env: &Env, auction_id: u32, order_key: &OrderKey, order: &Order) {
    let key = DataKey::Order(auction_id, order_key.clone());
    env.storage().persistent().set(&key, order);
    ttl::extend_user(env, &key);
}

// Ledger time is never a deadline here: the entry only has to outlive the reveal window, so assume one-second ledgers.
pub fn set_sealed(env: &Env, auction_id: u32, order: &OrderKey, sealed: &Bytes, until: u64) {
    let key = DataKey::Sealed(auction_id, order.clone());
    let seconds = until.saturating_sub(env.ledger().timestamp());
    let ledgers = u32::try_from(seconds)
        .unwrap_or(u32::MAX)
        .min(env.storage().max_ttl());
    env.storage().temporary().set(&key, sealed);
    env.storage().temporary().extend_ttl(&key, ledgers, ledgers);
}

pub fn get_sealed(env: &Env, auction_id: u32, order: &OrderKey) -> Option<Bytes> {
    env.storage()
        .temporary()
        .get(&DataKey::Sealed(auction_id, order.clone()))
}

pub fn remove_order(env: &Env, auction_id: u32, order: &OrderKey) {
    env.storage()
        .persistent()
        .remove(&DataKey::Order(auction_id, order.clone()));
}

pub fn get_result(env: &Env, auction_id: u32) -> Option<ClearingResult> {
    let key = DataKey::Result(auction_id);
    let result = env.storage().persistent().get(&key);
    if result.is_some() {
        ttl::extend_shared(env, &key);
    }
    result
}

pub fn set_result(env: &Env, auction_id: u32, result: &ClearingResult) {
    let key = DataKey::Result(auction_id);
    env.storage().persistent().set(&key, result);
    ttl::extend_shared(env, &key);
}

pub fn get_reserve(env: &Env, token: &Address) -> i128 {
    let key = DataKey::Reserve(token.clone());
    let reserve: Option<i128> = env.storage().persistent().get(&key);
    if reserve.is_some() {
        ttl::extend_shared(env, &key);
    }
    reserve.unwrap_or(0)
}

pub fn set_reserve(env: &Env, token: &Address, amount: i128) {
    let key = DataKey::Reserve(token.clone());
    env.storage().persistent().set(&key, &amount);
    ttl::extend_shared(env, &key);
}

pub fn get_held(env: &Env, token: &Address, owner: &Address) -> i128 {
    let key = DataKey::Held(token.clone(), owner.clone());
    env.storage().persistent().get(&key).unwrap_or(0)
}

pub fn set_held(env: &Env, token: &Address, owner: &Address, amount: i128) {
    let key = DataKey::Held(token.clone(), owner.clone());
    env.storage().persistent().set(&key, &amount);
    ttl::extend_user(env, &key);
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
            ttl::extend_shared(self.env, &key);
        }
        value.unwrap_or(0)
    }

    fn set(&mut self, node: u32, value: i128) {
        let key = self.key(node);
        self.env.storage().persistent().set(&key, &value);
        ttl::extend_shared(self.env, &key);
    }
}

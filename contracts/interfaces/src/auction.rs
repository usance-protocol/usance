use soroban_sdk::{contractclient, contracttype, Address, Bytes, BytesN, Env};

use crate::locker::LiquidationParams;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Observation {
    pub purchase_token: Address,
    pub collateral_token: Address,
    pub term_days: u32,
    pub reveal_end: u64,
    pub rate_tick: u32,
    pub matched: i128,
}

#[contractclient(name = "AuctionViewClient")]
pub trait AuctionView {
    fn observation(env: Env, auction_id: u32) -> Option<Observation>;
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AuctionConfig {
    pub purchase_token: Address,
    pub collateral_token: Address,
    pub oracle: Address,
    pub term_days: u32,
    pub commit_start: u64,
    pub commit_end: u64,
    pub reveal_end: u64,
    pub rate_cap_ticks: u32,
    pub min_funding: i128,
    pub min_order: i128,
    pub bond_bps: u32,
    pub initial_margin_bps: u32,
    pub maintenance_margin_bps: u32,
    pub servicing_fee_bps: u32,
    pub repurchase_window: u64,
    pub liquidation: LiquidationParams,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum AuctionStatus {
    Open,
    Cleared,
    Failed,
    Cancelled,
}

// Each side fills in full on the better side of its marginal tick; orders at
// the marginal tick share `fill` out of `total`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ClearingResult {
    pub rate_tick: u32,
    pub matched: i128,
    pub offer_tick: u32,
    pub offer_fill: i128,
    pub offer_total: i128,
    pub bid_tick: u32,
    pub bid_fill: i128,
    pub bid_total: i128,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Origin {
    Single,
    Slot(u32, u32),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Auction {
    pub config: AuctionConfig,
    pub origin: Origin,
    pub purchase_decimals: u32,
    pub collateral_decimals: u32,
    pub status: AuctionStatus,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Phase {
    Pending,
    Commit,
    Reveal,
    Clearable,
    Cleared,
    Failed,
    Cancelled,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Side {
    Offer,
    Bid,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum OrderStatus {
    Committed,
    Revealed,
    Voided,
    Refunded,
    Settled,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Order {
    pub owner: Address,
    pub side: Side,
    pub amount: i128,
    pub collateral: i128,
    pub bond: i128,
    pub commitment: BytesN<32>,
    pub status: OrderStatus,
    pub rate_tick: u32,
    pub tick_offset: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OrderKey {
    pub owner: Address,
    pub commitment: BytesN<32>,
}

#[contractclient(name = "AuctionClient")]
pub trait AuctionMarket {
    fn opened(env: Env, schedule_id: u32, slot: u32) -> Option<u32>;

    fn auction(env: Env, auction_id: u32) -> Auction;

    fn phase(env: Env, auction_id: u32) -> Phase;

    fn order(env: Env, auction_id: u32, key: OrderKey) -> Order;

    fn filled(env: Env, auction_id: u32, key: OrderKey) -> i128;

    fn result(env: Env, auction_id: u32) -> Option<ClearingResult>;

    fn locker(env: Env) -> Option<Address>;

    fn commit_offer(
        env: Env,
        auction_id: u32,
        lender: Address,
        amount: i128,
        commitment: BytesN<32>,
        sealed: Option<Bytes>,
    ) -> OrderKey;

    fn cancel_commit(env: Env, auction_id: u32, key: OrderKey);

    fn settle(env: Env, auction_id: u32, key: OrderKey) -> i128;

    fn refund(env: Env, auction_id: u32, key: OrderKey) -> i128;

    fn held(env: Env, token: Address, owner: Address) -> i128;

    fn withdraw_held(env: Env, token: Address, owner: Address, to: Address) -> i128;
}

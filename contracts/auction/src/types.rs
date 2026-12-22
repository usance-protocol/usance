use soroban_sdk::{contracttype, Address, BytesN};
use usance_interfaces::locker::LiquidationParams;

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
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Auction {
    pub config: AuctionConfig,
    pub purchase_decimals: u32,
    pub collateral_decimals: u32,
    pub next_order_id: u32,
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
pub struct Terms {
    pub purchase_token: Address,
    pub collateral_token: Address,
    pub term_days: u32,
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
pub struct Window {
    pub commit_start: u64,
    pub commit_end: u64,
    pub reveal_end: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Market {
    pub terms: Terms,
    pub paused: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Schedule {
    pub purchase_token: Address,
    pub collateral_token: Address,
    pub term_days: u32,
    pub first: Window,
    pub every: u64,
    pub open_ahead: u64,
    pub slots: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Calendar {
    pub schedule: Schedule,
    pub ended: bool,
}

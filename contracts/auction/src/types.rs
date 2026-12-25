use soroban_sdk::{contracttype, Address};
use usance_interfaces::locker::LiquidationParams;

pub use usance_interfaces::auction::{
    Auction, AuctionConfig, AuctionStatus, ClearingResult, Order, OrderKey, OrderStatus, Origin,
    Phase, Side,
};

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

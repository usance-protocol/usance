use soroban_sdk::{contractevent, Address, Bytes, BytesN};

use crate::types::{AuctionConfig, Schedule, Side, Terms};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AuctionCreated {
    #[topic]
    pub auction_id: u32,
    pub config: AuctionConfig,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Committed {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub commitment: BytesN<32>,
    pub side: Side,
    pub amount: i128,
    pub collateral: i128,
    pub bond: i128,
    pub sealed: Option<Bytes>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CommitCancelled {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub commitment: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Revealed {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub commitment: BytesN<32>,
    pub side: Side,
    pub rate_tick: u32,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Voided {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub commitment: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AuctionCleared {
    #[topic]
    pub auction_id: u32,
    pub rate_tick: u32,
    pub matched: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AuctionFailed {
    #[topic]
    pub auction_id: u32,
    pub matched: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Refunded {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub commitment: BytesN<32>,
    pub bond_forfeited: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AuctionCancelled {
    #[topic]
    pub auction_id: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReserveWithdrawn {
    #[topic]
    pub token: Address,
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LockerSet {
    pub locker: Address,
}

// `obligation` is the claim face minted for an offer, or the debt opened for a bid.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Settled {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub commitment: BytesN<32>,
    pub side: Side,
    pub fill: i128,
    pub obligation: i128,
    pub fee: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentHeld {
    #[topic]
    pub token: Address,
    #[topic]
    pub owner: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct HeldPaymentWithdrawn {
    #[topic]
    pub token: Address,
    #[topic]
    pub owner: Address,
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarketSet {
    #[topic]
    pub purchase_token: Address,
    #[topic]
    pub collateral_token: Address,
    pub terms: Terms,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MarketPaused {
    #[topic]
    pub purchase_token: Address,
    #[topic]
    pub collateral_token: Address,
    pub term_days: u32,
    pub paused: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ScheduleAdded {
    #[topic]
    pub schedule_id: u32,
    pub schedule: Schedule,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ScheduleEnded {
    #[topic]
    pub schedule_id: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ScheduledAuctionOpened {
    #[topic]
    pub schedule_id: u32,
    pub slot: u32,
    pub auction_id: u32,
}

use soroban_sdk::{contractevent, Address};

use crate::types::{AuctionConfig, Side};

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
    pub order_id: u32,
    pub side: Side,
    pub amount: i128,
    pub collateral: i128,
    pub bond: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CommitCancelled {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub order_id: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Revealed {
    #[topic]
    pub auction_id: u32,
    #[topic]
    pub owner: Address,
    pub order_id: u32,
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
    pub order_id: u32,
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
    pub order_id: u32,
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

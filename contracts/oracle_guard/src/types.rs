use soroban_sdk::{contracttype, Address, BytesN, Vec};
use usance_interfaces::sep40::Asset;

// The provider's interface, and the key it files the asset under.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Feed {
    Sep40(Asset),
    Chainlink(BytesN<32>),
    RedStone,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Source {
    pub contract: Address,
    pub feed: Feed,
    pub decimals: u32,
    pub max_age: u64,
}

// `cap_price` has 14 decimals and grows by `cap_growth_bps` a year from the moment it is set.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceConfig {
    pub sources: Vec<Source>,
    pub quorum: u32,
    pub max_spread_bps: u32,
    pub cap_price: i128,
    pub cap_growth_bps: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PriceRecord {
    pub config: PriceConfig,
    pub cap_since: u64,
}
